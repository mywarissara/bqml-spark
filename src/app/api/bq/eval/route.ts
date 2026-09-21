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
          threshold: 0.1933,
          positive_class_threshold: 0.1933,
          score_threshold: 0.1933,
          positive_class: "1",
          negative_class: "0",
          precision: 0.6992,
          recall: 1.0000,
          accuracy: 0.8000,
          f1_score: 0.8230,
          roc_auc: 0.9310,
        };
        rocCurve = [
          { threshold: 1.0000, false_positive_rate: 0.0000, true_positive_rate: 0.0000, recall: 0.0000 },
          { threshold: 0.8500, false_positive_rate: 0.0350, true_positive_rate: 0.5200, recall: 0.5200 },
          { threshold: 0.6500, false_positive_rate: 0.0820, true_positive_rate: 0.7400, recall: 0.7400 },
          { threshold: 0.5000, false_positive_rate: 0.1450, true_positive_rate: 0.8650, recall: 0.8650 },
          { threshold: 0.3500, false_positive_rate: 0.2240, true_positive_rate: 0.9400, recall: 0.9400 },
          { threshold: 0.1933, false_positive_rate: 0.3738, true_positive_rate: 1.0000, recall: 1.0000 },
          { threshold: 0.1000, false_positive_rate: 0.5800, true_positive_rate: 1.0000, recall: 1.0000 },
          { threshold: 0.0000, false_positive_rate: 1.0000, true_positive_rate: 1.0000, recall: 1.0000 },
        ];
        confusionMatrix = [
          { expected: "1", predicted: "1", count: 465 },
          { expected: "1", predicted: "0", count: 0 },
          { expected: "0", predicted: "1", count: 200 },
          { expected: "0", predicted: "0", count: 335 },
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
        const [rocRows] = await bq.query({
          query: `SELECT * FROM ML.ROC_CURVE(MODEL ${modelPath}) ORDER BY false_positive_rate ASC, threshold DESC`,
        });
        rocCurve = (rocRows || []).map((r: any) => {
          const fpr = Number(r.false_positive_rate?.value ?? r.false_positive_rate ?? 0);
          const tpr = Number(r.true_positive_rate?.value ?? r.recall?.value ?? r.true_positive_rate ?? r.recall ?? 0);
          const thresh = r.threshold?.value ?? r.threshold;
          return {
            threshold: thresh !== undefined && thresh !== null ? Number(thresh) : undefined,
            false_positive_rate: isNaN(fpr) ? 0 : fpr,
            true_positive_rate: isNaN(tpr) ? 0 : tpr,
            recall: isNaN(tpr) ? 0 : tpr,
          };
        });
      } catch (e) {
        console.warn("Could not fetch ROC curve for model:", e);
      }

      try {
        const [cmRows] = await bq.query({ query: `SELECT * FROM ML.CONFUSION_MATRIX(MODEL ${modelPath})` });
        
        const flatCM: any[] = [];
        for (const row of cmRows) {
          const expected = row.expected_label?.value ?? row.expected_label;
          if (Array.isArray(row.predicted_labels)) {
            for (const p of row.predicted_labels) {
              flatCM.push({
                expected: String(p.expected_label?.value ?? expected ?? ""),
                predicted: String(p.predicted_label?.value ?? p.predicted_label ?? ""),
                count: Number(p.count?.value ?? p.count ?? 0),
              });
            }
          } else {
            flatCM.push({
              expected: String(expected ?? ""),
              predicted: String(row.predicted_label?.value ?? row.predicted_label ?? ""),
              count: Number(row.count?.value ?? row.num_predicted?.value ?? row.count ?? row.num_predicted ?? 0),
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

    // Query trained feature names via getMetadata and fallback to ML.FEATURE_INFO
    let trainedFeatures: string[] = [];
    const cleanDataset = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;

    try {
      const [modelMeta] = await bq.dataset(cleanDataset).model(modelName).getMetadata();
      if (modelMeta?.featureColumns && Array.isArray(modelMeta.featureColumns)) {
        trainedFeatures = modelMeta.featureColumns.map((c: any) => c.name).filter(Boolean);
      }
    } catch (metaErr) {
      console.warn("Could not query model getMetadata in eval route:", metaErr);
    }

    if (trainedFeatures.length === 0) {
      try {
        const [featureRows] = await bq.query({
          query: `SELECT input FROM ML.FEATURE_INFO(MODEL ${modelPath})`,
        });
        trainedFeatures = (featureRows || []).map((r: any) => String(r.input || "")).filter(Boolean);
      } catch (e) {
        console.warn("Could not fetch ML.FEATURE_INFO for model:", e);
      }
    }

    return NextResponse.json({
      success: true,
      metrics,
      trainingInfo,
      rocCurve,
      confusionMatrix,
      centroids,
      trainedFeatures,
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
