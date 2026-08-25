import { NextResponse } from "next/server";
import { BigQuery } from "@google-cloud/bigquery";

function cleanPrivateKey(key: string): string {
  if (!key) return "";
  let k = key.trim();
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
    k = k.slice(1, -1);
  }
  return k.replace(/\\n/g, "\n");
}

export async function POST(req: Request) {
  try {
    const {
      projectId,
      datasetName,
      clientEmail,
      privateKey,
      modelName,
      modelType,
      inputs,
    } = await req.json();

    if (!modelName || !inputs) {
      return NextResponse.json({ success: false, error: "Model name and inputs are required." }, { status: 400 });
    }

    const isSimulatedMode = !projectId || !clientEmail || !privateKey;

    if (isSimulatedMode) {
      return runSimulatedPrediction(modelType, inputs);
    }

    // Initialize BigQuery connection
    const formattedPrivateKey = cleanPrivateKey(privateKey);
    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: formattedPrivateKey,
      },
    });

    const cleanDatasetName = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;
    const modelFQN = `${projectId}.${cleanDatasetName}.${modelName}`;

    // Compile single SELECT query for custom inputs
    const featureSelects = Object.entries(inputs).map(([key, val]) => {
      const isNum = !isNaN(Number(val)) && val !== "";
      if (isNum) {
        return `${Number(val)} AS ${key}`;
      }
      return `'${String(val).replace(/'/g, "\\'")}' AS ${key}`;
    }).join(", ");

    const sql = `SELECT * FROM ML.PREDICT(MODEL \`${modelFQN}\`,
      (SELECT ${featureSelects})
    );`;

    const [job] = await bq.createQueryJob({ query: sql });
    const [rows] = await job.getQueryResults();

    if (!rows || rows.length === 0) {
      throw new Error("No prediction outputs returned from BigQuery.");
    }

    return NextResponse.json({
      success: true,
      predictionRow: rows[0],
      sqlUsed: sql,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("BigQuery Predict Route Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to execute prediction job." },
      { status: 500 }
    );
  }
}

// Simulated prediction engine for offline demo mode
function runSimulatedPrediction(modelType: string, inputs: Record<string, any>) {
  let predictionRow: Record<string, any> = { ...inputs };
  const randomVal = Math.random();

  if (modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER") {
    const prob = Math.round((0.35 + Math.random() * 0.6) * 100) / 100;
    const predictedVal = prob > 0.5 ? 1 : 0;
    
    predictionRow["predicted_label"] = predictedVal;
    predictionRow["predicted_label_probs"] = [
      { label: 1, prob },
      { label: 0, prob: Math.round((1 - prob) * 100) / 100 }
    ];
  } else if (modelType === "LINEAR_REG" || modelType === "BOOSTED_TREE_REGRESSOR") {
    let base = 250000;
    
    if (inputs.avg_basket_size || inputs.monetary_spend) {
      base = (Number(inputs.monetary_spend) || 120) * 1.5 + (Number(inputs.avg_basket_size) || 15) * 5;
    } else if (inputs.cost_per_click || inputs.impressions) {
      base = (Number(inputs.impressions) || 5000) * 0.02 * (Number(inputs.cost_per_click) || 1.25);
    } else if (inputs.applicant_age || inputs.loan_amount) {
      base = (Number(inputs.loan_amount) || 10000) * 0.12;
    } else if (inputs.monthly_fee || inputs.hours_listened) {
      base = (Number(inputs.monthly_fee) || 10) + (Number(inputs.hours_listened) || 20) * 0.5;
    } else {
      base = randomVal * 800 + 100;
    }
    
    predictionRow["predicted_label"] = Math.round(base * 100) / 100;
  } else if (modelType === "ARIMA_PLUS") {
    predictionRow["forecast_value"] = Math.round((1200 + randomVal * 450) * 100) / 100;
    predictionRow["prediction_interval_lower_bound"] = predictionRow["forecast_value"] * 0.9;
    predictionRow["prediction_interval_upper_bound"] = predictionRow["forecast_value"] * 1.1;
  } else {
    predictionRow["CENTROID_ID"] = Math.floor(Math.random() * 4) + 1;
    predictionRow["NEAREST_CENTROIDS_DISTANCE"] = [
      { CENTROID_ID: predictionRow["CENTROID_ID"], DISTANCE: Math.round(randomVal * 1.5 * 100) / 100 }
    ];
  }

  const featureSelects = Object.entries(inputs).map(([key, val]) => {
    return `${val} AS ${key}`;
  }).join(", ");
  const mockSql = `SELECT * FROM ML.PREDICT(MODEL \`simulated_project.simulated_dataset.simulated_model\`,
  (SELECT ${featureSelects})
);`;

  return NextResponse.json({
    success: true,
    predictionRow,
    sqlUsed: mockSql,
    isSimulated: true,
  });
}
