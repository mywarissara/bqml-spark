"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useBq } from "@/context/BqContext";
import { 
  Play, 
  Upload, 
  Download, 
  Loader2, 
  AlertCircle, 
  CheckCircle, 
  HelpCircle,
  FileSpreadsheet,
  Settings2,
  Table,
  Sparkles,
  Info,
  RotateCcw
} from "lucide-react";

export const ModelTestingPanel: React.FC = () => {
  const {
    projectId,
    datasetName,
    clientEmail,
    privateKey,
    isConnected,
    activeTableId,
    modelName,
    modelType,
    targetLabel: contextTargetLabel,
    selectedFeatures,
    setSelectedFeatures,
    previewData,
    sqlPreview,
    activeHackathon,
    setIsBuddyOpen,
    setBuddyPreQuery,
    customInputs,
    setCustomInputs,
    singleResult,
    setSingleResult,
    singleSqlUsed,
    setSingleSqlUsed,
    trainedFeatures,
    setTrainedFeatures,
  } = useBq();

  const [activeTab, setActiveTab] = useState<"single" | "batch">("single");
  const [isSingleTesting, setIsSingleTesting] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  // Batch states
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchFileName, setBatchFileName] = useState("");
  const [isBatchTesting, setIsBatchTesting] = useState(false);
  const [batchResults, setBatchResults] = useState<{ columns: any[]; rows: any[] } | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  // Derive effective features strictly aligning with the columns the user trained
  const effectiveFeatures = useMemo(() => {
    // 1. If trainedFeatures is recorded, verify it actually matches the current active table
    if (trainedFeatures && trainedFeatures.length > 0) {
      const validTrained = trainedFeatures.filter((n) => n !== contextTargetLabel);
      if (!previewData?.columns || validTrained.some((f) => previewData.columns.some((c) => c.name === f))) {
        return validTrained;
      }
    }

    // 2. Parse training query if available to extract the exact trained columns
    if (sqlPreview) {
      const selectMatch = sqlPreview.match(/SELECT\s+([\s\S]+?)\s+FROM/i);
      if (selectMatch && selectMatch[1]) {
        const selectBody = selectMatch[1].trim();
        if (selectBody === "*") {
          if (previewData?.columns) {
            return previewData.columns
              .map((c) => c.name)
              .filter((n) => n !== contextTargetLabel);
          }
        } else {
          const parsedCols = selectBody
            .split(",")
            .map((c) => c.trim().replace(/^`|`$/g, ""))
            .filter((n) => n && n !== contextTargetLabel);
          if (parsedCols.length > 0) {
            return parsedCols;
          }
        }
      }
    }

    // 3. If selectedFeatures is specified in context
    if (selectedFeatures && selectedFeatures.length > 0) {
      return selectedFeatures.filter((n) => n !== contextTargetLabel);
    }

    // 4. Default to all preview columns except target
    if (previewData?.columns && previewData.columns.length > 0) {
      return previewData.columns
        .map((c) => c.name)
        .filter((n) => n !== contextTargetLabel);
    }

    return [];
  }, [trainedFeatures, sqlPreview, selectedFeatures, previewData, contextTargetLabel]);

  // Synchronize context selectedFeatures if it was initially unpopulated
  useEffect(() => {
    if ((!selectedFeatures || selectedFeatures.length === 0) && effectiveFeatures.length > 0) {
      setSelectedFeatures(effectiveFeatures);
    }
  }, [selectedFeatures, effectiveFeatures, setSelectedFeatures]);

  // Helper to load sample values from a specific row of previewData
  const loadRowValues = (rowIndex: number) => {
    if (!previewData?.rows || !previewData.rows[rowIndex]) return;
    const row = previewData.rows[rowIndex];
    const newInputs: Record<string, string> = {};
    effectiveFeatures.forEach((feat) => {
      if (row[feat] !== undefined && row[feat] !== null) {
        newInputs[feat] = String(row[feat]);
      } else {
        const col = previewData?.columns.find((c) => c.name === feat);
        newInputs[feat] = col?.type === "INT64" || col?.type === "FLOAT64" ? "0" : "";
      }
    });
    setCustomInputs(newInputs);
    setSingleResult(null);
  };

  // Fingerprint of current dataset, table, model, and effective features to detect updates
  const datasetFingerprint = useMemo(() => {
    const rowSample = previewData?.rows?.[0] ? JSON.stringify(previewData.rows[0]) : "";
    return `${activeTableId || "table"}::${modelName || "model"}::${effectiveFeatures.join(",")}::${rowSample}`;
  }, [activeTableId, modelName, effectiveFeatures, previewData]);

  const lastFingerprintRef = useRef<string>("");

  // Initialize and synchronize input defaults from previewData row 0 whenever dataset, model, or features change
  useEffect(() => {
    if (effectiveFeatures.length > 0) {
      const isNewDatasetOrModel = lastFingerprintRef.current !== datasetFingerprint;
      const currentKeys = Object.keys(customInputs);
      const isMissingFeatures = !effectiveFeatures.every(
        (f) => currentKeys.includes(f) && customInputs[f] !== undefined && customInputs[f] !== ""
      );

      // Refresh inputs when dataset/model changes or if required features are not present in inputs
      if (isNewDatasetOrModel || currentKeys.length === 0 || isMissingFeatures) {
        lastFingerprintRef.current = datasetFingerprint;
        const firstRow = previewData?.rows?.[0];
        const newInputs: Record<string, string> = {};

        effectiveFeatures.forEach((feat) => {
          if (firstRow && firstRow[feat] !== undefined && firstRow[feat] !== null) {
            newInputs[feat] = String(firstRow[feat]);
          } else if (customInputs[feat] !== undefined && customInputs[feat] !== "" && !isNewDatasetOrModel) {
            newInputs[feat] = customInputs[feat];
          } else {
            const col = previewData?.columns?.find((c) => c.name === feat);
            newInputs[feat] = col?.type === "INT64" || col?.type === "FLOAT64" ? "0" : "sample";
          }
        });

        setCustomInputs(newInputs);

        if (isNewDatasetOrModel) {
          setSingleResult(null);
          setSingleSqlUsed("");
        }
      }
    }
  }, [effectiveFeatures, previewData, datasetFingerprint]);

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const handleInputChange = (featureName: string, val: string) => {
    setCustomInputs({
      ...customInputs,
      [featureName]: val
    });
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSingleTesting(true);
    setSingleError(null);
    setSingleResult(null);

    try {
      // Ensure all columns from current table's first row are supplied if omitted
      const payloadInputs = { ...customInputs };
      if (previewData?.rows?.[0]) {
        const row0 = previewData.rows[0];
        Object.keys(row0).forEach((col) => {
          if (col !== contextTargetLabel && (payloadInputs[col] === undefined || payloadInputs[col] === "")) {
            payloadInputs[col] = String(row0[col] ?? "");
          }
        });
      }

      const response = await fetch("/api/bq/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          modelName,
          modelType,
          inputs: payloadInputs,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to compile test prediction.");
      }

      if (data.requiredFeatures && data.requiredFeatures.length > 0) {
        setTrainedFeatures(data.requiredFeatures);
        setCustomInputs((prev) => {
          const updated = { ...prev };
          data.requiredFeatures.forEach((rf: string) => {
            if (updated[rf] === undefined && payloadInputs[rf] !== undefined) {
              updated[rf] = String(payloadInputs[rf]);
            }
          });
          return updated;
        });
      }

      setSingleResult(data.predictionRow);
      setSingleSqlUsed(data.sqlUsed);
    } catch (err: any) {
      setSingleError(err.message || "An unexpected error occurred during prediction.");
    } finally {
      setIsSingleTesting(false);
    }
  };

  // CSV Batch Inference File Picker
  const handleBatchFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBatchFile(file);
      setBatchFileName(file.name);
      setBatchResults(null);
      setBatchError(null);
    }
  };

  const handleBatchSubmit = async () => {
    if (!batchFile) return;
    setIsBatchTesting(true);
    setBatchError(null);
    setBatchResults(null);

    const isOffline = !projectId || !clientEmail || !privateKey;

    try {
      if (isOffline) {
        // Simulated Batch prediction delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Parse simulated rows from input features schema
        const cols = effectiveFeatures.map(f => {
          const colInfo = previewData?.columns.find(c => c.name === f);
          return { name: f, type: colInfo?.type || "STRING" };
        });
        
        // Append predictions
        const isClustering = modelType === "KMEANS";
        const isArima = modelType === "ARIMA_PLUS";
        const isReg = modelType === "LINEAR_REG" || modelType === "BOOSTED_TREE_REGRESSOR";
        
        const predictionColName = isClustering 
          ? "CENTROID_ID" 
          : isArima 
          ? "forecast_value" 
          : `predicted_${targetLabel()}`;

        const finalCols = [
          ...cols,
          { name: predictionColName, type: isReg ? "FLOAT64" : isClustering ? "INT64" : "INT64" }
        ];

        const mockRows = [];
        for (let i = 0; i < 5; i++) {
          const row: Record<string, any> = {};
          effectiveFeatures.forEach(f => {
            const colInfo = previewData?.columns.find(c => c.name === f);
            row[f] = colInfo?.type === "INT64" || colInfo?.type === "FLOAT64" ? Math.floor(Math.random() * 80) : "test";
          });
          row[predictionColName] = isReg 
            ? Math.round((Math.random() * 200 + 10) * 100) / 100 
            : isClustering 
            ? Math.floor(Math.random() * 4) + 1 
            : Math.random() > 0.5 ? 1 : 0;
          mockRows.push(row);
        }

        setBatchResults({ columns: finalCols, rows: mockRows });
      } else {
        // Upload the batch file first
        const formData = new FormData();
        formData.append("projectId", projectId);
        formData.append("datasetName", datasetName);
        formData.append("clientEmail", clientEmail);
        formData.append("privateKey", privateKey);
        formData.append("file", batchFile);

        const uploadRes = await fetch("/api/bq/upload-csv", {
          method: "POST",
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(uploadData.error || "Failed to upload test CSV to BigQuery.");
        }

        const testTable = uploadData.tableName;
        const cleanDatasetName = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;
        const modelFQN = `${projectId}.${cleanDatasetName}.${modelName}`;

        // Call predicting query
        const predictSql = `SELECT * FROM ML.PREDICT(MODEL \`${modelFQN}\`,\n  (SELECT * FROM \`${testTable}\`)\n);`;

        const bqRes = await fetch("/api/bq/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            datasetName: cleanDatasetName,
            clientEmail,
            privateKey,
            modelName: "batch_prediction_job",
            sql: predictSql,
          }),
        });

        const bqData = await bqRes.json();
        if (!bqRes.ok || !bqData.success) {
          throw new Error(bqData.error || "Failed to execute batch prediction SQL inside BigQuery.");
        }

        // Fetch prediction outcomes preview
        const previewRes = await fetch("/api/bq/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            datasetName: cleanDatasetName,
            clientEmail,
            privateKey,
            tableId: testTable, // The predict results usually output to a table or we can view rows directly
          }),
        });

        const previewDataJson = await previewRes.json();
        if (!previewRes.ok) {
          throw new Error(previewDataJson.error || "Failed to load predictions preview.");
        }

        setBatchResults({
          columns: previewDataJson.columns,
          rows: previewDataJson.rows.slice(0, 10),
        });
      }
    } catch (err: any) {
      setBatchError(err.message || "Failed to run batch test.");
    } finally {
      setIsBatchTesting(false);
    }
  };

  const targetLabel = () => {
    return contextTargetLabel || previewData?.columns[previewData.columns.length - 1]?.name || "label";
  };

  // Compile full SQL Pipeline script for download
  const handleDownloadScript = () => {
    const isArima = modelType === "ARIMA_PLUS";
    const cleanDatasetName = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;
    const modelFQN = `\`${projectId || "project"}.${cleanDatasetName || "dataset"}.${modelName}\``;
    
    let sampleValuesSql = effectiveFeatures.map(f => {
      const col = previewData?.columns.find(c => c.name === f);
      if (col?.type === "INT64" || col?.type === "FLOAT64") return `0 AS ${f}`;
      return `'test_value' AS ${f}`;
    }).join(",\n  ");

    const fullScript = `-- ==========================================
-- BQML MACHINE LEARNING PIPELINE SQL SCRIPT
-- Model Name: ${modelName}
-- Model Algorithm Type: ${modelType}
-- Generated: ${new Date().toLocaleDateString()}
-- ==========================================

-- 1. Create Model (DDL)
${sqlPreview}

-- 2. Evaluate Model Performance
SELECT * FROM ML.EVALUATE(MODEL ${modelFQN});

-- 3. Example Single Prediction / Inference
${isArima ? `-- ARIMA Time Series Forecast predictions:
SELECT * FROM ML.FORECAST(MODEL ${modelFQN},
  STRUCT(30 AS horizon)
);` : `SELECT * FROM ML.PREDICT(MODEL ${modelFQN},
  (SELECT
    ${sampleValuesSql}
  )
);`}

${!isArima ? `-- 4. Batch Prediction against Evaluation set
SELECT * FROM ML.PREDICT(MODEL ${modelFQN},
  (SELECT * FROM \`${activeHackathon?.evaluationTable || `${projectId || "project"}.${cleanDatasetName || "dataset"}.evaluation_table`}\`)
);` : ""}
`;

    const blob = new Blob([fullScript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${modelName}_complete_pipeline.sql`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Parse custom predictions row to render nicely
  const getPredictionOutput = (row: any) => {
    const predKey = Object.keys(row).find(k => k.startsWith("predicted_") && !k.endsWith("_probs"));
    if (predKey) {
      const val = row[predKey];
      const probsKey = `${predKey}_probs`;
      const probs = row[probsKey];
      return { key: predKey, val, probs };
    }
    if (row.forecast_value !== undefined) {
      return { 
        key: "forecast_value", 
        val: row.forecast_value, 
        bounds: [row.prediction_interval_lower_bound, row.prediction_interval_upper_bound] 
      };
    }
    if (row.CENTROID_ID !== undefined) {
      return { 
        key: "CENTROID_ID", 
        val: row.CENTROID_ID, 
        distance: row.NEAREST_CENTROIDS_DISTANCE?.[0]?.DISTANCE 
      };
    }
    const lastKey = Object.keys(row)[Object.keys(row).length - 1];
    return { key: lastKey, val: row[lastKey] };
  };

  const getOutcomeExplanation = (predKey: string, val: any, row: any) => {
    const isNum = !isNaN(Number(val));
    const numVal = Number(val);
    const target = predKey.replace(/^predicted_/, "");

    // 1. Time Series Forecasting
    if (predKey === "forecast_value") {
      const lower = row.prediction_interval_lower_bound !== undefined ? Math.round(row.prediction_interval_lower_bound).toLocaleString() : null;
      const upper = row.prediction_interval_upper_bound !== undefined ? Math.round(row.prediction_interval_upper_bound).toLocaleString() : null;
      const rangeText = lower && upper ? ` (Expected range: ${lower} to ${upper} units)` : "";
      return {
        formattedVal: `${Math.round(numVal).toLocaleString()} units`,
        explanation: `Forecasted demand volume for the target horizon timeline${rangeText}.`
      };
    }

    // 2. K-Means Clustering
    if (predKey === "CENTROID_ID") {
      const distance = row.NEAREST_CENTROIDS_DISTANCE?.[0]?.DISTANCE;
      const distText = distance !== undefined ? ` with a proximity distance score of ${distance}` : "";
      return {
        formattedVal: `Segment Group #${val}`,
        explanation: `Assigned customer profile cluster cohort matching similar purchasing habits${distText}.`
      };
    }

    // 3. Binary Classification Targets run via Linear Regression (outputs score 0 to 1)
    const isBinaryLike = target === "churned" || target === "is_fraud" || target === "is_high_risk";
    const isLinearReg = modelType === "LINEAR_REG" || modelType === "BOOSTED_TREE_REGRESSOR";
    
    if (isLinearReg && isBinaryLike && isNum) {
      const probPct = Math.round(numVal * 1000) / 10;
      const cappedPct = Math.min(100, Math.max(0, probPct));
      let riskLevel = "Low Risk";
      if (cappedPct > 70) riskLevel = "High Risk";
      else if (cappedPct > 35) riskLevel = "Medium Risk";
      
      return {
        formattedVal: `${cappedPct}% Probability`,
        explanation: `Estimated probability risk score for '${target}' [${riskLevel}].`
      };
    }

    // 4. Standard Classification (Logistic Regression / XGBoost Classifier)
    const isClassification = modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER";
    if (isClassification) {
      const activeProbKey = `${predKey}_probs`;
      const activeProbs = row[activeProbKey];
      const highestProb = activeProbs && Array.isArray(activeProbs) 
        ? Math.round(Math.max(...activeProbs.map((p: any) => p.prob)) * 100) 
        : null;
      const confidenceText = highestProb ? ` with ${highestProb}% model confidence` : "";

      if (target === "churned") {
        const text = String(val) === "1" ? "Churned (High Risk)" : "Loyal (Active)";
        const exp = String(val) === "1" 
          ? `User is predicted to churn due to low engagement/high tickets${confidenceText}.`
          : `User is predicted to stay active and loyal${confidenceText}.`;
        return { formattedVal: text, explanation: exp };
      }
      if (target === "is_fraud") {
        const text = String(val) === "1" ? "Fraudulent (High Risk)" : "Legitimate (Secure)";
        const exp = String(val) === "1"
          ? `Transaction flag raises fraud alarms based on risk scores${confidenceText}.`
          : `Transaction verified safe and secure${confidenceText}.`;
        return { formattedVal: text, explanation: exp };
      }
      if (target === "is_high_risk") {
        const text = String(val) === "1" ? "High Default Risk" : "Low Default Risk (Safe)";
        const exp = String(val) === "1"
          ? `Applicant has elevated risk of defaulting on loan payouts${confidenceText}.`
          : `Applicant meets standard credit scoring parameters${confidenceText}.`;
        return { formattedVal: text, explanation: exp };
      }

      return {
        formattedVal: `Class Label: ${val}`,
        explanation: `Predicted category class tag for target label '${target}'${confidenceText}.`
      };
    }

    // 5. Standard Numeric Regression (Continuous metrics)
    if (isLinearReg && isNum) {
      const targetLower = target.toLowerCase();
      const isMoney = targetLower.includes("price") || targetLower.includes("spend") || targetLower.includes("ltv") || targetLower.includes("amount") || targetLower.includes("cost");
      
      if (isMoney) {
        return {
          formattedVal: `$${numVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          explanation: `Estimated financial value projection for the model target '${target}'.`
        };
      }
      
      if (targetLower.includes("units") || targetLower.includes("demand") || targetLower.includes("volume") || targetLower.includes("orders")) {
        return {
          formattedVal: `${Math.round(numVal).toLocaleString()} units`,
          explanation: `Projected unit count/demand frequency for target '${target}'.`
        };
      }

      return {
        formattedVal: numVal.toLocaleString(),
        explanation: `Continuous regression value projection matching model inputs for '${target}'.`
      };
    }

    // Fallback
    return {
      formattedVal: String(val),
      explanation: `Prediction outcome result returned for field '${predKey}'.`
    };
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200 space-y-6">
      
      {/* Header */}
      <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-zinc-100 p-2 text-zinc-700">
            <Settings2 className="h-4 w-4 animate-spin-slow" />
          </div>
          <div>
            <h2 className="text-xs font-medium tracking-tight text-zinc-900">Model Testing & Inference</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Verify your trained model's predictions by passing input parameter values or batch uploading files.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Download SQL script button */}
          <button
            onClick={handleDownloadScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 hover:text-zinc-900 px-3 py-1.5 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-zinc-500" />
            Download SQL
          </button>
          
          <button 
            onClick={() => triggerBuddyHelp("How do BQML ML.PREDICT queries function, and how can I construct custom inputs?")}
            className="text-slate-400 hover:text-slate-750 p-1 cursor-pointer transition-colors"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 rounded-xl bg-zinc-100 p-1 border border-zinc-200 max-w-xs">
        <button
          onClick={() => setActiveTab("single")}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === "single"
              ? "bg-zinc-900 text-white shadow-2xs"
              : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          Custom inputs
        </button>
        <button
          onClick={() => setActiveTab("batch")}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === "batch"
              ? "bg-zinc-900 text-white shadow-2xs"
              : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          Batch CSV
        </button>
      </div>

      {/* Content Panels */}
      {activeTab === "single" ? (
        <div className="grid gap-6 md:grid-cols-12 items-start">
          
          {/* Inputs Form */}
          <form onSubmit={handleSingleSubmit} className="md:col-span-7 bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-zinc-200/80 pb-3">
              <div>
                <h3 className="text-xs font-medium text-zinc-900">Input Feature Values</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">Test individual record prediction with ML.PREDICT</p>
              </div>
              
              {previewData?.rows && previewData.rows.length > 0 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-zinc-400">Fill:</span>
                  <button
                    type="button"
                    onClick={() => loadRowValues(0)}
                    className="text-[11px] px-2 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 transition-colors cursor-pointer shadow-2xs font-medium"
                    title="Load sample values from Row 1 of your dataset"
                  >
                    Row 1
                  </button>
                  {previewData.rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => loadRowValues(1)}
                      className="text-[11px] px-2 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 transition-colors cursor-pointer shadow-2xs font-medium"
                      title="Load sample values from Row 2 of your dataset"
                    >
                      Row 2
                    </button>
                  )}
                </div>
              )}
            </div>
            
            {effectiveFeatures.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {effectiveFeatures.map(feat => {
                  const colInfo = previewData?.columns?.find(c => c.name === feat);
                  const isNum = colInfo?.type === "INT64" || colInfo?.type === "FLOAT64";
                  return (
                    <div key={feat} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-zinc-700 truncate" title={feat}>
                          {feat}
                        </label>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          {colInfo?.type || "STRING"}
                        </span>
                      </div>
                      <input
                        type={isNum ? "number" : "text"}
                        step={colInfo?.type === "FLOAT64" ? "0.01" : "1"}
                        value={customInputs[feat] !== undefined ? customInputs[feat] : ""}
                        onChange={(e) => handleInputChange(feat, e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-400 transition-colors"
                        placeholder={isNum ? "0" : "Enter text"}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-400">
                <span>No input features detected. Please verify your dataset preview in Step 1.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSingleTesting || effectiveFeatures.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 text-xs font-medium cursor-pointer transition-colors shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSingleTesting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Running ML.PREDICT...</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Run Custom Test Prediction</span>
                </>
              )}
            </button>
          </form>

          {/* Single Result Viewer */}
          <div className="md:col-span-5 space-y-4 min-h-[220px]">
            <h3 className="text-xs font-medium text-zinc-900">Prediction Output</h3>
            
            {singleError && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-4 text-rose-600 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{singleError}</span>
              </div>
            )}

            {!singleResult && !singleError && (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 text-xs flex flex-col justify-center items-center h-48 bg-slate-50/20">
                <Settings2 className="h-8 w-8 text-slate-300 mb-2 animate-pulse" />
                <span>Configure features on the left and run test.</span>
              </div>
            )}

            {singleResult && (
              <div className="space-y-4 animate-fade-in">
                {(() => {
                  const out = getPredictionOutput(singleResult);
                  const isClassification = modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER";
                  const expl = getOutcomeExplanation(out.key, out.val, singleResult);

                  return (
                    <div className="rounded-xl border border-blue-150 bg-blue-50/20 p-5 space-y-3.5 shadow-2xs">
                      <div>
                        <span className="text-xs text-zinc-400 block">Predicted field</span>
                        <span className="text-xs font-medium text-zinc-900 mt-0.5 block">{out.key}</span>
                      </div>

                      <div className="border-t border-zinc-200 pt-3">
                        <span className="text-xs text-zinc-400 block">Predicted outcome</span>
                        <div className="text-sm font-medium text-zinc-900 mt-1">
                          {expl.formattedVal}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1.5 leading-normal font-sans italic">
                          {expl.explanation}
                        </p>
                      </div>

                      {/* Render probabilities if classification */}
                      {isClassification && out.probs && Array.isArray(out.probs) && (
                        <div className="border-t border-slate-200 pt-3 space-y-2">
                          <span className="text-3xs font-bold text-slate-450 uppercase block">Prediction Class Probabilities</span>
                          <div className="space-y-1.5">
                            {out.probs.map((p: any, idx: number) => (
                              <div key={idx} className="space-y-0.5">
                                <div className="flex justify-between text-3xs font-semibold text-slate-600">
                                  <span>Class: {p.label}</span>
                                  <span>{(p.prob * 100).toFixed(0)}%</span>
                                </div>
                                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                  <div 
                                    className="bg-blue-600 h-full rounded-full transition-all duration-300"
                                    style={{ width: `${p.prob * 100}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* SQL Code Block Accordion */}
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400">SQL Prediction Query:</span>
                  <pre className="text-2xs font-mono p-3 bg-slate-900 border border-slate-950 text-slate-200 rounded-lg overflow-x-auto select-all max-h-24 scrollbar-thin">
                    <code>{singleSqlUsed}</code>
                  </pre>
                </div>
              </div>
            )}

          </div>
        </div>
      ) : (
        /* Batch CSV Test Panel */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* File selection box */}
            <div className="flex-1 flex items-center justify-between border border-dashed border-slate-200 bg-slate-50 p-4 rounded-xl">
              <label className="flex items-center gap-3 cursor-pointer">
                <div className="rounded-full bg-blue-105 bg-blue-50 p-2.5 text-blue-600">
                  <Upload className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">
                    {batchFileName ? batchFileName : "Upload Test CSV File"}
                  </span>
                  <span className="text-4xs text-slate-500 block mt-0.5">
                    CSV schema must align with selected feature columns
                  </span>
                </div>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleBatchFileChange}
                  disabled={isBatchTesting}
                  className="hidden"
                />
              </label>

              {batchFile && (
                <button
                  onClick={() => {
                    setBatchFile(null);
                    setBatchFileName("");
                    setBatchResults(null);
                  }}
                  className="text-4xs font-bold text-rose-500 hover:underline cursor-pointer"
                >
                  Clear File
                </button>
              )}
            </div>

            <button
              onClick={handleBatchSubmit}
              disabled={isBatchTesting || !batchFile}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-5 py-3 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 transition-colors shadow-2xs"
            >
              {isBatchTesting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin inline mr-1" />
                  Testing...
                </>
              ) : (
                "Run Batch Inference"
              )}
            </button>
          </div>

          {batchError && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-4 text-rose-600 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-550" />
              <span>{batchError}</span>
            </div>
          )}

          {/* Table display */}
          {batchResults && (
            <div className="space-y-2 animate-fade-in">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                <Table className="h-4 w-4 text-blue-600" />
                Batch Prediction Outcomes Preview (Top 5 rows)
              </span>

              <div className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white shadow-2xs">
                <table className="w-full border-collapse text-left text-2xs text-slate-700">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-800 font-bold">
                    <tr>
                      {batchResults.columns.map(col => (
                        <th key={col.name} className="px-4 py-2 font-semibold text-slate-700">
                          {col.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchResults.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        {batchResults.columns.map(col => {
                          const val = row[col.name];
                          const isPred = col.name.startsWith("predicted_") || col.name === "CENTROID_ID" || col.name === "forecast_value";
                          return (
                            <td 
                              key={col.name} 
                              className={`px-4 py-2 truncate max-w-[160px] font-medium text-slate-600 ${
                                isPred ? "font-bold text-blue-600" : ""
                              }`}
                            >
                              {val === null || val === undefined ? (
                                <span className="text-slate-400 italic">null</span>
                              ) : typeof val === "object" ? (
                                JSON.stringify(val)
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
