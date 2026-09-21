"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useBq } from "@/context/BqContext";
import {
  FileText,
  Share2,
  Download,
  Copy,
  Check,
  ExternalLink,
  Database,
  Cpu,
  Terminal,
  Layers,
  ChevronRight,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Laptop,
  Code2,
  FileCode,
  Clock,
  RefreshCw,
  X
} from "lucide-react";

export const WorkshopHandoverPanel: React.FC = () => {
  const {
    projectId,
    datasetName,
    activeTableId,
    sampleType,
    csvFileName,
    previewData,
    modelName,
    modelType,
    targetLabel,
    selectedFeatures,
    hyperparameters,
    sqlPreview,
    evalMetrics,
    trainingLogs,
    trainingInfo,
    customInputs,
    singleResult,
    activeHackathon,
  } = useBq();

  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"pipeline" | "ui_guide" | "code_guide">("pipeline");
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedDocStatus, setCopiedDocStatus] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle ESC key and lock body scroll while modal is visible
  useEffect(() => {
    if (!showShareModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowShareModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [showShareModal]);

  const cleanProject = projectId || "YOUR_GCP_PROJECT_ID";
  const cleanDataset = datasetName || "bqml_workshop_ds";
  const cleanModel = modelName || "bqml_workshop_model";
  const cleanTable = activeTableId || `${cleanProject}.${cleanDataset}.workshop_dataset`;
  const cleanFeatures = selectedFeatures.length > 0 
    ? selectedFeatures 
    : (previewData?.columns.map(c => c.name).filter(n => n !== targetLabel) || ["feature_1", "feature_2"]);

  // Track real-time synchronization whenever the user chooses data, trains, or evaluates
  useEffect(() => {
    setLastSyncedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  }, [
    activeTableId,
    sampleType,
    csvFileName,
    previewData,
    modelName,
    modelType,
    targetLabel,
    selectedFeatures,
    hyperparameters,
    sqlPreview,
    evalMetrics,
    trainingLogs,
    customInputs,
    singleResult,
  ]);

  // 1. Data Ingestion SQL
  const dataPrepSql = `-- ====================================================================
-- STEP 1: DATASET INITIALIZATION & INGESTION
-- Run this in BigQuery Studio to prepare your data environment
-- ====================================================================

-- 1. Create workshop dataset in your preferred region (e.g. US or EU)
CREATE SCHEMA IF NOT EXISTS \`${cleanProject}.${cleanDataset}\`
OPTIONS(
  location = "US",
  description = "BigQuery ML Workshop Hands-on Environment"
);

-- 2. Verify data records and explore initial schema
SELECT
  *
FROM
  \`${cleanTable}\`
LIMIT 10;

-- 3. Data health check: inspect row counts and non-null counts
SELECT
  COUNT(*) AS total_rows,
  ${targetLabel ? `COUNT(\`${targetLabel}\`) AS non_null_targets,` : ""}
  ${cleanFeatures.slice(0, 3).map(f => `COUNT(\`${f}\`) AS count_${f}`).join(",\n  ")}
FROM
  \`${cleanTable}\`;`;

  // 2. Training SQL
  const trainingSql = `-- ====================================================================
-- STEP 2: MODEL CREATION & TRAINING VIA IN-DATABASE BQML
-- No data leaves BigQuery; training runs distributed across GCP Borg
-- ====================================================================

${sqlPreview || `CREATE OR REPLACE MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`
OPTIONS(
  model_type = '${modelType}',
  ${targetLabel ? `input_label_cols = ['${targetLabel}'],` : ""}
  max_iterations = ${hyperparameters.maxIterations || 15}
) AS
SELECT
  ${targetLabel ? `\`${targetLabel}\`,` : ""}
  ${cleanFeatures.map(f => `\`${f}\``).join(", ")}
FROM
  \`${cleanTable}\`;`}`;

  // 3. Evaluation SQL
  const evaluationSql = `-- ====================================================================
-- STEP 3: MODEL EVALUATION & DIAGNOSTICS
-- Compute performance metrics (Accuracy, ROC AUC, RMSE, or Silhouette)
-- ====================================================================

-- 1. Overall Model Evaluation Metrics
SELECT
  *
FROM
  ML.EVALUATE(
    MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`,
    (
      SELECT
        ${targetLabel ? `\`${targetLabel}\`,` : ""}
        ${cleanFeatures.map(f => `\`${f}\``).join(", ")}
      FROM
        \`${cleanTable}\`
    )
  );

${modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER" ? `-- 2. ROC Curve Diagnostics (True Positive vs False Positive rates)
SELECT
  *
FROM
  ML.ROC_CURVE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`);

-- 3. Confusion Matrix Breakdown
SELECT
  *
FROM
  ML.CONFUSION_MATRIX(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`);` : ""}

${modelType === "KMEANS" ? `-- 2. Cluster Centroid Profiles
SELECT
  *
FROM
  ML.CENTROIDS(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`);` : ""}

-- 4. Inspect Feature Importance (Weights & Coefficients)
SELECT
  *
