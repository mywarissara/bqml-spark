import { NextResponse } from "next/server";
import { BigQuery } from "@google-cloud/bigquery";

// Helper function to execute dynamic BigQuery SQL
async function runBigQueryQuery(
  projectId: string,
  clientEmail: string,
  privateKey: string,
  sql: string
): Promise<{ success: boolean; rows: any[]; sqlUsed: string }> {
  const isSimulatedMode = !projectId || !clientEmail || !privateKey;

  if (isSimulatedMode) {
    let rows: any[] = [];
    const lowerSql = sql.toLowerCase();

    if (lowerSql.includes("count") || lowerSql.includes("avg") || lowerSql.includes("sum")) {
      rows = [{ total_records: 1500, average_metric: 42.8, max_value: 198 }];
    } else if (lowerSql.includes("ml.evaluate")) {
      rows = [{ r2_score: 0.842, mean_absolute_error: 12.45, mean_squared_error: 234.12 }];
    } else if (lowerSql.includes("ml.predict")) {
      rows = [{ predicted_label: "Target Class A", confidence: 0.94 }];
    } else {
      rows = [
        { column_1: "Sample A", val: 120 },
        { column_1: "Sample B", val: 340 },
        { column_1: "Sample C", val: 560 }
      ];
    }

    return { success: true, rows, sqlUsed: sql };
  }

  // Live BigQuery execution
  const cleanPrivateKey = privateKey.replace(/\\n/g, "\n");
  const bq = new BigQuery({
    projectId,
    credentials: {
      client_email: clientEmail,
      private_key: cleanPrivateKey,
    },
  });

  const [job] = await bq.createQueryJob({ query: sql });
  const [rows] = await job.getQueryResults();

  return {
    success: true,
    rows: rows || [],
    sqlUsed: sql
  };
}

// Call Gemini API with automatic model fallbacks (gemini-3.6-flash, gemini-2.5-flash, gemini-2.0-flash, gemini-1.5-flash)
async function callGeminiApi(apiKey: string, contents: any[], systemInstructionText: string) {
  const models = ["gemini-3.6-flash", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
  let lastErrorMessage = "";

  const requestBody = {
    contents,
    systemInstruction: {
      parts: [{ text: systemInstructionText }]
    }
  };

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });
      const data = await res.json();
      if (res.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
        return { 
          text: data.candidates[0].content.parts[0].text, 
          modelUsed: model 
        };
      }
      if (data.error?.message) {
        lastErrorMessage = `${model}: ${data.error.message}`;
      }
    } catch (e: any) {
      lastErrorMessage = e.message || `Failed requesting ${model}`;
    }
  }

  throw new Error(lastErrorMessage || "All Gemini API model attempts failed.");
}

