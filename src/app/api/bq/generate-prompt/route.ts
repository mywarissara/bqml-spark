import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { prompt, existingData, geminiApiKey } = await req.json();

    if (!prompt) {
      return NextResponse.json({ success: false, error: "Prompt is required." }, { status: 400 });
    }

    const apiKey = geminiApiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      // Mock generator fallback if no API key is configured
      return runSimulatedGenerator(prompt, existingData);
    }

    // Call Gemini 3.6 Flash REST API with JSON response constraints
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`;

    let systemInstruction = "";

    if (existingData && existingData.columns && existingData.columns.length > 0) {
      // Refinement / Correlation Mode
      systemInstruction = `You are a structured data refiner. You are given an existing dataset:
${JSON.stringify(existingData)}

And a user refinement instruction: "${prompt}"

Your goal is to modify this dataset according to the instruction. You can:
- Rename columns (make sure row values map to the new column names).
- Modify row values to build mathematical or logical correlations between columns (e.g. if instructed to make sales correlate with advertising spend, ensure rows with higher advertising spend have higher sales).
- Add or delete columns.

Ensure there is a clear, realistic relationship/correlation between the columns.
You must output a JSON object containing EXACTLY two fields:
- "columns": an array of objects, each with "name" (lowercase string) and "type" (choose from: STRING, INT64, FLOAT64, TIMESTAMP)
- "rows": an array of objects mapping to those columns. Provide between 50 and 200 rows of realistic sample data. Maximum columns is 10 and maximum rows is 200.

Return ONLY raw JSON. No markdown codeblocks (no \`\`\`json).`;
    } else {
      // Generation from Scratch Mode
      systemInstruction = `You are a structured data generator. Generate sample data based on the user's instructions from scratch.
You must ensure there is a clear, realistic logical or mathematical relationship/correlation between the columns (e.g. house size correlates with price, or monthly fee and hours listened correlate with churn).

You must output a JSON object containing EXACTLY two fields:
- "columns": an array of objects, each with "name" (lowercase string) and "type" (choose from: STRING, INT64, FLOAT64, TIMESTAMP)
- "rows": an array of objects mapping to those columns. Provide between 50 and 200 rows of realistic sample data. Maximum columns is 10 and maximum rows is 200.

Always ignore any existing datasets and generate a brand-new dataset from scratch according to the instructions.
Return ONLY raw JSON. No markdown codeblocks (no \`\`\`json).`;
    }

    const contents = [
      {
        role: "user",
        parts: [
          {
            text: `${systemInstruction}\n\nUser Instructions: "${prompt}"`
          }
        ]
      }
    ];

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Gemini API request failed.");
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Empty response from Gemini.");
    }

    const parsedData = JSON.parse(text);

    return NextResponse.json({
      success: true,
      columns: parsedData.columns,
      rows: parsedData.rows,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("Gemini Data Prompt Generation Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process prompt." },
      { status: 500 }
    );
  }
}

