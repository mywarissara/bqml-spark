import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";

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
    const { projectId, datasetName, clientEmail, privateKey, modelName, modelType } = await req.json();

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;
    const modelNameStr = modelName || "bqml_model";
    const datasetNameStr = datasetName || "bqml_dataset";
    const projIdStr = projectId || "simulated_project";
    const evalSql = `SELECT * FROM ML.EVALUATE(MODEL \`${projIdStr}.${datasetNameStr}.${modelNameStr}\`);`;

    if (isSimulatedMode) {
      const type = modelType || "LINEAR_REG";

      const trainingInfo = [
        { iteration: 1, loss: 0.85, eval_loss: 0.88 },
        { iteration: 2, loss: 0.62, eval_loss: 0.65 },
        { iteration: 3, loss: 0.45, eval_loss: 0.49 },
        { iteration: 4, loss: 0.32, eval_loss: 0.38 },
        { iteration: 5, loss: 0.24, eval_loss: 0.29 },
      ];

      let metrics: any = null;
      let rocCurve: any = null;
      let confusionMatrix: any = null;
      let centroids: any = null;

      if (type === "LINEAR_REG" || type === "BOOSTED_TREE_REGRESSOR") {
        metrics = {
          r2_score: 0.842,
          mean_absolute_error: 12.45,
          mean_squared_error: 234.12,
        };
      } else if (type === "LOGISTIC_REG" || type === "BOOSTED_TREE_CLASSIFIER") {
        metrics = {
          accuracy: 0.892,
          f1_score: 0.884,
          roc_auc: 0.931,
          precision: 0.891,
          recall: 0.878,
        };
        rocCurve = [
          { false_positive_rate: 0.0, recall: 0.0 },
          { false_positive_rate: 0.1, recall: 0.65 },
          { false_positive_rate: 0.2, recall: 0.82 },
          { false_positive_rate: 0.4, recall: 0.91 },
          { false_positive_rate: 1.0, recall: 1.0 },
        ];
        confusionMatrix = [
          { expected: "0", predicted: "0", count: 420 },
          { expected: "0", predicted: "1", count: 30 },
          { expected: "1", predicted: "0", count: 25 },
          { expected: "1", predicted: "1", count: 380 },
        ];
      } else if (type === "KMEANS") {
        metrics = {
          davies_bouldin_index: 1.24,
          mean_squared_distance: 8.45,
        };
        centroids = [
          {
            centroid_id: 1,
            feature: "category",
            categorical_value: [
              { category: "High Premium", value: 0.65 },
              { category: "Standard", value: 0.35 },
            ],
          },
          {
            centroid_id: 2,
            feature: "category",
            categorical_value: [
              { category: "Standard", value: 0.80 },
              { category: "Basic", value: 0.20 },
            ],
          },
        ];
      } else {
        // ARIMA_PLUS
        metrics = {
          non_seasonal_p: 1,
          non_seasonal_d: 1,
          non_seasonal_q: 1,
          has_drift: true,
        };
      }

      return NextResponse.json({
        success: true,
        metrics,
        trainingInfo,
        rocCurve,
        confusionMatrix,
        centroids,
        sqlUsed: evalSql,
        isSimulated: true,
      });
    }

    if (!modelName || !modelType) {
      return NextResponse.json(
        { success: false, error: "Missing required evaluation model parameters." },
        { status: 400 }
      );
    }

    const formattedPrivateKey = cleanPrivateKey(privateKey);
    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: formattedPrivateKey,
      },
    });

    const modelPath = `\`${projectId}.${datasetName}.${modelName}\``;

    // 1. Fetch overall evaluation metrics via ML.EVALUATE query
    const [evalRows] = await bq.query({ query: evalSql });
    const metrics = evalRows[0] || null;

    // 2. Fetch training logs per iteration
    const [trainingInfo] = await bq.query({
      query: `SELECT * FROM ML.TRAINING_INFO(MODEL ${modelPath}) ORDER BY iteration ASC`,
    });

    let rocCurve = null;
    let confusionMatrix = null;
    let centroids = null;

    const isClassification = modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER";

    if (isClassification) {
      try {
        const [rocRows] = await bq.query({ query: `SELECT * FROM ML.ROC_CURVE(MODEL ${modelPath})` });
        rocCurve = rocRows;
      } catch (e) {
        console.warn("Could not fetch ROC curve for model:", e);
      }

      try {
        const [cmRows] = await bq.query({ query: `SELECT * FROM ML.CONFUSION_MATRIX(MODEL ${modelPath})` });
        
        const flatCM: any[] = [];
        for (const row of cmRows) {
          const expected = row.expected_label;
          if (Array.isArray(row.predicted_labels)) {
            for (const p of row.predicted_labels) {
              flatCM.push({
                expected: String(expected),
                predicted: String(p.predicted_label),
                count: Number(p.count),
              });
            }
          } else {
            flatCM.push({
              expected: String(expected),
              predicted: String(row.predicted_label),
              count: Number(row.num_predicted || row.count || 0),
            });
          }
        }
        confusionMatrix = flatCM;
      } catch (e) {
        console.warn("Could not fetch Confusion Matrix for model:", e);
      }
    }

    if (modelType === "KMEANS") {
      try {
        const [centroidRows] = await bq.query({ query: `SELECT * FROM ML.CENTROIDS(MODEL ${modelPath})` });
        centroids = centroidRows;
      } catch (e) {
        console.warn("Could not fetch centroids for model:", e);
      }
    }

    return NextResponse.json({
      success: true,
      metrics,
      trainingInfo,
      rocCurve,
      confusionMatrix,
      centroids,
      sqlUsed: evalSql,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("GCP BigQuery ML Evaluation Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to retrieve evaluation metrics." },
      { status: 500 }
    );
  }
}