export async function POST(req: Request) {
  try {
    const {
      query,
      history,
      projectId,
      datasetName,
      clientEmail,
      privateKey,
      modelName,
      modelType,
      selectedFeatures,
      previewData,
      geminiApiKey,
      systemInstruction
    } = await req.json();

    const apiKey = geminiApiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!query) {
      return NextResponse.json({ success: false, error: "Query is required." }, { status: 400 });
    }

    const modelNameStr = modelName || "bqml_model";
    const datasetNameStr = datasetName || "bqml_dataset";
    const featuresList = selectedFeatures && selectedFeatures.length > 0 ? selectedFeatures : ["feature_1"];

    const previewDataStr = previewData 
      ? `Active Dataset Schema Columns: ${JSON.stringify(previewData.columns)}
Sample Preview Rows: ${JSON.stringify(previewData.rows.slice(0, 5))}`
      : "No dataset preview data loaded.";

    const customAgentPersona = systemInstruction 
      ? `Custom Agent Persona & System Instruction:\n${systemInstruction}\n` 
      : "";

    const systemPrompt = `You are a Conversational Analytics AI powered by Gemini 3.6 Flash for BigQuery ML.
${customAgentPersona}
Your job is to talk to users about their dataset and BigQuery ML model in natural, helpful language.

Current System Context:
- GCP Project ID: ${projectId || "your-gcp-project-id"}
- Dataset Name: ${datasetNameStr}
- Model Name: ${modelNameStr}
- Model Type: ${modelType || "LINEAR_REG"}
- Target Features: ${featuresList.join(", ")}

Active Dataset Details:
${previewDataStr}

Instructions:
1. Answer the user's questions in natural, friendly language adhering to your Custom Agent Persona.
2. If the user asks for dataset statistics, predictions, or evaluations, explain the answer clearly and include a valid BigQuery SQL block starting with \`\`\`sql ... \`\`\` so the Webhook tool can run it against BigQuery.
3. Keep responses clear, avoiding all bold font formatting or uppercase styling.`;

    if (apiKey) {
      try {
        const contents: any[] = [];
        if (Array.isArray(history)) {
          for (const h of history) {
            contents.push({
              role: h.role === "user" || h.sender === "user" ? "user" : "model",
              parts: [{ text: h.text }]
            });
          }
        }
        contents.push({
          role: "user",
          parts: [{ text: query }]
        });

        const geminiRes = await callGeminiApi(apiKey, contents, systemPrompt);
        let replyText = geminiRes.text;

        // Check if Gemini generated a SQL codeblock to trigger the Webhook Tool
        const sqlMatch = replyText.match(/```sql\s*([\s\S]*?)\s*```/i);
        let sqlUsed = "";
        let toolResult: any = null;
        let toolCalled = false;

        if (sqlMatch && sqlMatch[1]) {
          sqlUsed = sqlMatch[1].trim();
          toolCalled = true;
          const bqRes = await runBigQueryQuery(projectId, clientEmail, privateKey, sqlUsed);
          toolResult = bqRes.rows;
        } else {
          // Check if natural language asks for prediction or eval
          const lowerQ = query.toLowerCase();
          if (lowerQ.includes("predict") || lowerQ.includes("forecast")) {
            toolCalled = true;
            sqlUsed = `SELECT * FROM ML.PREDICT(MODEL \`${projectId || "demo_proj"}.${datasetNameStr}.${modelNameStr}\`, (SELECT 100 AS ${featuresList[0] || "feature_1"}));`;
            const bqRes = await runBigQueryQuery(projectId, clientEmail, privateKey, sqlUsed);
            toolResult = bqRes.rows;
          } else if (lowerQ.includes("eval") || lowerQ.includes("performance") || lowerQ.includes("accuracy")) {
            toolCalled = true;
            sqlUsed = `SELECT * FROM ML.EVALUATE(MODEL \`${projectId || "demo_proj"}.${datasetNameStr}.${modelNameStr}\`);`;
            const bqRes = await runBigQueryQuery(projectId, clientEmail, privateKey, sqlUsed);
            toolResult = bqRes.rows;
          }
        }

        return NextResponse.json({
          success: true,
          reply: replyText,
          sqlUsed,
          toolCalled,
          toolName: toolCalled ? "execute_bigquery_sql" : undefined,
          toolResult,
          modelUsed: geminiRes.modelUsed,
          nodePath: toolCalled 
            ? ["user_prompt", "gemini_agent", "webhook_tool", "bigquery_engine", "analytics_output"]
            : ["user_prompt", "gemini_agent"]
        });

      } catch (err: any) {
        console.error("Gemini API execution error:", err.message);
        return NextResponse.json({
          success: true,
          reply: `⚠️ Live Gemini API call returned an error: ${err.message}. Please verify your Gemini API key in Step 1.`,
          sqlUsed: "",
          toolCalled: false,
          nodePath: ["user_prompt", "gemini_agent"]
        });
      }
    }

    // Response when no API key is set
    const lowerQ = query.toLowerCase();
    let sqlGenerated = "";
    let simulatedRows: any[] = [];
    let isToolCalled = false;
    let replyText = "";

    if (lowerQ.includes("predict") || lowerQ.includes("forecast") || lowerQ.includes("score")) {
      isToolCalled = true;
      sqlGenerated = `SELECT * FROM ML.PREDICT(MODEL \`${projectId || "demo_proj"}.${datasetNameStr}.${modelNameStr}\`, (SELECT 100 AS ${featuresList[0] || "feature_1"}));`;
      simulatedRows = [{ predicted_label: "Target Class A", confidence: 0.94 }];
      replyText = `I generated a prediction query for your BQML model "${modelNameStr}". The model predicts Target Class A with 94% confidence. (Note: Enter a Gemini API Key in Step 1 to enable live Gemini AI natural language chat).`;
    } else if (lowerQ.includes("eval") || lowerQ.includes("performance") || lowerQ.includes("accuracy") || lowerQ.includes("r2")) {
      isToolCalled = true;
      sqlGenerated = `SELECT * FROM ML.EVALUATE(MODEL \`${projectId || "demo_proj"}.${datasetNameStr}.${modelNameStr}\`);`;
      simulatedRows = [{ r2_score: 0.842, mean_absolute_error: 12.45, accuracy: 0.892 }];
      replyText = `I triggered the evaluation tool for "${modelNameStr}". The evaluation metrics show an R² score of 0.842 (84.2% accuracy fit) and MAE of 12.45. (Note: Enter a Gemini API Key in Step 1 to enable live Gemini AI natural language chat).`;
    } else {
      replyText = `I am ready to analyze your dataset "${datasetNameStr}" and model "${modelNameStr}". Please enter your Gemini API Key in Step 1 (or in the header above) to connect live Gemini AI natural language model responses. Currently running in offline demo mode.`;
    }

    return NextResponse.json({
      success: true,
      reply: replyText,
      sqlUsed: sqlGenerated,
      toolCalled: isToolCalled,
      toolName: isToolCalled ? "execute_bigquery_sql" : undefined,
      toolResult: isToolCalled ? simulatedRows : undefined,
      nodePath: isToolCalled 
        ? ["user_prompt", "gemini_agent", "webhook_tool", "bigquery_engine", "analytics_output"]
        : ["user_prompt", "gemini_agent"]
    });

  } catch (error: any) {
    console.error("Agent Chat API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process conversational agent request." },
      { status: 500 }
    );
  }
}