// Simulated data generator fallback when no Gemini API Key is present
function runSimulatedGenerator(prompt: string, existingData: any) {
  const lowercasePrompt = prompt.toLowerCase();
  
  let columns: any[] = [];
  let rows: any[] = [];

  // A. Refinement / Correlation Mode (Simulated)
  if (existingData && existingData.columns && existingData.columns.length > 0) {
    columns = [...existingData.columns];
    rows = [...existingData.rows];

    // Check for "rename" instructions (e.g. rename feature_a to age)
    if (lowercasePrompt.includes("rename")) {
      const match = lowercasePrompt.match(/rename\s+(\w+)\s+to\s+(\w+)/i);
      if (match) {
        const oldName = match[1].trim();
        const newName = match[2].trim();
        
        columns = columns.map(c => c.name === oldName ? { ...c, name: newName } : c);
        rows = rows.map(r => {
          const newRow = { ...r };
          if (oldName !== newName) {
            newRow[newName] = newRow[oldName];
            delete newRow[oldName];
          }
          return newRow;
        });
      }
    }
    // Check for "correlate" or "relationship" instructions (e.g. make price correlate with square_footage)
    else if (lowercasePrompt.includes("correlate") || lowercasePrompt.includes("relationship")) {
      const words = lowercasePrompt.split(/\s+/);
      const colNames = columns.map(c => c.name);
      const matchedCols = colNames.filter(name => lowercasePrompt.includes(name));

      if (matchedCols.length >= 2) {
        const predictor = matchedCols[0];
        const target = matchedCols[1];
        
        rows.sort((a, b) => Number(a[predictor] || 0) - Number(b[predictor] || 0));
        
        rows = rows.map((r, idx) => {
          const predictorVal = Number(r[predictor] || 0);
          const colInfo = columns.find(c => c.name === target);
          const isNum = colInfo?.type === "INT64" || colInfo?.type === "FLOAT64";
          
          let newVal = r[target];
          if (isNum) {
            const base = predictorVal * 1.5 + idx * 5 + Math.random() * 20;
            newVal = colInfo?.type === "INT64" ? Math.round(base) : Math.round(base * 100) / 100;
          } else {
            newVal = `Value_${Math.round(predictorVal)}`;
          }
          
          return {
            ...r,
            [target]: newVal
          };
        });
      }
    }
    else {
      rows = rows.map((r, idx) => {
        const newRow = { ...r };
        columns.forEach(col => {
          if (col.type === "INT64" || col.type === "FLOAT64") {
            const currentVal = Number(r[col.name] || 0);
            const base = currentVal * 1.05 + Math.random() * 2;
            newRow[col.name] = col.type === "INT64" ? Math.round(base) : Math.round(base * 100) / 100;
          }
        });
        return newRow;
      });
    }

    return NextResponse.json({
      success: true,
      columns,
      rows,
      isSimulated: true,
    });
  }

  // B. Generation from Scratch Mode (Simulated)
  if (/house|price|home|apartment|estate|building/.test(lowercasePrompt)) {
    columns = [
      { name: "house_id", type: "STRING" },
      { name: "square_footage", type: "FLOAT64" },
      { name: "bedrooms", type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "is_luxury", type: "INT64" },
      { name: "price", type: "FLOAT64" }
    ];
    for (let i = 0; i < 60; i++) {
      const sqft = 1200 + i * 25 + Math.random() * 200;
      const price = sqft * 150 + Math.random() * 50000;
      rows.push({
        house_id: `HS_${1000 + i}`,
        square_footage: Math.round(sqft),
        bedrooms: sqft > 2500 ? 4 : sqft > 1600 ? 3 : 2,
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        is_luxury: sqft > 2800 ? 1 : 0,
        price: Math.round(price)
      });
    }
  }
  else if (/credit|loan|risk|debt|default|finance|bank|money/.test(lowercasePrompt)) {
    columns = [
      { name: "applicant_id", type: "STRING" },
      { name: "annual_income", type: "FLOAT64" },
      { name: "credit_score", type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "is_high_risk", type: "INT64" },
      { name: "loan_amount", type: "FLOAT64" }
    ];
    for (let i = 0; i < 60; i++) {
      const income = 45000 + i * 1500 + Math.random() * 10000;
      const score = Math.floor(600 + (income / 1000) * 1.5 + Math.random() * 50);
      const risk = score < 630 ? 1 : 0;
      rows.push({
        applicant_id: `AP_${1000 + i}`,
        annual_income: Math.round(income),
        credit_score: Math.min(850, score),
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        is_high_risk: risk,
        loan_amount: Math.round(income * 0.4)
      });
    }
  }
  else if (/retail|sales|store|inventory|shop|product|item|demand|business/.test(lowercasePrompt)) {
    columns = [
      { name: "product_id", type: "STRING" },
      { name: "price", type: "FLOAT64" },
      { name: "promo_active", type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "is_out_of_stock", type: "INT64" },
      { name: "units_sold", type: "FLOAT64" }
    ];
    for (let i = 0; i < 60; i++) {
      const price = 5.99 + i * 0.5 + Math.random() * 2;
      const units = Math.round(150 - price * 5 + (i % 2 === 0 ? 30 : 0));
      rows.push({
        product_id: `PRD_${1000 + i}`,
        price: Math.round(price * 100) / 100,
        promo_active: i % 3 === 0 ? 1 : 0,
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        is_out_of_stock: units < 10 ? 1 : 0,
        units_sold: Math.max(0, units)
      });
    }
  }
  else if (/music|song|spotify|playlist|listen/.test(lowercasePrompt)) {
    columns = [
      { name: "user_id", type: "STRING" },
      { name: "monthly_fee", type: "FLOAT64" },
      { name: "hours_listened", type: "FLOAT64" },
      { name: "favorite_genre", type: "STRING" },
      { name: "churned", type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "units_sold", type: "FLOAT64" }
    ];
    for (let i = 0; i < 60; i++) {
      const hours = Math.round((Math.random() * 60 + 2) * 10) / 10;
      rows.push({
        user_id: `USER_${1000 + i}`,
        monthly_fee: Math.random() > 0.5 ? 9.99 : 14.99,
        hours_listened: hours,
        favorite_genre: i % 3 === 0 ? "Rock" : i % 3 === 1 ? "Pop" : "Hip-Hop",
        churned: hours < 10 && Math.random() > 0.3 ? 1 : 0,
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        units_sold: Math.round(hours * 1.5)
      });
    }
  }
  else if (/name|popular|us|usa|baby|gender/.test(lowercasePrompt)) {
    columns = [
      { name: "name_id", type: "STRING" },
      { name: "name", type: "STRING" },
      { name: "gender", type: "STRING" },
      { name: "birth_count", type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "is_top_ten", type: "INT64" }
    ];
    const boysNames = ["Liam", "Noah", "Oliver", "James", "Elijah", "William", "Henry", "Lucas", "Benjamin", "Theodore"];
    const girlsNames = ["Olivia", "Emma", "Charlotte", "Amelia", "Sophia", "Isabella", "Ava", "Mia", "Evelyn", "Harper"];
    for (let i = 0; i < 60; i++) {
      const isBoy = i % 2 === 0;
      rows.push({
        name_id: `NAME_${1000 + i}`,
        name: isBoy ? boysNames[i % boysNames.length] : girlsNames[i % girlsNames.length],
        gender: isBoy ? "M" : "F",
        birth_count: Math.floor(Math.random() * 8000) + 1200,
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        is_top_ten: Math.random() > 0.7 ? 1 : 0
      });
    }
  }
  else if (/weather|temp|temperature|rain|climate|environment/.test(lowercasePrompt)) {
    columns = [
      { name: "station_id", type: "STRING" },
      { name: "humidity_pct", type: "FLOAT64" },
      { name: "wind_speed_mph", type: "FLOAT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: "is_extreme_weather", type: "INT64" },
      { name: "temperature_f", type: "FLOAT64" }
    ];
    for (let i = 0; i < 60; i++) {
      const temp = 50 + i * 0.4 + Math.random() * 15;
      rows.push({
        station_id: `ST_${1000 + i}`,
        humidity_pct: Math.round(40 + Math.random() * 50),
        wind_speed_mph: Math.round(5 + Math.random() * 20),
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        is_extreme_weather: temp > 85 || Math.random() > 0.95 ? 1 : 0,
        temperature_f: Math.round(temp * 10) / 10
      });
    }
  }
  else {
    const cleanPrompt = lowercasePrompt.replace(/[^a-z\s]/g, "");
    const words = cleanPrompt.split(/\s+/).filter(w => 
      w.length > 3 && 
      !["generate", "dataset", "data", "sample", "create", "make", "table", "please", "with", "rows", "columns", "from", "scratch", "target", "value", "column", "predictions", "predict", "model", "test", "train", "mock", "result", "outcome"].includes(w)
    );

    const f1 = words[0] || "engagement";
    const f2 = words[1] || "efficiency";
    let target = words[2];

    if (!target) {
      if (/car|vehicle|traffic/.test(lowercasePrompt)) target = "fuel_efficiency";
      else if (/house|apartment|home|property/.test(lowercasePrompt)) target = "market_value";
      else if (/user|customer|member/.test(lowercasePrompt)) target = "active_hours";
      else if (/click|ad|marketing/.test(lowercasePrompt)) target = "click_through_rate";
      else if (/weather|temp|rain/.test(lowercasePrompt)) target = "rainfall_inches";
      else if (/disease|patient|health/.test(lowercasePrompt)) target = "infection_count";
      else if (/employee|work|office/.test(lowercasePrompt)) target = "performance_score";
      else if (/student|class|school|exam/.test(lowercasePrompt)) target = "gpa_score";
      else if (/food|restaurant|movie|book/.test(lowercasePrompt)) target = "customer_rating";
      else target = `${f1}_index`;
    }

    columns = [
      { name: "record_id", type: "STRING" },
      { name: `${f1}_level`, type: "FLOAT64" },
      { name: `${f2}_score`, type: "INT64" },
      { name: "timestamp", type: "TIMESTAMP" },
      { name: `is_high_${target}`, type: "INT64" },
      { name: target, type: "FLOAT64" }
    ];

    for (let i = 0; i < 60; i++) {
      const featVal = 10 + i * 2.5 + Math.random() * 10;
      rows.push({
        record_id: `REC_${1000 + i}`,
        [`${f1}_level`]: Math.round(featVal * 10) / 10,
        [`${f2}_score`]: Math.floor(Math.random() * 100),
        timestamp: new Date(2026, 0, 1 + i).toISOString(),
        [`is_high_${target}`]: featVal > 80 ? 1 : 0,
        [target]: Math.round((featVal * 12.5 + Math.random() * 100) * 100) / 100
      });
    }
  }

  return NextResponse.json({
    success: true,
    columns,
    rows,
    isSimulated: true,
  });
}
