"use client";

import React, { useState } from "react";
import { useBq, ModelType } from "@/context/BqContext";
import { 
  Cpu, 
  Settings, 
  Code, 
  HelpCircle, 
  Database, 
  ChevronRight, 
  BarChart3, 
  TrendingUp,
  Info,
  Download,
  MessageSquare,
  Server,
  Bot,
  Loader2
} from "lucide-react";

export const ModelConfigBuilder: React.FC = () => {
  const {
    projectId,
    datasetName,
    previewData,
    modelName,
    setModelName,
    modelType,
    setModelType,
    targetLabel,
    setTargetLabel,
    selectedFeatures,
    setSelectedFeatures,
    hyperparameters,
    setHyperparameters,
    sqlPreview,
    activeTableId,
    activeHackathon,
    accessId,
    setIsBuddyOpen,
    setBuddyPreQuery,
  } = useBq();

  const [selectedNode, setSelectedNode] = useState<"source" | "model" | "ddl" | "eval" | "predict">("model");

  const handleDownloadDdlSql = () => {
    const blob = new Blob([sqlPreview], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${modelName}_create_model.sql`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const handleModelTypeChange = (type: ModelType) => {
    setModelType(type);
    
    if (previewData && previewData.columns.length > 0) {
      const colNames = previewData.columns.map((c) => c.name);
      if (type === "KMEANS") {
        setTargetLabel("");
      } else if (type === "ARIMA_PLUS") {
        setTargetLabel("units_sold");
        setSelectedFeatures(["timestamp"]);
      } else {
        if (colNames.includes("churned") && (type === "LOGISTIC_REG" || type === "BOOSTED_TREE_CLASSIFIER")) {
          setTargetLabel("churned");
        } else if (colNames.includes("price") && (type === "LINEAR_REG" || type === "BOOSTED_TREE_REGRESSOR")) {
          setTargetLabel("price");
        } else {
          setTargetLabel(colNames[colNames.length - 1] || "");
        }
      }
    }
  };

  const handleFeatureToggle = (featureName: string) => {
    if (selectedFeatures.includes(featureName)) {
      setSelectedFeatures(selectedFeatures.filter((f) => f !== featureName));
    } else {
      setSelectedFeatures([...selectedFeatures, featureName]);
    }
  };

  const handleSelectAllFeatures = () => {
    if (!previewData) return;
    const allCols = previewData.columns
      .map((c) => c.name)
      .filter((c) => c !== targetLabel);
    setSelectedFeatures(allCols);
  };

  const handleClearFeatures = () => {
    setSelectedFeatures([]);
  };

  const handleParamChange = (key: string, value: any) => {
    setHyperparameters({
      ...hyperparameters,
      [key]: value,
    });
  };

  // Compile helper SQLs for workflow preview
  const getEvaluateSql = () => {
    return `SELECT * FROM ML.EVALUATE(MODEL \`${projectId || "project"}.${datasetName || "dataset"}.${modelName}\`);`;
  };

  const getPredictSql = () => {
    const evalTable = activeHackathon?.evaluationTable || `${projectId || "project"}.${datasetName || "dataset"}.evaluation_table`;
    if (modelType === "ARIMA_PLUS") {
      return `SELECT * FROM ML.FORECAST(MODEL \`${projectId || "project"}.${datasetName || "dataset"}.${modelName}\`,\n  STRUCT(30 AS horizon)\n);`;
    }
    return `SELECT * FROM ML.PREDICT(MODEL \`${projectId || "project"}.${datasetName || "dataset"}.${modelName}\`,\n  (SELECT * FROM \`${evalTable}\`)\n);`;
  };

  if (!previewData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200">
        <div className="mb-4 border-b border-slate-200/80 pb-4">
          <h2 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-blue-600" />
            3. Model Configuration Builder
          </h2>
        </div>
        <div className="rounded-xl border border-slate-250 bg-slate-50 p-8 text-center text-slate-500 text-sm">
          Please connect to BigQuery and select a dataset to configure your model.
        </div>
      </div>
    );
  }

  const columns = previewData.columns.map((c) => c.name);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200 space-y-6">
      
      <div className="border-b border-slate-200/80 pb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-850 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-blue-600" />
            3. Model Configuration Builder
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Design your BigQuery ML model structure, select columns, and tune hyperparameters.
          </p>
        </div>
        <button 
          onClick={() => triggerBuddyHelp("Walk me through how to build a model configuration in BigQuery ML.")}
          className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
        >
          <Info className="h-4 w-4" />
        </button>
      </div>

      {/* Model Setup Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          {/* Model Name */}
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Model Save Name</label>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))}
              placeholder="my_bqml_model"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
          </div>

          {/* Model Type Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-500">Model Type Algorithm</label>
              <button 
                type="button" 
                onClick={() => triggerBuddyHelp("What are the differences between Logistic Regression, Linear Regression, XGBoost, and ARIMA_PLUS algorithms in BigQuery ML?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "LOGISTIC_REG", name: "Logistic Regression", desc: "Binary Classification" },
                { id: "LINEAR_REG", name: "Linear Regression", desc: "Numeric Price/Forecasts" },
                { id: "BOOSTED_TREE_CLASSIFIER", name: "XGBoost Classifier", desc: "Complex Classification" },
                { id: "BOOSTED_TREE_REGRESSOR", name: "XGBoost Regressor", desc: "Complex Regression" },
                { id: "ARIMA_PLUS", name: "Sales Forecasting", desc: "Time Series ARIMA_PLUS" },
                { id: "KMEANS", name: "K-Means Clustering", desc: "Unsupervised Clusters" },
              ].map((algo) => {
                let disabled = false;
                if (accessId && activeHackathon) {
                  if (activeHackathon.type === "Classification" && algo.id !== "LOGISTIC_REG" && algo.id !== "BOOSTED_TREE_CLASSIFIER") {
                    disabled = true;
                  } else if (activeHackathon.type === "Regression" && algo.id !== "LINEAR_REG" && algo.id !== "BOOSTED_TREE_REGRESSOR") {
                    disabled = true;
                  } else if (activeHackathon.type === "Time Series Forecasting" && algo.id !== "ARIMA_PLUS") {
                    disabled = true;
                  } else if (activeHackathon.type === "Clustering" && algo.id !== "KMEANS") {
                    disabled = true;
                  }
                }

                return (
                  <button
                    key={algo.id}
                    disabled={disabled}
                    onClick={() => handleModelTypeChange(algo.id as ModelType)}
                    className={`flex flex-col rounded-lg border p-3 text-left cursor-pointer transition-all ${
                      modelType === algo.id
                        ? "border-blue-500 bg-blue-50/50 shadow-3xs"
                        : "border-slate-205 bg-slate-50 hover:border-slate-300 hover:bg-slate-100/50"
                    } disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <span className="text-xs font-bold text-slate-805">{algo.name}</span>
                    <span className="text-3xs text-slate-500 mt-0.5 font-medium">{algo.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Label and Features Selection */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 flex items-center justify-between">
                <span>Target Label (Y)</span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("What is a Target Label in BigQuery ML, and how do I select the right class column?")}
                  className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
                  disabled={modelType === "KMEANS" || modelType === "ARIMA_PLUS" || !!accessId}
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </label>
              <select
                disabled={modelType === "KMEANS" || modelType === "ARIMA_PLUS" || !!accessId}
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-205 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white disabled:opacity-40 transition-colors"
              >
                <option value="">-- Select Target --</option>
                {columns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Features Selection (X)</label>
              <div className="flex gap-2">
                <button
                  disabled={modelType === "ARIMA_PLUS" || !!accessId}
                  onClick={handleSelectAllFeatures}
                  className="flex-1 rounded-lg border border-slate-205 bg-slate-50 hover:bg-slate-100 py-2 text-center text-xs font-bold text-slate-600 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Select All
                </button>
                <button
                  disabled={modelType === "ARIMA_PLUS" || !!accessId}
                  onClick={handleClearFeatures}
                  className="flex-1 rounded-lg border border-slate-205 bg-slate-50 hover:bg-slate-100 py-2 text-center text-xs font-bold text-slate-600 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-slate-500 block mb-2">Selectable Input Columns</span>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5 scrollbar-thin">
              {columns.map((col) => {
                const isTarget = col === targetLabel;
                const isChecked = selectedFeatures.includes(col);
                const disabled = isTarget || modelType === "ARIMA_PLUS" || !!accessId;
                return (
                  <label
                    key={col}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                      isTarget
                        ? "bg-amber-50 text-amber-600/70 cursor-not-allowed"
                        : disabled
                        ? "text-slate-400 cursor-not-allowed"
                        : "hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={isChecked && !isTarget}
                      onChange={() => handleFeatureToggle(col)}
                      className="rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="font-semibold text-slate-800">{col}</span>
                    {isTarget && (
                      <span className="ml-auto text-3xs font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded shadow-3xs">
                        Target
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tune Hyperparameters */}
        <div className="space-y-6 flex flex-col justify-between">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-bold text-slate-805 tracking-wider uppercase flex items-center gap-2">
                <Settings className="h-4 w-4 text-blue-600" />
                Tune Hyperparameters
              </h3>
              <button
                type="button"
                onClick={() => triggerBuddyHelp("What are parameters like Max Iterations, L1 regularization, and L2 regularization, and how do they affect model learning and overfitting?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>

            {hyperparameters.maxIterations !== undefined && modelType !== "ARIMA_PLUS" && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-500 flex items-center gap-1 font-semibold">
                    Max Iterations (`MAX_ITERATIONS`)
                    <span title="The maximum number of training iterations.">
                      <HelpCircle className="h-3 w-3 text-slate-400" />
                    </span>
                  </span>
                  <span className="font-bold text-blue-600">{hyperparameters.maxIterations}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={hyperparameters.maxIterations}
                  onChange={(e) => handleParamChange("maxIterations", parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            )}

            {(modelType === "LINEAR_REG" || modelType === "LOGISTIC_REG") && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 font-semibold">L1 Regularization</span>
                    <span className="font-bold text-blue-600">{hyperparameters.l1Reg}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={hyperparameters.l1Reg || 0}
                    onChange={(e) => handleParamChange("l1Reg", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 font-semibold">L2 Regularization</span>
                    <span className="font-bold text-blue-600">{hyperparameters.l2Reg}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={hyperparameters.l2Reg || 0}
                    onChange={(e) => handleParamChange("l2Reg", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>
              </div>
            )}

            {modelType === "KMEANS" && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 font-semibold">Num Clusters (K)</span>
                    <span className="font-bold text-blue-600">{hyperparameters.numClusters}</span>
                  </div>
                  <input
                    type="number"
                    min="2"
                    max="20"
                    value={hyperparameters.numClusters || 3}
                    onChange={(e) => handleParamChange("numClusters", parseInt(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-2xs text-slate-500 mb-1 font-bold">Distance Metric</label>
                  <select
                    value={hyperparameters.distanceType || "EUCLIDEAN"}
                    onChange={(e) => handleParamChange("distanceType", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value="EUCLIDEAN">Euclidean</option>
                    <option value="COSINE">Cosine</option>
                  </select>
                </div>
              </div>
            )}

            {(modelType === "BOOSTED_TREE_CLASSIFIER" || modelType === "BOOSTED_TREE_REGRESSOR") && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 font-semibold">Max Depth</span>
                    <span className="font-bold text-blue-600">{hyperparameters.maxDepth}</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="15"
                    step="1"
                    value={hyperparameters.maxDepth || 6}
                    onChange={(e) => handleParamChange("maxDepth", parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500 font-semibold">Parallel Trees</span>
                    <span className="font-bold text-blue-600">{hyperparameters.numParallelTree}</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={hyperparameters.numParallelTree || 1}
                    onChange={(e) => handleParamChange("numParallelTree", parseInt(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {modelType === "ARIMA_PLUS" && (
              <div className="text-xs text-slate-550 italic leading-normal">
                ARIMA_PLUS forecasting parameters (weekly seasonality, trend, and noise detection) are automatically optimized by Google BigQuery ML.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Visual Graph Pipeline Workflow */}
      <div className="border-t border-slate-200 pt-6 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-blue-600 tracking-wider block">
            Interactive BigQuery ML Data Canvas Workflow
          </span>
          <span className="text-[10px] text-slate-455">Click nodes on the canvas to inspect SQL & schema paths</span>
        </div>

        {/* 1. GCP Data Canvas Canvas Viewport */}
        <div className="relative h-[340px] w-full border border-slate-200 bg-slate-50/30 rounded-2xl overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] shadow-3xs select-none">
          {/* SVG Vector Connections */}
          <svg className="absolute inset-0 h-full w-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="#3b82f6" />
              </marker>
            </defs>
            
            {/* Paths mapping output ports to input ports using orthogonal segments */}
            {/* Source to Model */}
            <path d="M 25 20 H 30.5 V 45 H 36" stroke="#3b82f6" strokeWidth="0.4" fill="none" markerEnd="url(#arrow)" strokeDasharray="1,1" />
            {/* Model to DDL */}
            <path d="M 63 45 H 66.5 V 20 H 70" stroke="#3b82f6" strokeWidth="0.4" fill="none" markerEnd="url(#arrow)" />
            {/* DDL to Eval */}
            <path d="M 78 20 V 55 H 32.5 V 68" stroke="#3b82f6" strokeWidth="0.4" fill="none" markerEnd="url(#arrow)" />
            {/* DDL to Predict */}
            <path d="M 87 20 V 55 H 69 V 68" stroke="#3b82f6" strokeWidth="0.4" fill="none" markerEnd="url(#arrow)" />
          </svg>

          {/* Floating Canvas Cards */}
          {/* Node 1: Source */}
          <button
            type="button"
            onClick={() => setSelectedNode("source")}
            className={`absolute left-[4%] top-[10%] w-[21%] flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-white hover:border-blue-400 ${
              selectedNode === "source" ? "border-blue-500 ring-2 ring-blue-500/20 shadow-2xs" : "border-slate-200"
            }`}
          >
            <div className={`rounded-full w-4.5 h-4.5 flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
              selectedNode === "source" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-655"
            }`}>
              1
            </div>
            <div className="rounded bg-blue-50/80 p-0.5 text-blue-600 shrink-0">
              <Database className="h-3 w-3" />
            </div>
            <div className="min-w-0">
              <span className="text-[8px] text-slate-400 block font-bold">Data Source</span>
              <span className="text-[10px] text-slate-700 truncate block">{activeTableId.split(".").pop() || "source_table"}</span>
            </div>
          </button>

          {/* Node 2: Model Configuration */}
          <button
            type="button"
            onClick={() => setSelectedNode("model")}
            className={`absolute left-[36%] top-[34%] w-[27%] flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-white hover:border-blue-400 ${
              selectedNode === "model" ? "border-blue-500 ring-2 ring-blue-500/20 shadow-2xs" : "border-slate-200"
            }`}
          >
            <div className={`rounded-full w-4.5 h-4.5 flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
              selectedNode === "model" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-655"
            }`}>
              2
            </div>
            <div className="rounded bg-blue-50/80 p-0.5 text-blue-600 shrink-0">
              <Cpu className="h-3 w-3" />
            </div>
            <div className="min-w-0">
              <span className="text-[8px] text-slate-400 block font-bold">Model specs</span>
              <span className="text-[10px] text-slate-700 truncate block">{modelType}</span>
            </div>
          </button>

          {/* Node 3: DDL Query */}
          <button
            type="button"
            onClick={() => setSelectedNode("ddl")}
            className={`absolute left-[70%] top-[10%] w-[26%] flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-white hover:border-blue-400 ${
              selectedNode === "ddl" ? "border-blue-500 ring-2 ring-blue-500/20 shadow-2xs" : "border-slate-200"
            }`}
          >
            <div className={`rounded-full w-4.5 h-4.5 flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
              selectedNode === "ddl" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-655"
            }`}>
              3
            </div>
            <div className="rounded bg-blue-50/80 p-0.5 text-blue-600 shrink-0">
              <Code className="h-3 w-3" />
            </div>
            <div className="min-w-0">
              <span className="text-[8px] text-slate-400 block font-bold">DDL Query</span>
              <span className="text-[10px] text-slate-700 truncate block">CREATE MODEL</span>
            </div>
          </button>

          {/* Node 4: Eval */}
          <button
            type="button"
            onClick={() => setSelectedNode("eval")}
            className={`absolute left-[18%] top-[68%] w-[29%] flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-white hover:border-blue-400 ${
              selectedNode === "eval" ? "border-blue-500 ring-2 ring-blue-500/20 shadow-2xs" : "border-slate-200"
            }`}
          >
            <div className={`rounded-full w-4.5 h-4.5 flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
              selectedNode === "eval" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-655"
            }`}>
              4
            </div>
            <div className="rounded bg-blue-50/80 p-0.5 text-blue-600 shrink-0">
              <BarChart3 className="h-3 w-3" />
            </div>
            <div className="min-w-0">
              <span className="text-[8px] text-slate-400 block font-bold">Score Node</span>
              <span className="text-[10px] text-slate-700 truncate block">ML.EVALUATE</span>
            </div>
          </button>

          {/* Node 5: Predict */}
          <button
            type="button"
            onClick={() => setSelectedNode("predict")}
            className={`absolute left-[52%] top-[68%] w-[34%] flex items-center gap-1.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-white hover:border-blue-400 ${
              selectedNode === "predict" ? "border-blue-500 ring-2 ring-blue-500/20 shadow-2xs" : "border-slate-200"
            }`}
          >
            <div className={`rounded-full w-4.5 h-4.5 flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
              selectedNode === "predict" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-655"
            }`}>
              5
            </div>
            <div className="rounded bg-blue-50/80 p-0.5 text-blue-600 shrink-0">
              <TrendingUp className="h-3 w-3" />
            </div>
            <div className="min-w-0">
              <span className="text-[8px] text-slate-400 block font-bold">Prediction</span>
              <span className="text-[10px] text-slate-700 truncate block">{modelType === "ARIMA_PLUS" ? "ML.FORECAST" : "ML.PREDICT"}</span>
            </div>
          </button>
        </div>

        {/* 2. Selected Node Detail Inspector Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3.5 min-h-[160px] shadow-3xs animate-fade-in">
          {selectedNode === "source" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-2xs font-bold text-slate-700">
                  <Database className="h-3.5 w-3.5 text-blue-600" />
                  1. Data Source Pipeline Table Details
                </span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("What role does the input table query play in BigQuery ML training?")}
                  className="text-slate-450 hover:text-slate-750 p-0.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal">
                Points directly to the active training dataset stored in your BigQuery project. ML algorithms query this data to train weights.
              </p>
              <div className="rounded bg-slate-50 border border-slate-100 p-2.5 text-[10px] font-mono text-blue-600 font-semibold truncate select-all">
                SELECT * FROM \`{activeTableId || "project.dataset.table"}\`
              </div>
            </div>
          )}

          {selectedNode === "model" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-2xs font-bold text-slate-700">
                  <Cpu className="h-3.5 w-3.5 text-blue-600" />
                  2. Model Specifications & Parameters Details
                </span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("Explain how model weights, hyperparameters, and columns link together during algorithm creation.")}
                  className="text-slate-450 hover:text-slate-750 p-0.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-550 leading-normal">
                Defines the model type, target label, and features configured for training weights convergence.
              </p>
              <div className="flex flex-wrap gap-2 text-[10px]">
                <span className="bg-slate-50 border border-slate-100 px-2.5 py-1 rounded text-slate-750">
                  Algorithm Type: <strong className="text-blue-600">{modelType}</strong>
                </span>
                <span className="bg-slate-50 border border-slate-100 px-2.5 py-1 rounded text-slate-755">
                  Target Label: <strong className="text-blue-600">{targetLabel || "None"}</strong>
                </span>
                <span className="bg-slate-50 border border-slate-100 px-2.5 py-1 rounded text-slate-755">
                  Features Count: <strong className="text-blue-600">{selectedFeatures.length} cols</strong>
                </span>
              </div>
            </div>
          )}

          {selectedNode === "ddl" && (
            <div className="space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-2xs font-bold text-slate-700">
                <span className="flex items-center gap-2">
                  <Code className="h-3.5 w-3.5 text-blue-600" />
                  3. CREATE MODEL Query (DDL) details
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleDownloadDdlSql}
                    className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 hover:text-blue-750 cursor-pointer font-semibold"
                  >
                    <Download className="h-3 w-3" />
                    Download SQL
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerBuddyHelp("Break down this BQML DDL query. Explain what OPTIONS() and SELECT AS mean.")}
                    className="text-slate-450 hover:text-slate-750 p-0.5 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <pre className="text-slate-800 font-mono text-[9px] p-2.5 bg-slate-50 border border-slate-100 rounded-lg overflow-x-auto select-all leading-normal max-h-40 scrollbar-thin">
                <code>{sqlPreview}</code>
              </pre>
            </div>
          )}

          {selectedNode === "eval" && (
            <div className="space-y-2 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-2xs font-bold text-slate-700">
                <span className="flex items-center gap-2">
                  <BarChart3 className="h-3.5 w-3.5 text-blue-600" />
                  4. Score Validation Query (ML.EVALUATE) details
                </span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("What does ML.EVALUATE do in BigQuery ML and what tables does it compare model against?")}
                  className="text-slate-450 hover:text-slate-755 p-0.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal">
                Used to test performance against holdout data or validation folds, retrieving statistics (accuracy, MAE, AUC).
              </p>
              <pre className="text-slate-800 font-mono text-[9px] p-2.5 bg-slate-50 border border-slate-100 rounded-lg overflow-x-auto select-all leading-normal max-h-24 scrollbar-thin">
                <code>{getEvaluateSql()}</code>
              </pre>
            </div>
          )}

          {selectedNode === "predict" && (
            <div className="space-y-2 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-2xs font-bold text-slate-700">
                <span className="flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                  5. Predict / Forecast Query (ML.PREDICT) details
                </span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("Explain how ML.PREDICT and ML.FORECAST work in BigQuery and what columns they output.")}
                  className="text-slate-455 hover:text-slate-755 p-0.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal">
                Runs predictions on new inputs using the final trained model parameters.
              </p>
              <pre className="text-slate-800 font-mono text-[9px] p-2.5 bg-slate-50 border border-slate-100 rounded-lg overflow-x-auto select-all leading-normal max-h-24 scrollbar-thin">
                <code>{getPredictSql()}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
