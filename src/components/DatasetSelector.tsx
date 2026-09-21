"use client";

import React, { useState, useEffect, useRef } from "react";
import { useBq } from "@/context/BqContext";
import { 
  Database, 
  Plus, 
  Upload, 
  Loader2, 
  RefreshCw, 
  AlertCircle, 
  Lock, 
  Sparkles, 
  Info, 
  Trash2, 
  Check, 
  Settings,
  ChevronDown,
  ChevronUp,
  Landmark,
  ShoppingBag,
  Film,
  Activity,
  Factory,
  CheckCircle2,
  Tag
} from "lucide-react";
import {
  INDUSTRIES,
  SAMPLE_DATASETS,
  getSampleDatasetById,
  getSampleDatasetByTable,
  SampleDatasetDefinition,
} from "@/lib/sampleDatasets";

export const DatasetSelector: React.FC = () => {
  const {
    projectId,
    datasetName,
    clientEmail,
    privateKey,
    isConnected,
    sampleType,
    setSampleType,
    customTableId,
    setCustomTableId,
    previewData,
    setPreviewData,
    setCsvFileName,
    activeTableId,
    setActiveTableId,
    targetLabel,
    setTargetLabel,
    selectedFeatures,
    setSelectedFeatures,
    setModelType,
    accessId,
    activeHackathon,
    geminiApiKey,
    setIsBuddyOpen,
    setBuddyPreQuery,
    setCustomInputs,
    setSingleResult,
    setSingleSqlUsed,
    setTrainedFeatures,
  } = useBq();

  const [selectedIndustry, setSelectedIndustry] = useState<string>("financial");

  const [localActiveTab, setLocalActiveTab] = useState<"sample" | "csv" | "custom" | "prompt">("sample");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Natural Language Prompt state
  const [naturalLanguagePrompt, setNaturalLanguagePrompt] = useState("");
  const [showSchemaEditor, setShowSchemaEditor] = useState(false);

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const renderIndustryIcon = (iconName: string, className = "h-4 w-4") => {
    switch (iconName) {
      case "Landmark":
        return <Landmark className={className} />;
      case "ShoppingBag":
        return <ShoppingBag className={className} />;
      case "Film":
        return <Film className={className} />;
      case "Activity":
        return <Activity className={className} />;
      case "Factory":
        return <Factory className={className} />;
      default:
        return <Database className={className} />;
    }
  };

  // Synchronize industry tab with active sampleType
  useEffect(() => {
    const active = getSampleDatasetById(sampleType);
    if (active && active.industryId !== selectedIndustry) {
      setSelectedIndustry(active.industryId);
    }
  }, [sampleType, selectedIndustry]);

  // Auto-fill target/features defaults when preview data changes, tracking the active table or dataset
  const lastActiveTableRef = useRef<string>("");

  useEffect(() => {
    if (previewData && previewData.columns.length > 0) {
      const currentTableKey = `${activeTableId || sampleType}`;
      const isTableChanged = lastActiveTableRef.current !== currentTableKey;

      if (isTableChanged || !targetLabel || selectedFeatures.length === 0) {
        lastActiveTableRef.current = currentTableKey;

        const colNames = previewData.columns.map((c) => c.name);
        if (accessId) return;

        // Reset any stale trained features from previous dataset/model
        setTrainedFeatures([]);

        const def = getSampleDatasetByTable(activeTableId) || getSampleDatasetById(sampleType);
        const resolvedTarget = def?.targetLabel || colNames[colNames.length - 1] || "";

        if (def) {
          setTargetLabel(def.targetLabel);
          setSelectedFeatures(colNames.filter((c) => c !== def.targetLabel && c !== def.idColumn));
          setModelType(def.modelType);
        } else {
          setTargetLabel(resolvedTarget);
          setSelectedFeatures(colNames.slice(0, -1));
        }

        // Also update testing input values from the new dataset's first row
        if (previewData.rows && previewData.rows[0]) {
          const row0 = previewData.rows[0];
          const newInputs: Record<string, string> = {};
          colNames.forEach((col) => {
            if (col !== resolvedTarget) {
              if (row0[col] !== undefined && row0[col] !== null) {
                newInputs[col] = String(row0[col]);
              }
            }
          });
          setCustomInputs(newInputs);
          setSingleResult(null);
          setSingleSqlUsed("");
        }
      }
    }
  }, [previewData, activeTableId, sampleType, accessId, setTargetLabel, setSelectedFeatures, setModelType, setCustomInputs, setSingleResult, setSingleSqlUsed, setTrainedFeatures]);

  // Generate Sample Data
  const handleGenerateSample = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/bq/generate-sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          type: sampleType,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to generate sample data.");
      }

      const tableId = data.tableName;
      setActiveTableId(tableId);

      const def = getSampleDatasetById(sampleType);
      if (def) {
        setTargetLabel(def.targetLabel);
        setModelType(def.modelType);
      }

      await fetchPreview(tableId);
    } catch (err: any) {
      setError(err.message || "Failed to generate sample.");
    } finally {
      setIsLoading(false);
    }
  };

  // Custom Table Preview Loader
  const handleLoadCustomTable = async () => {
    if (!isConnected || !customTableId) return;
    setIsLoading(true);
    setError(null);
    try {
      let fullTable = customTableId.trim();
      if (!fullTable.includes(".")) {
        fullTable = `${projectId}.${datasetName}.${fullTable}`;
      }
      setActiveTableId(fullTable);
      await fetchPreview(fullTable);
    } catch (err: any) {
      setError(err.message || "Failed to load custom table preview.");
    } finally {
      setIsLoading(false);
    }
  };

  // CSV File Upload
  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isConnected) return;

    setCsvFileName(file.name);
    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("projectId", projectId);
    formData.append("datasetName", datasetName);
    formData.append("clientEmail", clientEmail);
    formData.append("privateKey", privateKey);
    formData.append("file", file);

    try {
      const response = await fetch("/api/bq/upload-csv", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to upload CSV.");
      }

      setActiveTableId(data.tableName);
      setPreviewData({
        columns: data.columns,
        rows: data.rows,
      });

      if (data.columns && data.columns.length > 0) {
        const colNames = data.columns.map((c: any) => c.name);
        const lastCol = colNames[colNames.length - 1] || "";
        setTargetLabel(lastCol);
        setSelectedFeatures(colNames.slice(0, -1));
      }
    } catch (err: any) {
      setError(err.message || "Failed to upload and load CSV.");
      setCsvFileName(null);
    } finally {
      setIsLoading(false);
      // Reset input value to allow re-uploading the same file
      if (e.target) {
        e.target.value = "";
      }
    }
  };

  // Natural Language Prompt Generation (Always Scratch)
  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naturalLanguagePrompt.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/bq/generate-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: naturalLanguagePrompt.trim(),
          geminiApiKey,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to process prompt with Gemini.");
      }

      const isSimulatedMode = !projectId || !clientEmail || !privateKey;

      if (!isSimulatedMode) {
        const cleanDatasetName = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;
        const tableName = `hackathon_custom_prompt`;
        const tableFQN = `${projectId}.${cleanDatasetName}.${tableName}`;

        // Map structurally to insert columns and rows via UNNEST
        const sqlMapString = data.rows.map((r: any) => {
          const structFields = data.columns.map((c: any) => {
            const val = r[c.name];
            if (c.type === "INT64") {
              return `${val !== undefined && val !== null ? parseInt(val) : 0} AS ${c.name}`;
            } else if (c.type === "FLOAT64") {
              return `${val !== undefined && val !== null ? parseFloat(val) : 0.0} AS ${c.name}`;
            } else if (c.type === "TIMESTAMP") {
              return `CAST('${val || new Date().toISOString()}' AS TIMESTAMP) AS ${c.name}`;
            } else {
              return `'${String(val || "").replace(/'/g, "\\'")}' AS ${c.name}`;
            }
          }).join(", ");
          return `STRUCT(${structFields})`;
        }).join(",\n  ");

        const deploySql = `CREATE OR REPLACE TABLE \`${tableFQN}\` AS
SELECT * FROM UNNEST([
  ${sqlMapString}
]);`;

        const bqRes = await fetch("/api/bq/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            datasetName: cleanDatasetName,
            clientEmail,
            privateKey,
            modelName: "deploy_temp_table",
            sql: deploySql,
          }),
        });

        const bqData = await bqRes.json();
        if (!bqRes.ok || !bqData.success) {
          throw new Error(bqData.error || "Failed to write custom data table to BigQuery.");
        }

        setActiveTableId(tableFQN);
      } else {
        setActiveTableId(`simulated-gcp-project.simulated_dataset.hackathon_custom_prompt`);
      }

      setPreviewData({
        columns: data.columns.slice(0, 10), // Limit columns to 10 max
        rows: data.rows.slice(0, 200), // Limit rows to 200 max
      });
    } finally {
      setIsLoading(false);
    }
  };

  const [refinementPrompt, setRefinementPrompt] = useState("");

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinementPrompt.trim() || !previewData) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/bq/generate-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: refinementPrompt.trim(),
          existingData: previewData,
          geminiApiKey,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to refine dataset.");
      }

      // If BQ connection exists, upload/overwrite in BigQuery
      if (projectId && datasetName && clientEmail && privateKey) {
        const cleanDatasetName = datasetName.trim();
        const tableFQN = `${projectId}.${cleanDatasetName}.hackathon_custom_prompt`;

        // Generate DDL for custom unnest struct data injection
        const sqlColumns = data.columns.map(
          (c: any) => `${c.name} ${c.type === "INT64" ? "INT64" : c.type === "FLOAT64" ? "FLOAT64" : c.type === "TIMESTAMP" ? "TIMESTAMP" : "STRING"}`
        ).join(", ");

        const sqlMapString = data.rows.map((row: any) => {
          const structFields = data.columns.map((c: any) => {
            const val = row[c.name];
            if (val === null || val === undefined) {
              return `NULL AS ${c.name}`;
            }
            if (c.type === "INT64" || c.type === "FLOAT64") {
              return `${val} AS ${c.name}`;
            }
            if (c.type === "TIMESTAMP") {
              return `CAST('${val}' AS TIMESTAMP) AS ${c.name}`;
            }
            return `'${String(val).replace(/'/g, "\\'")}' AS ${c.name}`;
          }).join(", ");
          return `STRUCT(${structFields})`;
        }).join(",\n  ");

        const deploySql = `CREATE OR REPLACE TABLE \`${tableFQN}\` AS
SELECT * FROM UNNEST([
  ${sqlMapString}
]);`;

        const bqRes = await fetch("/api/bq/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            datasetName: cleanDatasetName,
            clientEmail,
            privateKey,
            modelName: "deploy_temp_table",
            sql: deploySql,
          }),
        });

        const bqData = await bqRes.json();
        if (!bqRes.ok || !bqData.success) {
          throw new Error(bqData.error || "Failed to write refined table to BigQuery.");
        }

        setActiveTableId(tableFQN);
      } else {
        setActiveTableId(`simulated-gcp-project.simulated_dataset.hackathon_custom_prompt`);
      }

      setPreviewData({
        columns: data.columns.slice(0, 10),
        rows: data.rows.slice(0, 200),
      });

      // Reset target choices so Step 2 updates cleanly
      setTargetLabel("");
      setSelectedFeatures([]);

    } catch (err: any) {
      setError(err.message || "Failed to refine dataset.");
    } finally {
      setIsLoading(false);
    }
  };

  // Helper: Fetch Preview Rows
  const fetchPreview = async (tableId: string) => {
    const response = await fetch("/api/bq/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId,
        datasetName,
        clientEmail,
        privateKey,
        tableId,
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || "Failed to fetch table details.");
    }

    setPreviewData({
      columns: data.columns.slice(0, 10),
      rows: data.rows.slice(0, 200),
    });
  };

  const getColumnDefinition = (name: string) => {
    const definitions: Record<string, string> = {
      record_id: "Unique row/record sequence identifier key.",
      id: "Unique identifier primary key.",
      user_id: "Unique user identification tag.",
      applicant_id: "Unique applicant database ID.",
      patient_id: "Unique patient identifier key.",
      station_id: "Unique weather tracking station identifier.",
      house_id: "Unique house listing ID.",
      name_id: "Unique name key identifier.",
      product_id: "Unique product identifier.",
      transaction_id: "Unique credit transaction key.",
      
      timestamp: "Chronological date timeline stamp (TIMESTAMP) required to train ARIMA Time Series Forecasting models.",
      date: "Calendar date timeline (TIMESTAMP) required for Time Series Forecasting.",
      created_at: "Chronological date timestamp value.",
      
      label: "Binary class outcome flag (0 or 1) representing standard classification models target.",
      churned: "Binary target classification flag indicating if a customer churned (1) or stayed loyal (0).",
      is_fraud: "Binary risk indicator identifying fraudulent (1) vs secure (0) credit card transactions.",
      is_high_risk: "Binary classification indicator for default risk candidates.",
      is_luxury: "Binary class flag indicating premium property classifications.",
      is_out_of_stock: "Binary classification indicator showing inventory shortage warnings.",
      is_extreme_weather: "Binary class flag indicating severe temperature weather warning signals.",
      is_top_ten: "Binary ranking flag for popular name listings.",
      
      price: "Continuous financial metric target value representing property or catalog prices.",
      units_sold: "Continuous numeric projection target tracking sales demand volume units.",
      loan_amount: "Principal borrow amount target for financial loan risk regression.",
      value_target: "Continuous numeric target value mapping regression pipeline predictions.",
      target_value: "Continuous numeric target value mapping regression pipeline predictions.",
      annual_income: "Continuous yearly earning metric for credit scoring evaluation.",
      birth_count: "Numeric birth frequency sum metric representing target popularity trends.",
      temperature_f: "Continuous numeric metric recording weather warmth degrees in Fahrenheit.",
      recovery_days: "Continuous numerical target mapping patient recovery speed duration.",
      
      square_footage: "Input feature mapping total internal house size area in sq ft.",
      bedrooms: "Input numeric count representing available sleeping rooms.",
      credit_score: "Credit scoring index indicating borrowing reliability profile.",
      monthly_fee: "Monthly subscription price paid by members.",
      hours_listened: "Total stream hours listened to on the network.",
      favorite_genre: "Preferred music genre category.",
      gender: "Categorical indicator representing gender classifications (M/F).",
      name: "String metadata representing individual name labels.",
      humidity_pct: "Atmospheric humidity level percentage indicator.",
      wind_speed_mph: "Wind velocity measurement in miles per hour.",
      promo_active: "Binary input feature stating if promotional campaigns were active (1) or not (0).",
      feature_a: "Continuous numerical feature representing input metrics.",
      feature_b: "Integer frequency feature representing input counts."
    };

    if (definitions[name]) return definitions[name];
    
    const lower = name.toLowerCase();
    if (lower.startsWith("is_") || lower.startsWith("has_") || lower.startsWith("label")) {
      return "Binary classification target flag (0 or 1).";
    }
    if (lower.includes("price") || lower.includes("spend") || lower.includes("ltv") || lower.includes("amount") || lower.includes("cost") || lower.includes("fee")) {
      return "Continuous financial metric features target.";
    }
    if (lower.includes("time") || lower.includes("date") || lower.includes("year")) {
      return "Chronological calendar timestamps timeline.";
    }
    if (lower.includes("level") || lower.includes("score") || lower.includes("rate") || lower.includes("count") || lower.includes("value") || lower.includes("volume")) {
      return "Numeric continuous feature metric.";
    }
    
    return "Categorical string or numeric metadata feature column.";
  };

  const getDatasetRelationship = (cols: { name: string; type: string }[]) => {
    const colNames = cols.map(c => c.name);
    
    // Find key fields
    const idField = cols.find(c => c.name.endsWith("_id") || c.name === "id" || c.name === "record_id")?.name || "record_id";
    const timeField = cols.find(c => c.name === "timestamp" || c.name === "date" || c.name === "created_at")?.name;
    const binaryField = cols.find(c => c.name.startsWith("is_") || c.name.startsWith("has_") || c.name === "label")?.name;
    const numericTarget = cols.find(c => c.name !== idField && c.name !== timeField && c.name !== binaryField && c.type === "FLOAT64" && !c.name.endsWith("_level"))?.name || 
                          cols.find(c => c.type === "FLOAT64" && c.name !== idField && c.name !== timeField && c.name !== binaryField)?.name ||
                          cols.find(c => c.type === "INT64" && c.name !== idField && c.name !== timeField && c.name !== binaryField && c.name !== "label" && !c.name.startsWith("is_"))?.name;
    const inputFeatures = cols.filter(c => c.name !== idField && c.name !== timeField && c.name !== binaryField && c.name !== numericTarget).map(c => c.name);

    if (!numericTarget || !binaryField) {
      return "This dataset contains custom features mapped together to train BigQuery ML models. The columns act as predictor inputs for classification and regression targets.";
    }

    // Dynamic relational explanation
    return `🔗 Column Relationships & ML Connections:
1. Input Features vs Target: The feature columns (${inputFeatures.map(f => `\`${f}\``).join(", ")}) represent the independent predictor variables. They directly influence and drive the value of the numeric target \`${numericTarget}\`.
2. Regression Model Connection: In your training pipeline, \`${numericTarget}\` represents the continuous numerical outcome (e.g. index, price, or volume). Linear Regression algorithms learn how changes in features like ${inputFeatures.slice(0, 2).map(f => `\`${f}\``).join(" or ")} calculate this target.
3. Classification Model Connection: The binary flag \`${binaryField}\` is directly derived from \`${numericTarget}\` (representing when the target exceeds a threshold). Logistic Regression algorithms learn to classify this risk (1 = High, 0 = Normal) by mapping patterns in your input features.
4. Time Series Connection: ${timeField ? `The \`${timeField}\` column maps the historical sequence of these records. ARIMA models analyze how \`${numericTarget}\` rises and falls over time to forecast future values.` : "No chronological timestamp is present, meaning time-series forecasting is skipped for this format."}`;
  };

  // ✏️ Schema Editing Handlers
  const handleRenameColumn = (oldName: string, newName: string) => {
    if (!previewData) return;
    const cleanNewName = newName.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase();
    if (!cleanNewName) return;

    const updatedColumns = previewData.columns.map(c => 
      c.name === oldName ? { ...c, name: cleanNewName } : c
    );

    const updatedRows = previewData.rows.map(row => {
      const newRow = { ...row };
      if (oldName !== cleanNewName) {
        newRow[cleanNewName] = newRow[oldName];
        delete newRow[oldName];
      }
      return newRow;
    });

    setPreviewData({
      columns: updatedColumns,
      rows: updatedRows
    });
  };

  const handleChangeColumnType = (colName: string, newType: string) => {
    if (!previewData) return;
    
    const updatedColumns = previewData.columns.map(c => 
      c.name === colName ? { ...c, type: newType } : c
    );

    const updatedRows = previewData.rows.map(row => {
      const newRow = { ...row };
      const val = row[colName];
      if (newType === "INT64") {
        newRow[colName] = val !== undefined && val !== null ? parseInt(val) || 0 : 0;
      } else if (newType === "FLOAT64") {
        newRow[colName] = val !== undefined && val !== null ? parseFloat(val) || 0.0 : 0.0;
      } else if (newType === "TIMESTAMP") {
        newRow[colName] = val || new Date().toISOString();
      } else {
        newRow[colName] = String(val || "");
      }
      return newRow;
    });

    setPreviewData({
      columns: updatedColumns,
      rows: updatedRows
    });
  };

  const handleDeleteColumn = (colName: string) => {
    if (!previewData) return;
    
    const updatedColumns = previewData.columns.filter(c => c.name !== colName);
    const updatedRows = previewData.rows.map(row => {
      const newRow = { ...row };
      delete newRow[colName];
      return newRow;
    });

    setPreviewData({
      columns: updatedColumns,
      rows: updatedRows
    });
  };

  const handleAddColumn = () => {
    if (!previewData) return;
    
    if (previewData.columns.length >= 10) {
      alert("Maximum limit of 10 columns reached!");
      return;
    }

    const newColName = `new_column_${previewData.columns.length + 1}`;
    const updatedColumns = [...previewData.columns, { name: newColName, type: "STRING" }];
    const updatedRows = previewData.rows.map(row => ({
      ...row,
      [newColName]: "value"
    }));

    setPreviewData({
      columns: updatedColumns,
      rows: updatedRows
    });
  };

  // Sync edits to GCP BigQuery
  const handleSyncToBigQuery = async () => {
    if (!previewData || !isConnected) return;
    setIsLoading(true);
    setError(null);
    
    try {
      const isSimulatedMode = !projectId || !clientEmail || !privateKey;
      if (!isSimulatedMode) {
        const cleanDatasetName = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;
        const tableName = `hackathon_custom_prompt`;
        const tableFQN = `${projectId}.${cleanDatasetName}.${tableName}`;

        const sqlMapString = previewData.rows.map((r: any) => {
          const structFields = previewData.columns.map((c: any) => {
            const val = r[c.name];
            if (c.type === "INT64") {
              return `${val !== undefined && val !== null ? parseInt(val) : 0} AS ${c.name}`;
            } else if (c.type === "FLOAT64") {
              return `${val !== undefined && val !== null ? parseFloat(val) : 0.0} AS ${c.name}`;
            } else if (c.type === "TIMESTAMP") {
              return `CAST('${val || new Date().toISOString()}' AS TIMESTAMP) AS ${c.name}`;
            } else {
              return `'${String(val || "").replace(/'/g, "\\'")}' AS ${c.name}`;
            }
          }).join(", ");
          return `STRUCT(${structFields})`;
        }).join(",\n  ");

        const deploySql = `CREATE OR REPLACE TABLE \`${tableFQN}\` AS
SELECT * FROM UNNEST([
  ${sqlMapString}
]);`;

        const bqRes = await fetch("/api/bq/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            datasetName: cleanDatasetName,
            clientEmail,
            privateKey,
            modelName: "deploy_temp_table",
            sql: deploySql,
          }),
        });

        const bqData = await bqRes.json();
        if (!bqRes.ok || !bqData.success) {
          throw new Error(bqData.error || "Failed to update custom data table in BigQuery.");
        }
        
        setActiveTableId(tableFQN);
        alert("Table schema updated successfully inside BigQuery!");
      } else {
        alert("Simulated Schema Updated! Features synced in local workspace state.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to sync changes with BigQuery.");
    } finally {
      setIsLoading(false);
    }
  };

  // Remove Existing Table & Reset
  const handleRemoveTable = () => {
    setPreviewData(null);
    setActiveTableId("");
    setTargetLabel("");
    setSelectedFeatures([]);
    setCsvFileName(null);
    setNaturalLanguagePrompt("");
    setError(null);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200">
      <div className="mb-6 border-b border-slate-200/80 pb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-medium tracking-tight text-zinc-900 flex items-center gap-2">
            <Database className="h-4 w-4 text-zinc-700" />
            1. Gather Data & Source
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Select an industry dataset, upload a custom CSV, or enter a BigQuery table.
          </p>
        </div>
        <button 
          onClick={() => triggerBuddyHelp("How do I structure my prompt to generate custom tables or edit schema columns in place?")}
          className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
        >
          <Info className="h-4 w-4" />
        </button>
      </div>

      {/* Lock Banner if in a Hackathon Room */}
      {accessId ? (
        <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50/50 p-4 flex gap-3.5 items-start shadow-3xs">
          <Lock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-slate-850 flex items-center gap-1">
              Dataset Locked by Room Creator
            </p>
            <p className="text-[10px] text-slate-500 mt-1 leading-normal">
              Hackathon Room: <span className="text-blue-600 font-medium">{accessId}</span>. <br />
              Vertical: <span className="font-medium text-slate-700">{activeHackathon?.industry}</span> &rarr;{" "}
              <span className="font-medium text-slate-700">{activeHackathon?.useCase.replace(/_/g, " ")}</span> ({activeHackathon?.type}).
            </p>
          </div>
        </div>
      ) : (
        /* Tabs (Only show if NOT in a room) */
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-zinc-100 p-1 border border-zinc-200 mb-6">
          <button
            onClick={() => {
              setLocalActiveTab("sample");
              setError(null);
            }}
            disabled={!isConnected}
            className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              localActiveTab === "sample"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Sample data
          </button>

          <button
            onClick={() => {
              setLocalActiveTab("prompt");
              setError(null);
            }}
            disabled={!isConnected}
            className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              localActiveTab === "prompt"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <Sparkles className="h-3 w-3 text-zinc-400" />
            Gemini prompt
          </button>

          <button
            onClick={() => {
              setLocalActiveTab("csv");
              setError(null);
            }}
            disabled={!isConnected}
            className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              localActiveTab === "csv"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Upload CSV
          </button>

          <button
            onClick={() => {
              setLocalActiveTab("custom");
              setError(null);
            }}
            disabled={!isConnected}
            className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
              localActiveTab === "custom"
                ? "bg-zinc-900 text-white shadow-2xs"
                : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Existing Table
          </button>
        </div>
      )}

      {!isConnected && localActiveTab !== "sample" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-center">
          <AlertCircle className="h-5 w-5 text-amber-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-amber-800">GCP Connection Required</p>
          <p className="text-xs text-amber-700/80 mt-1">
            Please configure and verify your GCP BigQuery credentials in the top right to use custom tables or upload CSVs.
          </p>
        </div>
      )}

      {(isConnected || localActiveTab === "sample") && (
        <div className="space-y-6">
          
          {/* Form blocks (only visible when not in room) */}
          {!accessId && localActiveTab === "sample" && (
            <div className="space-y-5">
              {/* Industry Category Selector Header */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-800">
                      1. Select Industry Domain
                    </label>
                    <p className="text-3xs text-slate-500">
                      Explore pre-engineered machine learning datasets categorized across major industry verticals
                    </p>
                  </div>
                  <span className="text-3xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shadow-3xs">
                    5 Industries • 15 Use Cases
                  </span>
                </div>

                {/* Industry Category Navigation Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {INDUSTRIES.map((ind) => {
                    const isSelected = selectedIndustry === ind.id;
                    const datasetCount = SAMPLE_DATASETS.filter((d) => d.industryId === ind.id).length;

                    return (
                      <button
                        key={ind.id}
                        type="button"
                        onClick={() => {
                          setSelectedIndustry(ind.id);
                          const firstInInd = SAMPLE_DATASETS.find((d) => d.industryId === ind.id);
                          if (firstInInd) {
                            setSampleType(firstInInd.id);
                            setModelType(firstInInd.modelType);
                            setTargetLabel(firstInInd.targetLabel || "");
                            const colNames = firstInInd.columns.map((c) => c.name);
                            setSelectedFeatures(colNames.filter((c) => c !== firstInInd.targetLabel && c !== firstInInd.idColumn));
                            setCustomInputs({});
                            setSingleResult(null);
                            setSingleSqlUsed("");
                          }
                        }}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-blue-600 bg-blue-600 text-white shadow-xs font-semibold"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:border-slate-300 shadow-3xs"
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg shrink-0 ${isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                          {renderIndustryIcon(ind.icon, "h-3.5 w-3.5")}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-2xs font-bold truncate leading-tight">
                            {ind.name.split(" ")[0]}
                          </div>
                          <div className={`text-4xs truncate leading-tight mt-0.5 ${isSelected ? "text-blue-100" : "text-slate-400"}`}>
                            {datasetCount} datasets
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Industry Tagline Subheader */}
              {(() => {
                const currentInd = INDUSTRIES.find((i) => i.id === selectedIndustry);
                return (
                  <div className="flex items-center justify-between border-y border-slate-200/60 py-2 text-3xs bg-slate-50/50 px-3 rounded-lg">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      {currentInd && renderIndustryIcon(currentInd.icon, "h-3.5 w-3.5 text-blue-600")}
                      {currentInd?.name}:
                      <span className="font-normal text-slate-500 italic ml-1">{currentInd?.tagline}</span>
                    </span>
                    <span className="text-slate-400 hidden sm:inline">Select a dataset below to inspect schema</span>
                  </div>
                );
              })()}

              {/* 3 Datasets Grid for Selected Industry */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  2. Select Machine Learning Dataset
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {SAMPLE_DATASETS.filter((d) => d.industryId === selectedIndustry).map((item) => {
                    const isSelected = sampleType === item.id;
                    const taskColor =
                      item.task === "Classification"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : item.task === "Regression"
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-purple-50 text-purple-700 border-purple-200";

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSampleType(item.id);
                          setModelType(item.modelType);
                          setTargetLabel(item.targetLabel || "");
                          const colNames = item.columns.map((c) => c.name);
                          setSelectedFeatures(colNames.filter((c) => c !== item.targetLabel && c !== item.idColumn));
                          setCustomInputs({});
                          setSingleResult(null);
                          setSingleSqlUsed("");
                        }}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 text-left cursor-pointer transition-all duration-150 ${
                          isSelected
                            ? "border-blue-500 bg-blue-50/30 ring-1 ring-blue-500/30 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 shadow-3xs"
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${taskColor}`}>
                              {item.task}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="text-4xs font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                {item.columns.length} cols
                              </span>
                              {isSelected ? (
                                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                              ) : (
                                <div className="h-4 w-4 rounded-full border border-slate-300" />
                              )}
                            </div>
                          </div>

                          <h4 className="text-xs font-bold text-slate-800 leading-snug">
                            {item.name}
                          </h4>

                          <p className="text-3xs text-slate-500 leading-normal line-clamp-2">
                            {item.desc}
                          </p>
                        </div>

                        <div className="pt-2.5 mt-2.5 border-t border-slate-100 space-y-1">
                          <div className="flex items-center justify-between text-4xs">
                            <span className="text-slate-400 uppercase font-semibold">Target:</span>
                            <span className="font-mono text-slate-700 font-bold truncate max-w-[130px]">
                              {item.targetLabel ? `\`${item.targetLabel}\`` : "Unsupervised"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-4xs">
                            <span className="text-slate-400 uppercase font-semibold">Model:</span>
                            <span className="font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                              {item.modelType}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Banner to Generate Selected Dataset */}
              {(() => {
                const cur = getSampleDatasetById(sampleType) || SAMPLE_DATASETS[0];
                return (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-3xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-800">Selected Use Case:</span>
                        <span className="text-xs font-bold text-slate-900">{cur.name}</span>
                        <span className="text-3xs font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          `{cur.tableName}`
                        </span>
                      </div>
                      <p className="text-3xs text-slate-500">
                        Populates 200 synthetic training records into BigQuery with realistic statistical distributions and feature correlations.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateSample}
                      disabled={isLoading}
                      className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 text-white px-4 py-2 text-xs font-bold cursor-pointer transition-all shadow-xs"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Populating Table...
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          Generate & Populate Table
                        </>
                      )}
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {!accessId && localActiveTab === "prompt" && (
            <div className="space-y-6">
              {/* Form to generate from scratch */}
              <form onSubmit={handlePromptSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center justify-between">
                    <span>Prompt-generate new dataset from scratch</span>
                    <span className="text-3xs text-slate-400 italic">
                      {geminiApiKey ? "Using Live Gemini API" : "Simulated Model Sandbox"}
                    </span>
                  </label>
                  <textarea
                    value={naturalLanguagePrompt}
                    onChange={(e) => setNaturalLanguagePrompt(e.target.value)}
                    placeholder="e.g. Generate names and popularity in the US, up to 200 rows and 5 columns..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-colors h-24"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={isLoading || !naturalLanguagePrompt.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 text-xs font-bold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Generating with Gemini...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Generate Dataset
                      </>
                    )}
                  </button>
                  {previewData && (
                    <button
                      type="button"
                      onClick={handleRemoveTable}
                      title="Remove Table & Reset"
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 cursor-pointer transition-all flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </form>

              {/* Refinement / Correlation form (only visible if previewData is present) */}
              {previewData && (
                <div className="border-t border-slate-200 pt-6 space-y-4 animate-fade-in">
                  <form onSubmit={handleRefineSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center justify-between">
                        <span>Refine current dataset & correlate columns</span>
                        <span className="text-3xs text-blue-600 font-bold uppercase tracking-wider">
                          Interactive Editor
                        </span>
                      </label>
                      <textarea
                        value={refinementPrompt}
                        onChange={(e) => setRefinementPrompt(e.target.value)}
                        placeholder="e.g. Rename birth_level to population_rate, and make birth_index correlate positively with it..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-colors h-24"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading || !refinementPrompt.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 text-xs font-bold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Refining & Correlating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                          Apply Refinement & Correlate
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {!accessId && localActiveTab === "csv" && (
            <div className="space-y-4">
              <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 hover:bg-slate-100/50 transition-all duration-200">
                <label className="flex flex-col items-center justify-center cursor-pointer text-center space-y-2">
                  <div className="rounded-full bg-blue-50 p-3 text-blue-600">
                    {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
                  </div>
                  <span className="text-sm font-bold text-slate-700">Upload CSV file</span>
                  <span className="text-xs text-slate-500 max-w-xs leading-normal">
                    Select a CSV file to load it as a table inside your dataset with automatic schema inference
                  </span>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleCsvUpload}
                    disabled={isLoading}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-blue-50/60 border border-blue-150 p-3 text-3xs text-blue-800">
                <Info className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  <strong>Character Map V2 &amp; Header Normalization Active:</strong> Column headers with special characters (e.g. <code className="bg-white px-1 py-0.5 rounded border border-blue-100 font-mono text-slate-700">total_price, USD</code>, spaces, symbols) are automatically sanitized into valid BigQuery column identifiers.
                </span>
              </div>
            </div>
          )}

          {!accessId && localActiveTab === "custom" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  BigQuery Table ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. project.dataset.my_custom_table"
                    value={customTableId}
                    onChange={(e) => setCustomTableId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-colors text-xs"
                  />
                  <button
                    onClick={handleLoadCustomTable}
                    disabled={isLoading || !customTableId}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Load & Preview
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-600 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
              <div>
                <p className="font-bold">Error loading dataset</p>
                <p className="mt-0.5 text-slate-600 leading-normal">{error}</p>
              </div>
            </div>
          )}

          {/* Active Table Status & Start Over Option */}
          {activeTableId && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 animate-fade-in flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-2xs font-bold text-blue-600 uppercase tracking-wider">Active BQ Target Table</span>
                <p className="text-xs font-bold text-slate-700 mt-0.5 select-all">{activeTableId}</p>
              </div>
              
              <div className="flex items-center gap-2">
                {previewData && (
                  <span className="text-2xs font-bold text-slate-550 mr-2">
                    {previewData.columns.length} columns • {previewData.rows.length} rows previewed
                  </span>
                )}
                {!accessId && (
                  <button
                    type="button"
                    onClick={handleRemoveTable}
                    title="Remove Table & Reset"
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition-all cursor-pointer flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Schema & Preview Area */}
          {previewData && (
            <div className="space-y-4 animate-fade-in">
              
              {/* Interactive Schema Editor (Accordion type) */}
              {!accessId && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setShowSchemaEditor(!showSchemaEditor)}
                    className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-slate-700 hover:text-slate-900 cursor-pointer select-none"
                  >
                    <span className="flex items-center gap-1.5">
                      <Settings className="h-4 w-4 text-blue-600" />
                      ✏️ Interactive Visual Schema Editor (Max 10 Columns)
                    </span>
                    {showSchemaEditor ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  {showSchemaEditor && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-200 space-y-3.5 animate-slide-in">
                      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                        {previewData.columns.map((col, idx) => (
                          <div key={idx} className="rounded-lg bg-white p-3 border border-slate-200 space-y-2 flex flex-col justify-between shadow-2xs">
                            <div className="space-y-1.5">
                              <label className="text-4xs font-bold text-slate-400 uppercase tracking-widest block font-sans">Column Name</label>
                              <input
                                type="text"
                                value={col.name}
                                onChange={(e) => handleRenameColumn(col.name, e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-2xs font-semibold text-blue-600 focus:bg-white outline-none"
                              />
                            </div>
                            
                            <div className="space-y-1.5">
                              <label className="text-4xs font-bold text-slate-400 uppercase tracking-widest block font-sans">Data Type</label>
                              <select
                                value={col.type}
                                onChange={(e) => handleChangeColumnType(col.name, e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-2xs text-slate-700 outline-none focus:bg-white"
                              >
                                <option value="STRING">STRING (Text)</option>
                                <option value="INT64">INT64 (Integer)</option>
                                <option value="FLOAT64">FLOAT64 (Decimal)</option>
                                <option value="TIMESTAMP">TIMESTAMP (Time)</option>
                              </select>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteColumn(col.name)}
                              className="w-full mt-2 inline-flex items-center justify-center gap-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-3xs font-bold py-1 transition-colors cursor-pointer border border-rose-200/50"
                            >
                              <Trash2 className="h-3 w-3" /> Delete Column
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2 pt-2 border-t border-slate-200">
                        <button
                          type="button"
                          disabled={previewData.columns.length >= 10}
                          onClick={handleAddColumn}
                          className="inline-flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white px-3 py-1.5 text-3xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add New Column
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleSyncToBigQuery}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 text-3xs font-bold cursor-pointer shadow-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Save & Sync Changes
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Data Preview Table */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-500">Data Schema & Preview</span>
                <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white shadow-2xs">
                  <table className="w-full border-collapse text-left text-xs text-slate-700">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-800 font-bold">
                      <tr>
                        {previewData.columns.map((col) => (
                          <th key={col.name} className="px-4 py-2.5 font-semibold text-slate-700">
                            <div className="flex flex-col">
                              <span>{col.name}</span>
                              <span className="text-3xs font-bold text-blue-600">{col.type}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewData.rows.length === 0 ? (
                        <tr>
                          <td colSpan={previewData.columns.length} className="px-4 py-6 text-center text-slate-400 font-medium">
                            Table is empty or loading rows.
                          </td>
                        </tr>
                      ) : (
                        previewData.rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                            {previewData.columns.map((col) => {
                              const val = row[col.name];
                              return (
                                <td key={col.name} className="px-4 py-2 text-2xs truncate max-w-[200px] font-medium text-slate-600">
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
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dataset Insight Panel */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-4 shadow-3xs animate-fade-in mt-4">
                <span className="text-xs font-bold text-blue-600 tracking-wide uppercase flex items-center gap-1.5 font-sans">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  💡 Dataset Insights & Column Meanings
                </span>
                <p className="text-3xs text-slate-500 leading-normal">
                  To prepare this dataset for <strong>any Machine Learning model</strong>, the system generated all four key BQML targets. Below is an explanation of what each field represents in this dataset:
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {previewData.columns.map((col) => (
                    <div key={col.name} className="bg-white border border-slate-200/80 rounded-lg p-2.5 space-y-1 shadow-3xs">
                      <span className="text-2xs font-bold text-slate-800 flex items-center justify-between">
                        <span>{col.name}</span>
                        <span className="text-[9px] text-blue-600 font-bold bg-blue-50 border border-blue-100 px-1 rounded">{col.type}</span>
                      </span>
                      <p className="text-[10px] text-slate-550 leading-relaxed">
                        {getColumnDefinition(col.name)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* dynamic column relationship explanations */}
                <div className="border-t border-blue-200/60 pt-4 space-y-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block font-sans">
                    🔗 Column Relationships & BQML Connections
                  </span>
                  <div className="bg-white border border-blue-100/50 rounded-xl p-4 text-slate-655 leading-relaxed text-[11px] whitespace-pre-wrap select-all font-medium leading-normal">
                    {getDatasetRelationship(previewData.columns)}
                  </div>
                </div>
              </div>

            </div>
          )}

        </div>
      )}
    </div>
  );
};