FROM
  ML.WEIGHTS(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`);`;

  // 4. Prediction SQL
  const predictionSql = `-- ====================================================================
-- STEP 4: PRODUCTION INFERENCE (BATCH & REAL-TIME AD-HOC)
-- Serve predictions directly inside BigQuery or connect to BI / APIs
-- ====================================================================

-- A. Batch Predictions against incoming production data
SELECT
  *
FROM
  ML.PREDICT(
    MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`,
    (
      SELECT
        ${cleanFeatures.map(f => `\`${f}\``).join(", ")}
      FROM
        \`${cleanTable}\`
      LIMIT 100
    )
  );

-- B. Single Record Ad-Hoc Prediction (using an inline STRUCT / SELECT)
SELECT
  *
FROM
  ML.PREDICT(
    MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`,
    (
      SELECT
        ${cleanFeatures.map(f => {
          const val = customInputs[f] || (previewData?.rows[0]?.[f] !== undefined ? String(previewData.rows[0][f]) : "1");
          const isNum = !isNaN(Number(val)) && val.trim() !== "";
          return `${isNum ? val : `'${val}'`} AS \`${f}\``;
        }).join(",\n        ")}
    )
  );`;

  // Combined Master Script
  const fullPipelineSql = `${dataPrepSql}\n\n${trainingSql}\n\n${evaluationSql}\n\n${predictionSql}`;

  // Copy handler
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  // Download SQL Script
  const handleDownloadSql = () => {
    const element = document.createElement("a");
    const file = new Blob([fullPipelineSql], { type: "text/sql;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = `${cleanModel}_full_bigquery_pipeline.sql`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Generate User-Friendly Markdown Guide (.md)
  const generateMarkdownGuide = () => {
    const timestamp = new Date().toLocaleString();
    const isTrained = trainingLogs && trainingLogs.length > 0;
    const isEvaluated = evalMetrics !== null && evalMetrics !== undefined;
    const isTested = singleResult !== null && singleResult !== undefined;

    // Schema rows in markdown table
    const schemaRowsMd = previewData?.columns?.length
      ? previewData.columns
          .map(
            (c) =>
              `| \`${c.name}\` | \`${c.type}\` | ${
                c.name === targetLabel
                  ? "**Target Label (y)**"
                  : cleanFeatures.includes(c.name)
                  ? "Input Feature (X)"
                  : "Metadata / Excluded"
              } |`
          )
          .join("\n")
      : `| \`${targetLabel || "label"}\` | \`INT64\` | **Target Label (y)** |`;

    // Training logs
    const trainingLogsMd = isTrained
      ? "```text\n" + trainingLogs.join("\n") + "\n```"
      : "> ℹ️ _Model training has not been executed yet in this session. You can run training in Step 3 or execute the SQL below in BigQuery Studio._";

    // Evaluation metrics
    let evalMetricsMd = "";
    if (isEvaluated) {
      const entries: { name: string; val: string; desc: string }[] = [];
      if (evalMetrics.accuracy !== undefined) entries.push({ name: "Accuracy", val: `${(Number(evalMetrics.accuracy) * 100).toFixed(1)}%`, desc: "Proportion of total correct predictions across test samples." });
      if (evalMetrics.rocAuc !== undefined) entries.push({ name: "ROC AUC", val: Number(evalMetrics.rocAuc).toFixed(3), desc: "Area under the ROC curve (1.0 is perfect, >0.8 is strong)." });
      if (evalMetrics.f1Score !== undefined) entries.push({ name: "F1 Score", val: Number(evalMetrics.f1Score).toFixed(3), desc: "Harmonic mean of precision and recall." });
      if (evalMetrics.precision !== undefined) entries.push({ name: "Precision", val: Number(evalMetrics.precision).toFixed(3), desc: "Ratio of true positive predictions over all positive predictions." });
      if (evalMetrics.recall !== undefined) entries.push({ name: "Recall", val: Number(evalMetrics.recall).toFixed(3), desc: "Ratio of true positive detections over actual positives." });
      if (evalMetrics.r2Score !== undefined) entries.push({ name: "R² Coefficient", val: Number(evalMetrics.r2Score).toFixed(3), desc: "Variance explained by the model (1.0 is perfect fit)." });
      if (evalMetrics.meanAbsoluteError !== undefined) entries.push({ name: "Mean Absolute Error (MAE)", val: Number(evalMetrics.meanAbsoluteError).toFixed(3), desc: "Average magnitude of absolute errors in target units." });
      if (evalMetrics.meanSquaredError !== undefined) {
        entries.push({ name: "Mean Squared Error (MSE)", val: Number(evalMetrics.meanSquaredError).toFixed(3), desc: "Average squared error magnitude." });
        entries.push({ name: "Root Mean Squared Error (RMSE)", val: Math.sqrt(Number(evalMetrics.meanSquaredError)).toFixed(3), desc: "Square root of MSE in original target metric scale." });
      }
      if (evalMetrics.daviesBouldinIndex !== undefined) entries.push({ name: "Davies-Bouldin Index", val: Number(evalMetrics.daviesBouldinIndex).toFixed(3), desc: "Cluster similarity index (lower values signify better clustering separation)." });
      if (evalMetrics.meanSquaredDistance !== undefined) entries.push({ name: "Mean Squared Distance", val: Number(evalMetrics.meanSquaredDistance).toFixed(3), desc: "Average distance between data points and centroids." });

      evalMetricsMd =
        "| Metric | Measured Score | Interpretation & Benchmark |\n" +
        "| :--- | :--- | :--- |\n" +
        entries.map((m) => `| **${m.name}** | \`${m.val}\` | ${m.desc} |`).join("\n");
    } else {
      evalMetricsMd = "> ℹ️ _Model evaluation has not yet been executed in this session. Run the evaluation SQL query below in BigQuery Studio to compute live validation statistics._";
    }

    const testPredictionMd = isTested
      ? `### 🧪 Sample Test Verification
- **Custom Inputs Tested:** \`${JSON.stringify(customInputs)}\`
- **Predicted Outcome:** \`${JSON.stringify(singleResult)}\`
`
      : "";

    return `# 🚀 BigQuery ML Workshop: End-to-End Handover Guide
> **Generated by Spark BigQuery ML Studio** • Synchronized on ${timestamp}  
> **Project:** \`${cleanProject}\` • **Dataset:** \`${cleanDataset}\` • **Model:** \`${cleanModel}\`

---

## 📌 1. Session Overview & Status

| Item | Configuration | Status / Detail |
| :--- | :--- | :--- |
| **GCP Project** | \`${cleanProject}\` | Active billing project |
| **BigQuery Dataset** | \`${cleanDataset}\` | Region: \`US\` |
| **Data Table** | \`${cleanTable}\` | ${csvFileName ? `CSV: ${csvFileName}` : (sampleType ? `Preset: ${sampleType}` : "BigQuery Table")} |
| **Model Algorithm** | \`${modelType}\` | ${modelType} |
| **Target Column** | \`${targetLabel || "None (Unsupervised)"}\` | Primary prediction label |
| **Features Count** | ${cleanFeatures.length} input features | \`${cleanFeatures.slice(0, 5).join(", ")}${cleanFeatures.length > 5 ? "..." : ""}\` |
| **Training Run** | ${isTrained ? "Completed ✅" : "Pending ⏳"} | ${isTrained ? `${trainingLogs.length} logs recorded` : "Ready to execute"} |
| **Model Evaluation** | ${isEvaluated ? "Evaluated ✅" : "Pending ⏳"} | ${isEvaluated ? "Metrics computed" : "Ready to evaluate"} |

---

## 🗄️ 2. Table Schema & Field Inventory

| Column Name | Data Type | Pipeline Role |
| :--- | :--- | :--- |
${schemaRowsMd}

---

## 🛠️ 3. Step 1: Data Gathering & Exploration

### 🖥️ Google Cloud Console UI Instructions
1. Open **Google Cloud Console** &rarr; Navigation Menu &rarr; **BigQuery Studio** ([console.cloud.google.com/bigquery](https://console.cloud.google.com/bigquery)).
2. Make sure project **\`${cleanProject}\`** is selected in the top bar.
3. In the left **Explorer** panel, click the 3 dots (⋮) next to your project &rarr; **Create dataset**.
4. Set **Dataset ID** to \`${cleanDataset}\`, select region \`US\`, and click **Create dataset**.
5. Click dataset \`${cleanDataset}\` &rarr; 3 dots (⋮) &rarr; **Create table**:
   - Source: **Upload** (for CSV files) or choose existing source.
   - Check **Auto-detect Schema** so BigQuery detects numbers, strings, and timestamps.
   - Click **Create table**.
6. Inspect the created table using the **Schema** and **Preview** tabs.

### 💻 BigQuery SQL Script
\`\`\`sql
${dataPrepSql}
\`\`\`

---

## 🧠 4. Step 2: Model Design & In-Database Training

### 💡 Why ${modelType}?
${modelType === "LOGISTIC_REG" ? "Logistic Regression calculates the probability of binary outcomes (e.g. churn vs retention, fraud vs legitimate). It is fast, interpretable, and produces probability weights for each feature." : ""}
${modelType === "LINEAR_REG" ? "Linear Regression models continuous numerical values (e.g. price, duration, spend) by minimizing mean squared error." : ""}
${modelType === "BOOSTED_TREE_CLASSIFIER" ? "XGBoost classifier constructs an ensemble of gradient-boosted decision trees to model complex non-linear interactions with superior accuracy." : ""}
${modelType === "BOOSTED_TREE_REGRESSOR" ? "XGBoost regressor ensembles decision trees to predict continuous numerical values with high robustness against outliers." : ""}
${modelType === "KMEANS" ? "K-Means performs unsupervised clustering to group customer personas or data clusters based on multidimensional feature distances." : ""}
${modelType === "ARIMA_PLUS" ? "ARIMA+ automatically decomposes seasonal trends, recurring holiday patterns, and anomalies to forecast future time horizons." : ""}

### ⚙️ Tuned Hyperparameters
| Parameter | Value | Purpose |
| :--- | :--- | :--- |
| \`max_iterations\` | \`${hyperparameters.maxIterations || 15}\` | Maximum iterations for convergence |
| \`l1_reg\` | \`${hyperparameters.l1Reg ?? "default"}\` | L1 regularization to prevent overfitting |
| \`l2_reg\` | \`${hyperparameters.l2Reg ?? "default"}\` | L2 weight shrinkage penalty |
${modelType === "KMEANS" ? `| \`num_clusters\` | \`${hyperparameters.numClusters || 3}\` | Number of distinct clusters to form |\n| \`distance_type\` | \`${hyperparameters.distanceType || "EUCLIDEAN"}\` | Centroid distance measurement |\n` : ""}${modelType.includes("BOOSTED_TREE") ? `| \`max_tree_depth\` | \`${hyperparameters.maxDepth || 5}\` | Tree complexity limit |\n` : ""}

