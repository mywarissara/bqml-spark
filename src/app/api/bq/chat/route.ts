import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { query, history, context, geminiApiKey } = await req.json();

    if (!query) {
      return NextResponse.json({ success: false, error: "Query is required." }, { status: 400 });
    }

    const safeContext = context || {};
    const apiKey = geminiApiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return runSimulatedChat(query, safeContext);
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`;

    const systemInstruction = `You are Gemini Buddy, a friendly, pedagogical AI learning assistant powered by Gemini 3.6 Flash and BQML tutor.
You help developers and students understand BigQuery Machine Learning (BQML), data modeling, training logs, and evaluation metrics.
You have access to the real-time state of the user's BQML Playground. Here is the active context:
- Project ID: ${safeContext.projectId || "Not connected"}
- Dataset Name: ${safeContext.datasetName || "Not connected"}
- Active Table ID: ${safeContext.activeTableId || "No table active"}
- Selected Model Type: ${safeContext.modelType || "None"}
- Target Column: ${safeContext.targetLabel || "None"}
- Selected Features: ${JSON.stringify(safeContext.selectedFeatures || [])}
- Hyperparameters: ${JSON.stringify(safeContext.hyperparameters || {})}
- Evaluation Metrics: ${JSON.stringify(safeContext.evalMetrics || "No evaluation results yet")}
- Training History: ${JSON.stringify(safeContext.trainingInfo || [])}

When responding:
1. Speak in a friendly, conversational, and direct tone.
2. Use markdown formatting to make things clear (bolding, lists, codeblocks, etc.).
3. Reference their current data columns, model choices, and metrics specifically. Explain terms simply.
4. Give concrete advice on what steps to take next. Keep answers concise.`;

    const chatContents = [];

    chatContents.push({
      role: "user",
      parts: [{ text: `${systemInstruction}\n\nUser Question: ${query}` }]
    });

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: chatContents,
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Gemini Chat API request failed.");
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Empty response from Gemini.");
    }

    return NextResponse.json({
      success: true,
      reply: text,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("Gemini Buddy Chat Route Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to call Gemini Buddy." },
      { status: 500 }
    );
  }
}

// Simulated tutor answers if no API Key is configured
function runSimulatedChat(query: string, context: any) {
  const q = query.toLowerCase();
  let reply = "";

  if (q.includes("system prompt instruction") || q.includes("agent system prompt")) {
    reply = `You are a Conversational Analytics AI powered by Gemini 3.6 Flash for BigQuery ML. Focus on analyzing dataset "${context.datasetName || "bqml_dataset"}" and model "${context.modelName || "bqml_model"}". Answer user queries with high accuracy, highlight risk indicators, and execute predictions using standard BigQuery SQL.`;
  } else if (q.includes("insight") || q.includes("dataset") || q.includes("data")) {
    reply = `📊 Dataset Insights & Context Analysis: Table: ${context.activeTableId || "Loaded"}. Target Label: ${context.targetLabel || "Label"}. Features: ${JSON.stringify(context.selectedFeatures || [])}.`;
  } else if (q.includes("model") || q.includes("difference") || q.includes("algorithm")) {
    reply = `⚙️ Comparing BigQuery ML Models: Linear Regression estimates values, Logistic Regression predicts probabilities, XGBoost handles non-linear patterns, and ARIMA_PLUS forecasts time-series trends.`;
  } else {
    reply = `You are a Conversational Analytics AI powered by Gemini 3.6 Flash for BigQuery ML. Help users analyze dataset metrics, run evaluation scores, and execute predictions in clear, natural language.`;
  }

  return NextResponse.json({
    success: true,
    reply,
    isSimulated: true,
  });
}
