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

    // 1. Query actual feature columns required by the model via model.getMetadata()
    let modelFeatureNames: string[] = [];
    const featureTypeMap: Record<string, string> = {};

    try {
      const [modelMeta] = await bq.dataset(cleanDatasetName).model(modelName).getMetadata();
      if (modelMeta?.featureColumns && Array.isArray(modelMeta.featureColumns)) {
        modelMeta.featureColumns.forEach((col: any) => {
          if (col.name) {
            modelFeatureNames.push(col.name);
            if (col.type?.typeKind) {
              featureTypeMap[col.name] = col.type.typeKind;
            }
          }
        });
      }
    } catch (metaErr) {
      console.warn("Could not query model getMetadata in predict route:", metaErr);
    }

    // Fallback to ML.FEATURE_INFO if getMetadata did not yield feature columns
    if (modelFeatureNames.length === 0) {
      try {
        const [featureRows] = await bq.query({
          query: `SELECT input FROM ML.FEATURE_INFO(MODEL \`${modelFQN}\`)`,
        });
        modelFeatureNames = (featureRows || []).map((r: any) => String(r.input || "")).filter(Boolean);
      } catch (err) {
        console.warn("Could not query ML.FEATURE_INFO in predict route:", err);
      }
    }

    // 2. Build the initial input map from user inputs + required features
    const allFeatureKeys = Array.from(new Set([
      ...modelFeatureNames,
      ...Object.keys(inputs || {}),
    ]));

    const currentInputs: Record<string, any> = {};
    for (const key of allFeatureKeys) {
      const userVal = inputs?.[key];
      if (userVal !== undefined && userVal !== null && userVal !== "") {
        currentInputs[key] = userVal;
      } else {
        const kind = (featureTypeMap[key] || "").toUpperCase();
        if (kind.includes("INT") || kind.includes("FLOAT") || kind.includes("NUMERIC")) {
          currentInputs[key] = 0;
        } else if (kind === "BOOL") {
          currentInputs[key] = false;
        } else {
          currentInputs[key] = key.toLowerCase().includes("id") ? "1" : "sample";
        }
      }
    }

    // 3. Resilient prediction execution with auto-healing retry loop
    let rows: any = null;
    let finalSql = "";
    let lastError: any = null;

    for (let attempt = 0; attempt < 10; attempt++) {
      const featureSelects = Object.entries(currentInputs).map(([key, val]) => {
        const kind = (featureTypeMap[key] || "").toUpperCase();
        const isNum =
          kind.includes("INT") ||
          kind.includes("FLOAT") ||
          kind.includes("NUMERIC") ||
          (!isNaN(Number(val)) && val !== "" && typeof val !== "boolean" && !kind.includes("STRING"));

        if (isNum) {
          return `${Number(val || 0)} AS \`${key}\``;
        }
        if (typeof val === "boolean") {
          return `${val} AS \`${key}\``;
        }
        return `'${String(val ?? "").replace(/'/g, "\\'")}' AS \`${key}\``;
      }).join(", ");

      finalSql = `SELECT * FROM ML.PREDICT(MODEL \`${modelFQN}\`,
  (SELECT ${featureSelects})
);`;

      try {
        const [job] = await bq.createQueryJob({ query: finalSql });
        const [queryResults] = await job.getQueryResults();
        rows = queryResults;
        break; // Successfully obtained predictions!
      } catch (err: any) {
        lastError = err;
        const errMsg = err.message || "";
        console.warn(`ML.PREDICT attempt ${attempt + 1} encountered error:`, errMsg);

        // Auto-heal missing column errors: "Column <col_name> is not found in the input data to the PREDICT function"
        const missingMatch = errMsg.match(/Column\s+([a-zA-Z0-9_]+)\s+is not found in the input data to the PREDICT function/i);
        if (missingMatch && missingMatch[1]) {
          const missingCol = missingMatch[1];
          console.log(`Auto-healing missing column for ML.PREDICT: ${missingCol}`);
          const isIdOrStr = missingCol.toLowerCase().includes("id") || missingCol.toLowerCase().includes("name") || missingCol.toLowerCase().includes("code");
          currentInputs[missingCol] = isIdOrStr ? "1" : 0;
          continue; // Retry with missing column injected
        }

        // Unrecoverable error
        throw err;
      }
    }

    if (!rows || rows.length === 0) {
      if (lastError) throw lastError;
      throw new Error("No prediction outputs returned from BigQuery.");
    }

    return NextResponse.json({
      success: true,
      predictionRow: rows[0],
      sqlUsed: finalSql,
      requiredFeatures: Object.keys(currentInputs),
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