### 🖥️ Google Cloud Console UI Instructions
1. Click the **+ (Compose new query)** button in BigQuery Studio.
2. Paste the \`CREATE OR REPLACE MODEL\` query below into the editor.
3. Click **Run**. BigQuery automatically schedules distributed workers across the Google Cloud Borg cluster. Zero infrastructure management required.

### 💻 BigQuery SQL Script
\`\`\`sql
${trainingSql}
\`\`\`

---

## 📊 5. Step 3: Model Training & Evaluation Diagnostics

### 📜 In-Session Training Execution Logs
${trainingLogsMd}

### 📈 Measured Performance Metrics
${evalMetricsMd}

### 🖥️ Google Cloud Console UI Instructions
1. In the Explorer panel, expand \`${cleanDataset}\` &rarr; **Models** &rarr; Click \`${cleanModel}\`.
2. Click the **Evaluation** tab to review ROC AUC curves, confusion matrix, precision/recall, and loss history.
3. Click the **Training** tab to see iteration loss progression and elapsed runtime.

### 💻 BigQuery SQL Script
\`\`\`sql
${evaluationSql}
\`\`\`

---

## 🔮 6. Step 4: Inference & Production Adoption

${testPredictionMd}
### 🚀 Production Deployment Options
1. **Automated Batch Scoring (Scheduled Queries)**: Click **Schedule &rarr; Create new scheduled query** in BigQuery Studio to automatically score incoming daily batches into a target table.
2. **Interactive BI Dashboards (Looker Studio)**: Run \`ML.PREDICT\`, then click **Explore Data &rarr; Explore with Looker Studio** for instant zero-ETL executive reporting.
3. **Vertex AI Model Registry**: Export or register the BQML model with Vertex AI for real-time microservice endpoint serving.

### 💻 BigQuery SQL Script
\`\`\`sql
${predictionSql}
\`\`\`

---

## 🐍 7. Developer Automation: Python SDK & CLI Commands

### Python SDK (\`google-cloud-bigquery\`)
\`\`\`python
from google.cloud import bigquery

# Initialize client
client = bigquery.Client(project="${cleanProject}")

# 1. Execute distributed in-database training
train_sql = """
${sqlPreview || trainingSql}
"""
print("Starting BigQuery ML training job...")
query_job = client.query(train_sql)
query_job.result()  # Blocks until training completes
print(f"Model ${cleanModel} trained successfully in BigQuery!")

# 2. Extract Evaluation Metrics directly into Pandas DataFrame
eval_sql = """
SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)
"""
metrics_df = client.query(eval_sql).to_dataframe()
print(metrics_df.head())
\`\`\`

### Google Cloud Shell / Terminal CLI
\`\`\`bash
# Run training directly via Google Cloud Shell
bq query --use_legacy_sql=false \\
  "CREATE OR REPLACE MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\` OPTIONS(model_type='${modelType}') AS SELECT * FROM \`${cleanTable}\`"

# Evaluate performance
bq query --use_legacy_sql=false \\
  "SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)"
\`\`\`

---

## ✅ 8. Post-Workshop Production Checklist
- [ ] **IAM Roles:** Confirm team members have \`roles/bigquery.admin\` or \`roles/bigquery.dataEditor\` + \`roles/bigquery.jobUser\`.
- [ ] **Cost Optimization:** For tables larger than 10M rows, use table partitioning (e.g. by date) and clustering (e.g. by category or customer ID).
- [ ] **Model Maintenance:** Schedule a monthly retraining job via BigQuery Scheduled Queries or Cloud Composer to avoid model drift.

---
*Generated by Spark BigQuery ML Studio • Author: Miley Warissara (warissara@google.com) • Ready for Production Execution*
`;
  };

  // Download User-friendly Markdown file (.md)
  const handleDownloadMarkdown = () => {
    const markdownContent = generateMarkdownGuide();
    const blob = new Blob([markdownContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BigQuery_ML_Workshop_Guide_${cleanModel}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Dynamic Google Doc Generator (Re-computed every time with latest table, training logs, eval metrics & test results)
  const generateGoogleDocHtml = () => {
    const timestamp = new Date().toLocaleString();
    const isTrained = trainingLogs && trainingLogs.length > 0;
    const isEvaluated = evalMetrics !== null && evalMetrics !== undefined;
    const isTested = singleResult !== null && singleResult !== undefined;

    // Schema rows
    const schemaRowsHtml = previewData?.columns?.length 
      ? previewData.columns.map(c => `
          <tr>
            <td style="border:1px solid #dadce0; padding:8px 12px; font-family:'Courier New', monospace;">${c.name}</td>
            <td style="border:1px solid #dadce0; padding:8px 12px; font-family:'Courier New', monospace; color:#1a73e8;">${c.type}</td>
            <td style="border:1px solid #dadce0; padding:8px 12px;">
              ${c.name === targetLabel ? "<strong style='color:#d93025;'>Target Label (y)</strong>" : (cleanFeatures.includes(c.name) ? "<span style='color:#188038;'>Input Feature (X)</span>" : "Identifier / Excluded")}
            </td>
          </tr>
        `).join("")
      : `<tr><td style="border:1px solid #dadce0; padding:8px 12px;">${targetLabel || "label"}</td><td style="border:1px solid #dadce0; padding:8px 12px;">INT64</td><td style="border:1px solid #dadce0; padding:8px 12px;">Target Label</td></tr>`;

    // Training logs snippet
    const trainingLogsHtml = isTrained
      ? `
        <div style="background:#202124; color:#e8eaed; padding:14px; border-radius:6px; font-family:'Courier New', monospace; font-size:9.5pt; max-height:220px; overflow-y:auto; line-height:1.5;">
          ${trainingLogs.map(l => `<div style="margin-bottom:3px;">${l}</div>`).join("")}
        </div>
      `
      : `<p style="color:#5f6368; font-style:italic;">Model training has not been executed yet in this session. Execute the training SQL below in BigQuery Studio or trigger Step 3 in Spark.</p>`;

    // Evaluation metrics
    let evalMetricsTableHtml = "";
    if (isEvaluated) {
      const metricEntries: { name: string; val: string; desc: string }[] = [];
      if (evalMetrics.accuracy !== undefined) {
        metricEntries.push({ name: "Accuracy", val: `${(Number(evalMetrics.accuracy) * 100).toFixed(1)}%`, desc: "Proportion of total correct predictions across test samples." });
      }
      if (evalMetrics.rocAuc !== undefined) {
        metricEntries.push({ name: "ROC AUC", val: Number(evalMetrics.rocAuc).toFixed(3), desc: "Area under the ROC curve (1.0 is perfect, >0.8 is strong)." });
      }
      if (evalMetrics.f1Score !== undefined) {
        metricEntries.push({ name: "F1 Score", val: Number(evalMetrics.f1Score).toFixed(3), desc: "Harmonic mean of precision and recall." });
      }
      if (evalMetrics.precision !== undefined) {
        metricEntries.push({ name: "Precision", val: Number(evalMetrics.precision).toFixed(3), desc: "Ratio of true positive predictions over all positive predictions." });
      }
      if (evalMetrics.recall !== undefined) {
        metricEntries.push({ name: "Recall", val: Number(evalMetrics.recall).toFixed(3), desc: "Ratio of true positive detections over actual positives." });
      }
      if (evalMetrics.r2Score !== undefined) {
        metricEntries.push({ name: "R² Coefficient", val: Number(evalMetrics.r2Score).toFixed(3), desc: "Variance explained by the model (1.0 is perfect fit)." });
      }
      if (evalMetrics.meanAbsoluteError !== undefined) {
        metricEntries.push({ name: "Mean Absolute Error (MAE)", val: Number(evalMetrics.meanAbsoluteError).toFixed(3), desc: "Average magnitude of absolute errors in target units." });
      }
      if (evalMetrics.meanSquaredError !== undefined) {
        metricEntries.push({ name: "Mean Squared Error (MSE)", val: Number(evalMetrics.meanSquaredError).toFixed(3), desc: "Average squared error magnitude." });
        metricEntries.push({ name: "Root Mean Squared Error (RMSE)", val: Math.sqrt(Number(evalMetrics.meanSquaredError)).toFixed(3), desc: "Square root of MSE in original target metric scale." });
      }
      if (evalMetrics.daviesBouldinIndex !== undefined) {
        metricEntries.push({ name: "Davies-Bouldin Index", val: Number(evalMetrics.daviesBouldinIndex).toFixed(3), desc: "Cluster similarity index (lower values signify better clustering separation)." });
      }
      if (evalMetrics.meanSquaredDistance !== undefined) {
        metricEntries.push({ name: "Mean Squared Distance", val: Number(evalMetrics.meanSquaredDistance).toFixed(3), desc: "Average distance between data points and centroids." });
      }

      evalMetricsTableHtml = `
        <table style="width:100%; border-collapse:collapse; margin:14px 0;">
          <thead>
            <tr style="background:#e8f0fe; color:#1a73e8;">
              <th style="border:1px solid #dadce0; padding:10px 14px; text-align:left;">Metric</th>
              <th style="border:1px solid #dadce0; padding:10px 14px; text-align:left;">Measured Score</th>
              <th style="border:1px solid #dadce0; padding:10px 14px; text-align:left;">Interpretation & Benchmark</th>
            </tr>
          </thead>
          <tbody>
            ${metricEntries.map(m => `
              <tr>
                <td style="border:1px solid #dadce0; padding:9px 12px; font-weight:600;">${m.name}</td>
                <td style="border:1px solid #dadce0; padding:9px 12px; font-family:'Courier New', monospace; font-weight:700; color:#188038;">${m.val}</td>
                <td style="border:1px solid #dadce0; padding:9px 12px; color:#3c4043;">${m.desc}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
    } else {
      evalMetricsTableHtml = `<p style="color:#5f6368; font-style:italic;">Model evaluation has not yet been executed in this session. Run the evaluation SQL query below in BigQuery Studio to compute live validation statistics.</p>`;
    }

    // Testing sample result
    let testPredictionHtml = "";
    if (isTested) {
      testPredictionHtml = `
        <div style="background:#f8f9fa; border:1px solid #dadce0; border-radius:8px; padding:16px; margin:16px 0;">
          <h4 style="margin-top:0; color:#202124;">Sample Test Verification Executed</h4>
          <p><strong>Custom Inputs Tested:</strong> <code>${JSON.stringify(customInputs)}</code></p>
          <p><strong>Predicted Outcome:</strong> <code>${JSON.stringify(singleResult)}</code></p>
        </div>
      `;
    }

    return `<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>BigQuery ML Workshop Handover Guide - ${cleanModel}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; line-height: 1.6; color: #202124; max-width: 800px; margin: 40px auto; padding: 0 20px; font-size: 11pt; }
    h1 { color: #1a73e8; font-size: 24pt; margin-bottom: 6px; font-weight: 700; border-bottom: 2px solid #e8eaed; padding-bottom: 12px; }
    h2 { color: #202124; font-size: 16pt; margin-top: 32px; margin-bottom: 8px; font-weight: 600; border-bottom: 1px solid #f1f3f4; padding-bottom: 6px; }
    h3 { color: #3c4043; font-size: 12pt; margin-top: 20px; margin-bottom: 6px; font-weight: 600; }
    p, li { font-size: 11pt; color: #3c4043; }
    .meta-box { background: #f8f9fa; border: 1px solid #dadce0; border-radius: 8px; padding: 16px; margin: 20px 0; }
    .status-badge { display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 9.5pt; font-weight: 600; margin-right: 6px; }
    .status-success { background: #e6f4ea; color: #137333; border: 1px solid #ceead6; }
    .status-pending { background: #fef7e0; color: #b06000; border: 1px solid #feefc3; }
    pre { background: #f8f9fa; border: 1px solid #dadce0; border-radius: 8px; padding: 14px; overflow-x: auto; font-family: "Courier New", Courier, monospace; font-size: 9.5pt; line-height: 1.45; color: #174ea6; }
    .tip-box { background: #e8f0fe; border-left: 4px solid #1a73e8; padding: 12px 16px; margin: 16px 0; border-radius: 0 8px 8px 0; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 10pt; }
    th, td { border: 1px solid #dadce0; padding: 8px 12px; text-align: left; }
    th { background: #f8f9fa; font-weight: 600; }
  </style>
</head>
<body>
  <h1>BigQuery ML Workshop: End-to-End Handover Guide</h1>
  <p><strong>Generated from Spark BigQuery ML Studio</strong> • Author: Miley Warissara (<a href="mailto:warissara@google.com">warissara@google.com</a>) • Live synchronized at ${timestamp}</p>

  <!-- Live Session Status Tracker -->
  <div style="margin: 16px 0;">
    <span class="status-badge status-success">Data: ${cleanTable.split(".").pop()}</span>
    <span class="status-badge ${isTrained ? "status-success" : "status-pending"}">${isTrained ? "Training: Completed" : "Training: Pending"}</span>
    <span class="status-badge ${isEvaluated ? "status-success" : "status-pending"}">${isEvaluated ? "Evaluation: Completed" : "Evaluation: Pending"}</span>
    <span class="status-badge ${isTested ? "status-success" : "status-pending"}">${isTested ? "Test Inference: Executed" : "Test Inference: Pending"}</span>
  </div>

  <div class="meta-box">
    <h3 style="margin-top:0;">Session Parameter Summary</h3>
    <table>
      <tr><th style="width:200px;">GCP Project ID</th><td>${cleanProject}</td></tr>
      <tr><th>Dataset Location</th><td>${cleanDataset} (Region: US)</td></tr>
      <tr><th>Data Table</th><td>${cleanTable}</td></tr>
      <tr><th>Data Source Type</th><td>${csvFileName ? `Uploaded CSV File (${csvFileName})` : (sampleType ? `Industry Preset (${sampleType})` : "BigQuery Table")}</td></tr>
      <tr><th>Target Label</th><td>${targetLabel || "None (Unsupervised Clustering)"}</td></tr>
      <tr><th>Model Name</th><td><code>${cleanModel}</code></td></tr>
      <tr><th>Model Architecture</th><td><code>${modelType}</code></td></tr>
      <tr><th>Active Features (${cleanFeatures.length})</th><td>${cleanFeatures.join(", ")}</td></tr>
    </table>
  </div>

  <h2>Table Schema & Field Inventory</h2>
  <p>This table lists every column detected from your selected dataset, indicating whether it serves as the target label or an input training feature:</p>
  <table>
    <thead>
      <tr style="background:#f1f3f4;">
        <th>Field Name</th>
        <th>Data Type</th>
        <th>Pipeline Role</th>
      </tr>
    </thead>
    <tbody>
      ${schemaRowsHtml}
    </tbody>
  </table>

  <h2>Step 1: Data Gathering & Ingestion</h2>
  <p>In this step, you selected and prepared your tabular data for machine learning.</p>
  
  <h3>Google Cloud Console UI Instructions:</h3>
  <ol>
    <li>Open <strong>Google Cloud Console</strong> &rarr; Navigation Menu &rarr; <strong>BigQuery Studio</strong> (<a href="https://console.cloud.google.com/bigquery">console.cloud.google.com/bigquery</a>).</li>
    <li>Select project <strong>${cleanProject}</strong> in the top-left project switcher.</li>
    <li>In the left <strong>Explorer</strong> panel, click the three dots icon (⋮) next to your project &rarr; <strong>Create dataset</strong>.</li>
    <li>Set <strong>Dataset ID</strong> to <code>${cleanDataset}</code>, choose region <code>US</code>, and click <strong>Create dataset</strong>.</li>
    <li>Click dataset <strong>${cleanDataset}</strong> &rarr; three dots (⋮) &rarr; <strong>Create table</strong>:
      <ul>
        <li>Source: <strong>Upload</strong> (for your CSV file) or select an existing table.</li>
        <li>Check <strong>Auto-detect Schema</strong> so BigQuery parses numeric, string, and timestamp types.</li>
        <li>Click <strong>Create table</strong>.</li>
      </ul>
    </li>
    <li>Click the created table to view the <strong>Schema</strong> and <strong>Preview</strong> tabs in BigQuery Studio.</li>
  </ol>

  <h3>BigQuery SQL Script:</h3>
  <pre>${dataPrepSql}</pre>

  <h2>Step 2: Model Design & Architecture Configuration</h2>
  <p>You configured your model parameters directly inside BigQuery. BigQuery ML trains models on serverless infrastructure without needing GPUs, containers, or Python runtimes.</p>

  <h3>Why ${modelType}?</h3>
  <p>
    ${modelType === "LOGISTIC_REG" ? "Logistic Regression calculates the probability of binary outcomes (e.g. churn vs retention, fraud vs legitimate). It is highly interpretable, trains in seconds, and provides statistical weights for every feature." : ""}
    ${modelType === "LINEAR_REG" ? "Linear Regression models continuous numerical targets (e.g. price, duration, spend). It minimizes mean squared error to provide continuous predictions." : ""}
    ${modelType === "BOOSTED_TREE_CLASSIFIER" ? "Boosted Trees (XGBoost) classifier combines gradient-boosted decision trees to model complex non-linear patterns with top-tier classification accuracy." : ""}
    ${modelType === "BOOSTED_TREE_REGRESSOR" ? "Boosted Trees (XGBoost) regressor ensembles decision trees to predict continuous quantities with high resistance to outliers." : ""}
    ${modelType === "KMEANS" ? "K-Means performs unsupervised clustering, grouping records into distinct centroids based on multi-dimensional feature distance without requiring target labels." : ""}
    ${modelType === "ARIMA_PLUS" ? "ARIMA+ automatically decomposes seasonal patterns, recurring daily/weekly spikes, and holiday effects to forecast future time horizons." : ""}
  </p>

  <h3>Google Cloud Console UI Instructions:</h3>
  <ol>
    <li>In BigQuery Studio, click the <strong>+ (Compose new query)</strong> button in the top tab bar.</li>
    <li>Paste the <code>CREATE OR REPLACE MODEL</code> query below into the editor.</li>
    <li>Click <strong>Run</strong>. BigQuery schedules distributed workers across the fleet to train your model.</li>
  </ol>

  <h3>BigQuery SQL Script:</h3>
  <pre>${trainingSql}</pre>

  <h2>Step 3: Training Progress & Model Evaluation</h2>
  <p>BigQuery automatically saves the trained weights into your dataset as a first-class model artifact.</p>

  <h3>In-Session Training Logs:</h3>
  ${trainingLogsHtml}

  <h3>Model Performance Metrics:</h3>
  ${evalMetricsTableHtml}

  <h3>Google Cloud Console UI Instructions:</h3>
  <ol>
    <li>In the Explorer panel on the left, expand <code>${cleanDataset}</code> &rarr; <strong>Models</strong> &rarr; Click <code>${cleanModel}</code>.</li>
    <li>Click the <strong>Evaluation</strong> tab to review key metrics (ROC AUC, Precision, Recall, Accuracy, or Loss curves).</li>
    <li>Click the <strong>Training</strong> tab to see training loss progression per iteration and total training duration.</li>
  </ol>

  <h3>BigQuery SQL Script:</h3>
  <pre>${evaluationSql}</pre>

  <h2>Step 4: Inference & Production Adoption</h2>
  <p>To generate predictions for business users, scheduled pipelines, or dashboards, use <code>ML.PREDICT</code>.</p>

  ${testPredictionHtml}

  <h3>Google Cloud Console UI Instructions:</h3>
  <ol>
    <li><strong>Schedule Batch Scoring:</strong> In the query editor with your <code>ML.PREDICT</code> query, click <strong>Schedule</strong> &rarr; <strong>Create new scheduled query</strong>. Specify recurrence (e.g. Daily at 02:00 AM) to automatically score incoming data into a reporting table.</li>
    <li><strong>Build BI Dashboards in Looker Studio:</strong> Run your <code>ML.PREDICT</code> query, then click <strong>Explore Data</strong> &rarr; <strong>Explore with Looker Studio</strong> to build interactive executive dashboards with zero ETL movement.</li>
    <li><strong>Vertex AI Integration:</strong> Register your model with Vertex AI Model Registry with one click to enable low-latency REST endpoint serving.</li>
  </ol>

  <h3>BigQuery SQL Script:</h3>
  <pre>${predictionSql}</pre>

  <h2>Developer Automation: Python SDK & CLI Commands</h2>
  <p>If your team runs automated ML pipelines via Apache Airflow, dbt, or Python notebooks:</p>

  <h3>Python SDK (google-cloud-bigquery):</h3>
  <pre>from google.cloud import bigquery

client = bigquery.Client(project="${cleanProject}")

# 1. Execute distributed in-database training
train_sql = """
${sqlPreview || trainingSql}
"""
print("Starting BigQuery ML training job...")
query_job = client.query(train_sql)
query_job.result()  # Blocks until training completes
print(f"Model ${cleanModel} trained successfully in BigQuery!")

# 2. Extract Evaluation Metrics directly into Pandas DataFrame
eval_sql = """
SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)
"""
metrics_df = client.query(eval_sql).to_dataframe()
print(metrics_df.head())</pre>

  <h3>Google Cloud Shell / Terminal CLI:</h3>
  <pre># Run training directly in Cloud Shell
bq query --use_legacy_sql=false \\
  "CREATE OR REPLACE MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\` OPTIONS(model_type='${modelType}') AS SELECT * FROM \`${cleanTable}\`"

# Evaluate performance
bq query --use_legacy_sql=false \\
  "SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)"</pre>

  <div class="tip-box">
    <strong>Post-Workshop Production Checklist:</strong><br/>
    ✓ Verify GCP IAM permissions: <code>roles/bigquery.admin</code> or <code>roles/bigquery.dataEditor</code> + <code>roles/bigquery.jobUser</code>.<br/>
    ✓ Set table partitioning and clustering for production datasets with &gt;10M rows to optimize query performance and budget.
  </div>
</body>
</html>`;
  };

  // Open Google Docs and copy rich content
  const handleOpenGoogleDoc = async () => {
    const htmlContent = generateGoogleDocHtml();
    const markdownContent = generateMarkdownGuide();
    
    // Copy rich HTML and clean markdown to clipboard so both rich and plain paste contain the full guide
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        const textBlob = new Blob([markdownContent], { type: "text/plain" });
        const htmlBlob = new Blob([htmlContent], { type: "text/html" });
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": textBlob,
            "text/html": htmlBlob,
          })
        ]);
        setCopiedDocStatus(true);
      } else {
        await navigator.clipboard.writeText(markdownContent);
        setCopiedDocStatus(true);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(markdownContent);
        setCopiedDocStatus(true);
      } catch (err) {
        console.error("Clipboard error:", err);
      }
    }

    // Open blank Google Doc in new tab
    window.open("https://docs.new", "_blank");
  };

  // Download .doc file for Google Drive / Microsoft Word
  const handleDownloadDocFile = () => {
    const htmlContent = generateGoogleDocHtml();
    const blob = new Blob(["\ufeff" + htmlContent], {
      type: "application/msword;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BigQuery_ML_Workshop_Adoption_Guide_${cleanModel}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isTrained = trainingLogs && trainingLogs.length > 0;
  const isEvaluated = evalMetrics !== null && evalMetrics !== undefined;

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Action Header */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-200/80 pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-zinc-950 text-white text-[10px] font-mono">
                04
              </span>
              <h2 className="text-xs font-medium tracking-tight text-zinc-900">
                Workshop Recap & BigQuery Adoption Guide
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-500 max-w-2xl leading-relaxed">
              Complete review of your machine learning pipeline from Step 1 to Step 3. Here is the translated BigQuery SQL syntax and Cloud Console UI guide so you can immediately adopt BigQuery ML on your own GCP platform.
            </p>

            {/* Real-time sync indicator */}
            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Instructions synchronized live with your workshop actions</span>
              {lastSyncedTime && (
                <>
                  <span className="text-zinc-300">•</span>
                  <span className="text-zinc-400 font-mono text-[11px]">Updated {lastSyncedTime}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleCopy(fullPipelineSql, "full_sql")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 px-3 py-1.5 text-xs font-medium cursor-pointer shadow-2xs transition-colors"
            >
              {copiedSection === "full_sql" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSection === "full_sql" ? "Copied SQL" : "Copy All SQL"}</span>
            </button>

            <button
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 px-3 py-1.5 text-xs font-medium cursor-pointer shadow-2xs transition-colors"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Download Guide (.md)</span>
            </button>

            <button
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer shadow-xs transition-all"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share / Google Doc</span>
            </button>
          </div>
        </div>

        {/* Pipeline Summary Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
          <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70">
            <div className="text-[11px] text-zinc-400 font-medium">Dataset Source</div>
            <div className="text-xs font-medium text-zinc-900 mt-1 truncate" title={cleanTable}>
              {csvFileName ? `CSV: ${csvFileName}` : (sampleType ? `Sample: ${sampleType}` : cleanTable.split(".").pop())}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
              {previewData?.rows?.length ? `${previewData.rows.length} preview rows` : "Connected"}
            </div>
          </div>

          <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70">
            <div className="text-[11px] text-zinc-400 font-medium">Model Type</div>
            <div className="text-xs font-medium text-zinc-900 mt-1 truncate">
              {modelType}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 truncate font-mono">
              {cleanModel}
            </div>
          </div>

          <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70">
            <div className="text-[11px] text-zinc-400 font-medium">Target & Features</div>
            <div className="text-xs font-medium text-zinc-900 mt-1 truncate">
              {targetLabel || "Unsupervised"}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
              {cleanFeatures.length} input features
            </div>
          </div>

          <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70">
            <div className="text-[11px] text-zinc-400 font-medium">Evaluation Status</div>
            <div className="text-xs font-medium text-zinc-900 mt-1 flex items-center gap-1">
              <span className={`h-1.5 w-1.5 rounded-full ${evalMetrics ? "bg-emerald-500" : "bg-amber-400"}`} />
              <span>{evalMetrics ? "Trained & Evaluated" : (isTrained ? "Trained" : "Configured")}</span>
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
              {evalMetrics?.rocAuc ? `AUC: ${Number(evalMetrics.rocAuc).toFixed(3)}` : (evalMetrics?.accuracy ? `Acc: ${(Number(evalMetrics.accuracy) * 100).toFixed(1)}%` : (evalMetrics?.r2Score ? `R²: ${Number(evalMetrics.r2Score).toFixed(3)}` : "Ready to run"))}
            </div>
          </div>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("pipeline")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "pipeline"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Interactive SQL Pipeline</span>
          </button>

          <button
            onClick={() => setActiveTab("ui_guide")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "ui_guide"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
            }`}
          >
            <Laptop className="h-3.5 w-3.5" />
            <span>Cloud Console UI Instructions</span>
          </button>

          <button
            onClick={() => setActiveTab("code_guide")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "code_guide"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Developer Code Reference (Python/CLI)</span>
          </button>
        </div>

        <span className="text-[11px] text-zinc-400 font-mono hidden md:inline">
          GCP Project: {cleanProject}
        </span>
      </div>

      {/* TAB 1: INTERACTIVE SQL PIPELINE */}
      {activeTab === "pipeline" && (
        <div className="space-y-6 animate-fade-in">
          
          {/* STEP 1 RECAP */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded bg-zinc-100 text-zinc-700 text-xs font-mono font-medium">
                  1
                </div>
                <h3 className="text-xs font-medium text-zinc-900">
                  Step 1: Dataset Creation & Data Exploration
                </h3>
              </div>
              <button
                onClick={() => handleCopy(dataPrepSql, "step1")}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-1 rounded-md bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {copiedSection === "step1" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copiedSection === "step1" ? "Copied" : "Copy SQL"}</span>
              </button>
            </div>

            <div className="text-xs text-zinc-600 mb-3 space-y-1">
              <p>
                <strong>What you did:</strong> Connected to your Google Cloud project, initialized dataset <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">{cleanDataset}</code>, and inspected features from table <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">{cleanTable}</code>.
              </p>
              <p className="text-zinc-400 text-[11px]">
                💡 In BigQuery, tables store massive tabular data partitioned and clustered automatically without requiring external database provisioning.
              </p>
            </div>

            <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
              <code>{dataPrepSql}</code>
            </pre>
          </div>

          {/* STEP 2 RECAP */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded bg-zinc-100 text-zinc-700 text-xs font-mono font-medium">
                  2
                </div>
                <h3 className="text-xs font-medium text-zinc-900">
                  Step 2: Model Design & In-Database Training Query
                </h3>
              </div>
              <button
                onClick={() => handleCopy(trainingSql, "step2")}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-1 rounded-md bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {copiedSection === "step2" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copiedSection === "step2" ? "Copied" : "Copy SQL"}</span>
              </button>
            </div>

            <div className="text-xs text-zinc-600 mb-3 space-y-1">
              <p>
                <strong>What you did:</strong> Chose model architecture <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">{modelType}</code>, set target outcome <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">{targetLabel || "None"}</code>, and trained the model using in-place SQL.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="bg-zinc-50 p-2 rounded border border-zinc-100">
                  <span className="text-zinc-400 font-mono block text-[10px]">CLAUSE:</span>
                  <span className="font-semibold text-zinc-800">CREATE MODEL</span>
                  <p className="text-zinc-500 mt-0.5 text-[10px]">Creates the model directly as a queryable GCP asset.</p>
                </div>
                <div className="bg-zinc-50 p-2 rounded border border-zinc-100">
                  <span className="text-zinc-400 font-mono block text-[10px]">CLAUSE:</span>
                  <span className="font-semibold text-zinc-800">OPTIONS(...)</span>
                  <p className="text-zinc-500 mt-0.5 text-[10px]">Tunes hyperparameters like iterations and regularization.</p>
                </div>
                <div className="bg-zinc-50 p-2 rounded border border-zinc-100">
                  <span className="text-zinc-400 font-mono block text-[10px]">CLAUSE:</span>
                  <span className="font-semibold text-zinc-800">AS SELECT</span>
                  <p className="text-zinc-500 mt-0.5 text-[10px]">Zero ETL: feeds data directly from BigQuery tables.</p>
                </div>
              </div>
            </div>

            <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
              <code>{trainingSql}</code>
            </pre>
          </div>

          {/* STEP 3 RECAP */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded bg-zinc-100 text-zinc-700 text-xs font-mono font-medium">
                  3
                </div>
                <h3 className="text-xs font-medium text-zinc-900">
                  Step 3: Model Evaluation, Diagnostics & Weight Inspection
                </h3>
              </div>
              <button
                onClick={() => handleCopy(evaluationSql, "step3")}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-1 rounded-md bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {copiedSection === "step3" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copiedSection === "step3" ? "Copied" : "Copy SQL"}</span>
              </button>
            </div>

            <div className="text-xs text-zinc-600 mb-3 space-y-1">
              <p>
                <strong>What you did:</strong> Computed validation statistics via <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">ML.EVALUATE</code> to ensure the model generalizes properly to unseen test data.
              </p>
              <p className="text-zinc-400 text-[11px]">
                💡 BigQuery ML automatically handles data splitting, one-hot encoding for categorical strings, and feature normalization behind the scenes.
              </p>
            </div>

            <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
              <code>{evaluationSql}</code>
            </pre>
          </div>

          {/* STEP 4 RECAP: INFERENCE */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded bg-zinc-100 text-zinc-700 text-xs font-mono font-medium">
                  4
                </div>
                <h3 className="text-xs font-medium text-zinc-900">
                  Step 4: Real-time & Batch Production Inference
                </h3>
              </div>
              <button
                onClick={() => handleCopy(predictionSql, "step4")}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-1 rounded-md bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {copiedSection === "step4" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copiedSection === "step4" ? "Copied" : "Copy SQL"}</span>
              </button>
            </div>

            <div className="text-xs text-zinc-600 mb-3 space-y-1">
              <p>
                <strong>How to use this in production:</strong> Run <code className="bg-zinc-100 px-1 py-0.5 rounded text-zinc-800 font-mono text-[11px]">ML.PREDICT</code> against new incoming tables, or score single records on demand via API.
              </p>
            </div>

            <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
              <code>{predictionSql}</code>
            </pre>
          </div>
        </div>
      )}

      {/* TAB 2: CLOUD CONSOLE UI INSTRUCTIONS */}
      {activeTab === "ui_guide" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs space-y-6">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="text-xs font-medium text-zinc-900 flex items-center gap-2">
                <Laptop className="h-4 w-4 text-zinc-700" />
                Step-by-Step UI Guide: Running in Google Cloud Console
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                Follow this guide to replicate every workshop action directly in your company's Google Cloud BigQuery Studio.
              </p>
            </div>

            <div className="space-y-6 text-xs text-zinc-700">
              {/* UI Step 1 */}
              <div className="flex gap-4 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 font-medium font-mono text-xs">
                  1
                </span>
                <div className="space-y-1.5 flex-1">
                  <h4 className="font-medium text-zinc-900 text-xs">Open BigQuery Studio</h4>
                  <p className="text-zinc-600 leading-relaxed">
                    Go to <a href="https://console.cloud.google.com/bigquery" target="_blank" rel="noreferrer" className="text-zinc-900 underline font-medium inline-flex items-center gap-0.5">console.cloud.google.com/bigquery <ExternalLink className="h-3 w-3" /></a> and ensure your project <code className="bg-zinc-100 px-1 py-0.5 rounded font-mono text-zinc-800">{cleanProject}</code> is selected in the top project dropdown.
                  </p>
                </div>
              </div>

              {/* UI Step 2 */}
              <div className="flex gap-4 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 font-medium font-mono text-xs">
                  2
                </span>
                <div className="space-y-1.5 flex-1">
                  <h4 className="font-medium text-zinc-900 text-xs">Create Dataset & Ingest Data</h4>
                  <ul className="list-disc list-inside space-y-1 text-zinc-600 leading-relaxed">
                    <li>In the left <strong>Explorer</strong> panel, locate your project name and click the three dots icon (⋮) &rarr; <strong>Create dataset</strong>.</li>
                    <li>Set <strong>Dataset ID</strong> to <code className="bg-zinc-100 px-1 py-0.5 rounded font-mono text-zinc-800">{cleanDataset}</code> and select region (e.g. <code>US</code>). Click <strong>Create Dataset</strong>.</li>
                    <li>Click the dataset's three dots (⋮) &rarr; <strong>Create table</strong> &rarr; In <em>Source</em>, choose <strong>Upload</strong> (for CSV files) or select an existing table.</li>
                    <li>Check <strong>Auto-detect Schema</strong> and click <strong>Create table</strong>.</li>
                  </ul>
                </div>
              </div>

              {/* UI Step 3 */}
              <div className="flex gap-4 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 font-medium font-mono text-xs">
                  3
                </span>
                <div className="space-y-1.5 flex-1">
                  <h4 className="font-medium text-zinc-900 text-xs">Run the Model Training Query</h4>
                  <ul className="list-disc list-inside space-y-1 text-zinc-600 leading-relaxed">
                    <li>Click the <strong>+ (Compose new query)</strong> button in the editor panel.</li>
                    <li>Paste the SQL from Step 2 of the pipeline: <code className="bg-zinc-100 px-1 py-0.5 rounded font-mono text-zinc-800">CREATE OR REPLACE MODEL ...</code>.</li>
                    <li>Click the blue <strong>Run</strong> button. Watch the query results tab report execution progress. Training runs natively in BigQuery without spinning up any VM infrastructure.</li>
                  </ul>
                </div>
              </div>

              {/* UI Step 4 */}
              <div className="flex gap-4 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 font-medium font-mono text-xs">
                  4
                </span>
                <div className="space-y-1.5 flex-1">
                  <h4 className="font-medium text-zinc-900 text-xs">Inspect Built-in Model Tabs</h4>
                  <p className="text-zinc-600 leading-relaxed">
                    Once training completes, expand your dataset in the Explorer panel &rarr; Expand <strong>Models</strong> &rarr; Click on <code className="bg-zinc-100 px-1 py-0.5 rounded font-mono text-zinc-800">{cleanModel}</code>.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                    <div className="bg-zinc-50 p-2.5 rounded border border-zinc-200/80">
                      <span className="font-medium text-zinc-900">Schema Tab</span>
                      <p className="text-zinc-500 text-[11px] mt-0.5">Displays all input feature columns and types detected by BigQuery.</p>
                    </div>
                    <div className="bg-zinc-50 p-2.5 rounded border border-zinc-200/80">
                      <span className="font-medium text-zinc-900">Training Tab</span>
                      <p className="text-zinc-500 text-[11px] mt-0.5">Shows learning rate curves, loss per iteration, and execution duration.</p>
                    </div>
                    <div className="bg-zinc-50 p-2.5 rounded border border-zinc-200/80">
                      <span className="font-medium text-zinc-900">Evaluation Tab</span>
                      <p className="text-zinc-500 text-[11px] mt-0.5">Interactive ROC Curves, Confusion Matrices, Precision, and Recall sliders.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* UI Step 5 */}
              <div className="flex gap-4 items-start">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 font-medium font-mono text-xs">
                  5
                </span>
                <div className="space-y-1.5 flex-1">
                  <h4 className="font-medium text-zinc-900 text-xs">Production Deployment: Looker Studio & Scheduled Queries</h4>
                  <ul className="list-disc list-inside space-y-1 text-zinc-600 leading-relaxed">
                    <li><strong>Scheduled Execution:</strong> In the query editor with your <code>ML.PREDICT</code> query, click <strong>Schedule &rarr; Create new scheduled query</strong> to automatically score incoming daily batches.</li>
                    <li><strong>Interactive Dashboards:</strong> Run your <code>ML.PREDICT</code> query, then click <strong>Explore Data &rarr; Explore with Looker Studio</strong> to instantly build executive BI dashboards with zero data movement.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DEVELOPER CODE REFERENCE (PYTHON & CLI) */}
      {activeTab === "code_guide" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs space-y-6">
            <div>
              <h3 className="text-xs font-medium text-zinc-900">
                Developer Adoption: Python SDK & gcloud CLI
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                If your engineering team prefers Python notebooks, Airflow pipelines, or automated CI/CD scripts.
              </p>
            </div>

            {/* Python Snippet */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-800 font-mono">Python (google-cloud-bigquery)</span>
                <button
                  onClick={() => handleCopy(`from google.cloud import bigquery

client = bigquery.Client(project="${cleanProject}")

# 1. Train Model via Python
train_query = """
${sqlPreview || trainingSql}
"""
job = client.query(train_query)
job.result()  # Wait for training to complete
print("Model trained successfully in BigQuery!")

# 2. Evaluate
eval_query = """
SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)
"""
eval_df = client.query(eval_query).to_dataframe()
print(eval_df)
`, "py_code")}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-0.5 rounded bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  {copiedSection === "py_code" ? "Copied" : "Copy Python"}
                </button>
              </div>
              <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
                <code>{`from google.cloud import bigquery

# Initialize BigQuery Client
client = bigquery.Client(project="${cleanProject}")

# 1. Execute distributed in-database training
train_sql = """
${sqlPreview || trainingSql}
"""
print("Starting BigQuery ML training job...")
query_job = client.query(train_sql)
query_job.result()  # Blocks until training completes
print(f"Model ${cleanModel} trained successfully!")

# 2. Extract Evaluation Metrics directly into Pandas DataFrame
eval_sql = """
SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)
"""
metrics_df = client.query(eval_sql).to_dataframe()
print(metrics_df.head())`}</code>
              </pre>
            </div>

            {/* gcloud / bq CLI Snippet */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-800 font-mono">Terminal / Cloud Shell (bq CLI)</span>
                <button
                  onClick={() => handleCopy(`bq query --use_legacy_sql=false "${sqlPreview.replace(/\n/g, " ")}"`, "cli_code")}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 px-2 py-0.5 rounded bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  {copiedSection === "cli_code" ? "Copied" : "Copy CLI"}
                </button>
              </div>
              <pre className="p-3.5 bg-zinc-950 text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800">
                <code>{`# Run training directly via Google Cloud Shell or Terminal
bq query --use_legacy_sql=false \\
  "CREATE OR REPLACE MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\` OPTIONS(model_type='${modelType}') AS SELECT * FROM \`${cleanTable}\`"

# Evaluate performance
bq query --use_legacy_sql=false \\
  "SELECT * FROM ML.EVALUATE(MODEL \`${cleanProject}.${cleanDataset}.${cleanModel}\`)"`}</code>
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* SHARE / GOOGLE DOC MODAL VIA PORTAL TO PREVENT ANCESTOR TRANSFORM CLIPPING */}
      {mounted && showShareModal && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-zinc-950/50 backdrop-blur-xs transition-opacity overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowShareModal(false);
          }}
        >
          <div 
            className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white shadow-2xl overflow-hidden flex flex-col my-auto max-h-[85vh] animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white">
                  <Share2 className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-medium text-zinc-900">Export & Share Workshop Guide</h3>
                  <p className="text-[11px] text-zinc-400">Live synchronized with your session parameters & queries</p>
                </div>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-zinc-400 hover:text-zinc-700 p-1.5 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body - Scrollable */}
            <div className="p-5 overflow-y-auto scrollbar-thin space-y-3.5">
              {/* Live State Snapshot in Modal */}
              <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 font-medium">Session Snapshot</span>
                  <span className="text-emerald-600 font-medium flex items-center gap-1.5 text-[11px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Updated {lastSyncedTime}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-zinc-600 pt-0.5">
                  <div>Table: <span className="font-mono text-zinc-800 font-medium">{cleanTable.split(".").pop()}</span></div>
                  <div>Model: <span className="font-mono text-zinc-800 font-medium">{modelType}</span></div>
                  <div>Training: <span className="text-zinc-800 font-medium">{isTrained ? `Trained (${trainingLogs.length} logs)` : "Pending"}</span></div>
                  <div>Evaluation: <span className="text-zinc-800 font-medium">{isEvaluated ? "Evaluated" : "Pending"}</span></div>
                </div>
              </div>

              {copiedDocStatus && (
                <div className="rounded-xl bg-blue-50/90 border border-blue-200/80 p-3.5 text-xs text-blue-950 space-y-2 animate-fade-in">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
                    <div>
                      <div className="font-medium text-blue-900">
                        Instructions copied! In your Google Doc, press Cmd+V / Ctrl+V
                      </div>
                      <p className="text-[11px] text-blue-700 mt-0.5 leading-relaxed">
                        Google Docs opens blank by design. We have copied your complete workshop guide (overview, tables, step-by-step instructions, and BigQuery SQL) to your clipboard. Simply press <strong>Cmd + V</strong> (Mac) or <strong>Ctrl + V</strong> (Windows) in your new Google Doc tab to paste it.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-1 border-t border-blue-200/60 text-[11px]">
                    <button
                      onClick={handleDownloadDocFile}
                      className="font-medium text-blue-800 hover:text-blue-950 underline underline-offset-2 cursor-pointer flex items-center gap-1"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download pre-filled .doc file instead (no paste needed)</span>
                    </button>
                    <span className="text-blue-300">•</span>
                    <button
                      onClick={() => handleCopy(generateMarkdownGuide(), "modal_md")}
                      className="font-medium text-blue-800 hover:text-blue-950 underline underline-offset-2 cursor-pointer flex items-center gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Re-copy</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {/* Option 1: Open in Google Docs (docs.new) + Paste */}
                <button
                  onClick={handleOpenGoogleDoc}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white font-medium text-xs">
                      G
                    </div>
                    <div>
                      <div className="text-xs font-medium text-zinc-900 group-hover:text-blue-600 transition-colors flex items-center gap-1.5">
                        <span>Open in Google Docs (docs.new)</span>
                        <ExternalLink className="h-3 w-3 text-zinc-400" />
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Copies guide to clipboard & opens docs.new &rarr; press Cmd+V to paste
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-transform group-hover:translate-x-0.5" />
                </button>

                {/* Option 2: Download Pre-filled Document (.doc) */}
                <button
                  onClick={handleDownloadDocFile}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-white font-medium text-xs">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-zinc-900 group-hover:text-zinc-950 transition-colors flex items-center gap-1.5">
                        <span>Download Pre-filled Document (.doc)</span>
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded px-1.5 py-0.2 font-normal">
                          Pre-filled / No paste
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Ready to open in Google Docs or Microsoft Word with all text & tables inside
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-transform group-hover:translate-x-0.5" />
                </button>

                {/* Option 3: Download User-Friendly Markdown Guide */}
                <button
                  onClick={handleDownloadMarkdown}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-800 font-medium text-xs">
                      <BookOpen className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-zinc-900 group-hover:text-zinc-950 transition-colors">
                        Download User-Friendly Guide (.md)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Clean markdown formatted for GitHub, Notion, VS Code, or Docs
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-transform group-hover:translate-x-0.5" />
                </button>

                {/* Option 4: Copy Markdown to Clipboard */}
                <button
                  onClick={() => handleCopy(generateMarkdownGuide(), "modal_md")}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-800">
                      {copiedSection === "modal_md" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-zinc-900 group-hover:text-zinc-950 transition-colors">
                        {copiedSection === "modal_md" ? "Markdown Copied to Clipboard!" : "Copy Markdown Guide to Clipboard"}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Copy raw markdown with live metrics, schema & queries
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-transform group-hover:translate-x-0.5" />
                </button>

                {/* Option 5: Download Complete SQL Script */}
                <button
                  onClick={handleDownloadSql}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-800">
                      <FileCode className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-zinc-900 group-hover:text-zinc-950 transition-colors">
                        Download Complete SQL Pipeline (.sql)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Commented SQL file configured for {cleanModel}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-zinc-100 bg-zinc-50/80 shrink-0">
              <span className="text-[11px] text-zinc-400">
                Format: Markdown (.md) & BigQuery SQL
              </span>
              <button
                onClick={() => setShowShareModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-200/80 hover:bg-zinc-200 text-zinc-700 text-xs font-medium cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
