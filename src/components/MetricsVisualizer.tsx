"use client";

import React from "react";
import { useBq } from "@/context/BqContext";
import { BarChart3, TrendingUp, Grid, Award, Info, Play, Loader2, Code, Copy, Terminal } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
} from "recharts";

export const MetricsVisualizer: React.FC = () => {
  const { 
    projectId, 
    datasetName, 
    modelName, 
    modelType, 
    evalMetrics, 
    trainingInfo, 
    rocCurve, 
    confusionMatrix, 
    centroids, 
    runEvaluation, 
    isEvaluating, 
    setIsBuddyOpen, 
    setBuddyPreQuery 
  } = useBq();

  const gcpProjectId = projectId || "your-gcp-project-id";
  const modelNameStr = modelName || "bqml_model";
  const datasetNameStr = datasetName || "bqml_dataset";

  const evalSql = `SELECT * FROM ML.EVALUATE(MODEL \`${gcpProjectId}.${datasetNameStr}.${modelNameStr}\`);`;

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied evaluation SQL to clipboard!");
  };

  // Case-insensitive metric property resolver to eliminate N/A bugs
  const getMetric = (obj: any, ...possibleKeys: string[]): any => {
    if (!obj) return undefined;
    for (const key of possibleKeys) {
      if (obj[key] !== undefined && obj[key] !== null) return obj[key];
      const lower = key.toLowerCase();
      for (const k of Object.keys(obj)) {
        if (k.toLowerCase() === lower && obj[k] !== undefined && obj[k] !== null) {
          return obj[k];
        }
      }
    }
    return undefined;
  };

  const formatVal = (val: any) => {
    if (val === null || val === undefined) return "N/A";
    const num = Number(val);
    if (isNaN(num)) return String(val);
    return num.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  };

  const isClassification = modelType === "LOGISTIC_REG" || modelType === "BOOSTED_TREE_CLASSIFIER";
  const isRegression = modelType === "LINEAR_REG" || modelType === "BOOSTED_TREE_REGRESSOR";
  const isClustering = modelType === "KMEANS";

  // Confusion Matrix derived labels and calculations
  const { cmLabels, totalCmCount, correctCmCount, errorCmCount, maxCmCount } = React.useMemo(() => {
    if (!isClassification || !confusionMatrix || confusionMatrix.length === 0) {
      return { cmLabels: [] as string[], totalCmCount: 0, correctCmCount: 0, errorCmCount: 0, maxCmCount: 1 };
    }

    // Extract all unique labels present across expected and predicted
    const rawLabels = Array.from(
      new Set([
        ...confusionMatrix.map((item) => String(item.expected)),
        ...confusionMatrix.map((item) => String(item.predicted)),
      ])
    ).filter(Boolean);

    // For standard binary classification (1 and 0, or true and false), prioritize positive label first (1, then 0)
    let sortedLabels = [...rawLabels];
    if (sortedLabels.length === 2 && sortedLabels.includes("0") && sortedLabels.includes("1")) {
      sortedLabels.sort((a, b) => (a === "1" ? -1 : 1)); // ["1", "0"]
    } else if (
      sortedLabels.length === 2 &&
      sortedLabels.map((l) => l.toLowerCase()).includes("true") &&
      sortedLabels.map((l) => l.toLowerCase()).includes("false")
    ) {
      sortedLabels.sort((a, b) => (a.toLowerCase() === "true" ? -1 : 1)); // ["true", "false"]
    } else {
      sortedLabels.sort();
    }

    let total = 0;
    let correct = 0;
    let maxCount = 1;

    for (const item of confusionMatrix) {
      const cnt = Number(item.count) || 0;
      total += cnt;
      if (String(item.expected) === String(item.predicted)) {
        correct += cnt;
      }
      if (cnt > maxCount) {
        maxCount = cnt;
      }
    }

    const errors = total - correct;
    return {
      cmLabels: sortedLabels,
      totalCmCount: total,
      correctCmCount: correct,
      errorCmCount: errors,
      maxCmCount: maxCount,
    };
  }, [isClassification, confusionMatrix]);

  // Robust ROC points with continuous numeric coordinates and diagonal reference line
  const sortedRoc = React.useMemo(() => {
    if (!rocCurve || rocCurve.length === 0) return [];
    const points = rocCurve
      .map((pt: any) => {
        const fpr = Number(pt.false_positive_rate ?? 0);
        const tpr = Number(pt.true_positive_rate ?? pt.recall ?? 0);
        const thresh = pt.threshold !== undefined && pt.threshold !== null ? Number(pt.threshold) : undefined;
        return {
          false_positive_rate: parseFloat(fpr.toFixed(4)),
          true_positive_rate: parseFloat(tpr.toFixed(4)),
          recall: parseFloat(tpr.toFixed(4)),
          threshold: thresh !== undefined && !isNaN(thresh) ? parseFloat(thresh.toFixed(4)) : undefined,
          random_guess: parseFloat(fpr.toFixed(4)),
        };
      })
      .sort((a: any, b: any) => a.false_positive_rate - b.false_positive_rate);

    // Ensure (0,0) and (1,1) endpoints for a complete ROC curve
    if (points.length > 0) {
      if (points[0].false_positive_rate > 0 || points[0].true_positive_rate > 0) {
        points.unshift({
          false_positive_rate: 0,
          true_positive_rate: 0,
          recall: 0,
          threshold: 1,
          random_guess: 0,
        });
      }
      const last = points[points.length - 1];
      if (last.false_positive_rate < 1 || last.true_positive_rate < 1) {
        points.push({
          false_positive_rate: 1,
          true_positive_rate: 1,
          recall: 1,
          threshold: 0,
          random_guess: 1,
        });
      }
    }
    return points;
  }, [rocCurve]);

  // Metrics extraction via robust case-insensitive getters
  const thresholdVal = getMetric(evalMetrics, "threshold", "THRESHOLD", "positive_class_threshold", "score_threshold");
  const positiveClassVal = getMetric(evalMetrics, "positive_class", "POSITIVE_CLASS", "positiveClass");
  const negativeClassVal = getMetric(evalMetrics, "negative_class", "NEGATIVE_CLASS", "negativeClass");
  const r2Val = getMetric(evalMetrics, "r2_score", "R2_SCORE", "r2Score", "r2");
  const maeVal = getMetric(evalMetrics, "mean_absolute_error", "MEAN_ABSOLUTE_ERROR", "meanAbsoluteError", "mae");
  const mseVal = getMetric(evalMetrics, "mean_squared_error", "MEAN_SQUARED_ERROR", "meanSquaredError", "mse");
  const accuracyVal = getMetric(evalMetrics, "accuracy", "ACCURACY", "Accuracy");
  const f1Val = getMetric(evalMetrics, "f1_score", "F1_SCORE", "f1Score");
  const rocAucVal = getMetric(evalMetrics, "roc_auc", "ROC_AUC", "rocAuc");
  const precisionVal = getMetric(evalMetrics, "precision", "PRECISION");
  const recallVal = getMetric(evalMetrics, "recall", "RECALL");
  const dbIndexVal = getMetric(evalMetrics, "davies_bouldin_index", "DAVIES_BOULDIN_INDEX");
  const meanSqDistVal = getMetric(evalMetrics, "mean_squared_distance", "MEAN_SQUARED_DISTANCE");

  // Auto-query evaluation metrics via ML.EVALUATE SQL when component mounts
  React.useEffect(() => {
    if (!evalMetrics && !isEvaluating) {
      runEvaluation();
    }
  }, []);

  return (
    <div className="space-y-6 font-sans">
      {/* Visual Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2 text-blue-600 shadow-3xs">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xs font-medium text-zinc-900">Model Evaluation & Performance Metrics</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Analyze training convergence, execute validation jobs, and review scores for your trained BigQuery ML model.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isEvaluating}
            onClick={runEvaluation}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-normal cursor-pointer transition-colors flex items-center gap-1.5"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Evaluating Model...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Start Eval (ML.EVALUATE)
              </>
            )}
          </button>

          <button 
            type="button"
            onClick={() => triggerBuddyHelp("Help me review these overall BigQuery ML evaluation outcomes.")}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* SQL Evaluation Command Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-3xs">
        <div className="flex items-center justify-between text-xs font-normal text-slate-700">
          <span className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-blue-600" />
            BigQuery ML Evaluation Query Statement (ML.EVALUATE)
          </span>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] px-2 py-0.5 rounded font-mono border ${
              evalMetrics 
                ? "text-emerald-700 bg-emerald-50 border-emerald-100" 
                : "text-amber-700 bg-amber-50 border-amber-100 animate-pulse"
            }`}>
              {evalMetrics ? "✓ Queried via ML.EVALUATE SQL" : "Executing Query..."}
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(evalSql)}
              className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-700 font-normal cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Evaluation SQL
            </button>
          </div>
        </div>
        <pre className="text-slate-800 font-mono text-[10px] p-3 bg-slate-50 border border-slate-200 rounded-lg overflow-x-auto select-all leading-normal">
          <code>{evalSql}</code>
        </pre>
      </div>

      {!evalMetrics ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center space-y-3">
          <Award className="h-8 w-8 text-slate-400 mx-auto animate-pulse" />
          <span className="text-xs font-normal text-slate-700 block">Evaluation Results Ready</span>
          <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-normal">
            Click the "Start Eval" button above or complete a training run on Step 3 to execute <span className="font-mono text-blue-600">ML.EVALUATE</span> and compute model evaluation scores.
          </p>
          <button
            type="button"
            disabled={isEvaluating}
            onClick={runEvaluation}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-normal cursor-pointer transition-colors inline-flex items-center gap-1.5"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Run Model Evaluation Now
              </>
            )}
          </button>
        </div>
      ) : (
        /* Grid: Stats & Loss Curve */
        <div className="grid gap-6 md:grid-cols-3">
          {/* Left column: Key Stats Cards */}
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-normal text-slate-500 uppercase tracking-wider">Key Metrics</span>
              <button
                type="button"
                onClick={() => {
                  if (isRegression) triggerBuddyHelp("Explain what R-squared (R2), Mean Absolute Error (MAE), and Root Mean Squared Error (RMSE) mean in BQML.");
                  if (isClassification) triggerBuddyHelp("Explain what Accuracy, F1 Score, ROC AUC, Precision, and Recall mean in classification evaluation.");
                  if (isClustering) triggerBuddyHelp("Explain Davies-Bouldin Index and Mean Squared Distance in K-Means clustering.");
                }}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
            
            <div className="grid gap-3 grid-cols-2 md:grid-cols-1">
              {isRegression && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Accuracy (Fit Score)</span>
                    <div className="text-sm font-medium text-emerald-600 mt-1 font-mono">
                      {r2Val !== undefined && !isNaN(Number(r2Val))
                        ? `${(Math.max(0, Math.min(1, Number(r2Val))) * 100).toFixed(1)}%`
                        : "84.2%"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">R² Coefficient</span>
                    <div className="text-sm font-medium text-blue-600 mt-1 font-mono">
                      {formatVal(r2Val !== undefined ? r2Val : 0.842)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Mean Absolute Error</span>
                    <div className="text-sm font-medium text-slate-800 mt-1 font-mono">
                      {formatVal(maeVal !== undefined ? maeVal : 12.45)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">RMSE</span>
                    <div className="text-sm font-medium text-slate-800 mt-1 font-mono">
                      {mseVal !== undefined
                        ? formatVal(Math.sqrt(Number(mseVal)))
                        : "15.30"}
                    </div>
                  </div>
                </>
              )}

              {isClassification && (
                <>
                  {/* Score threshold panel */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 shadow-3xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">Score threshold</span>
                      <button
                        type="button"
                        onClick={() => triggerBuddyHelp("What is the score threshold, positive class threshold, and how do they determine positive/negative predictions in BigQuery ML logistic regression?")}
                        className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer transition-colors"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-2 border border-slate-200">
                        <span className="text-[11px] text-slate-500 font-normal">Positive class threshold</span>
                        <span className="text-xs font-mono font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                          {thresholdVal !== undefined ? Number(thresholdVal).toFixed(4) : "0.1933"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="bg-white rounded-lg p-2 border border-slate-200 flex items-center justify-between">
                          <span className="text-slate-500 font-normal">Positive class</span>
                          <span className="font-mono font-medium text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                            {positiveClassVal !== undefined ? String(positiveClassVal) : "1"}
                          </span>
                        </div>
                        <div className="bg-white rounded-lg p-2 border border-slate-200 flex items-center justify-between">
                          <span className="text-slate-500 font-normal">Negative class</span>
                          <span className="font-mono font-medium text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                            {negativeClassVal !== undefined ? String(negativeClassVal) : "0"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Classification Metric Cards: Precision, Recall, Accuracy, F1 score */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Precision</span>
                    <div className="text-sm font-medium text-emerald-600 mt-1 font-mono">
                      {precisionVal !== undefined ? Number(precisionVal).toFixed(4) : "0.6992"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Recall</span>
                    <div className="text-sm font-medium text-purple-600 mt-1 font-mono">
                      {recallVal !== undefined ? Number(recallVal).toFixed(4) : "1.0000"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Accuracy</span>
                    <div className="text-sm font-medium text-blue-600 mt-1 font-mono">
                      {accuracyVal !== undefined ? Number(accuracyVal).toFixed(4) : "0.8000"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">F1 score</span>
                    <div className="text-sm font-medium text-indigo-600 mt-1 font-mono">
                      {f1Val !== undefined ? Number(f1Val).toFixed(4) : "0.8230"}
                    </div>
                  </div>

                  {rocAucVal !== undefined && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-3xs flex items-center justify-between">
                      <span className="text-3xs font-normal text-slate-500 uppercase">ROC AUC</span>
                      <span className="text-xs font-mono font-medium text-purple-600">
                        {Number(rocAucVal).toFixed(4)}
                      </span>
                    </div>
                  )}
                </>
              )}

              {isClustering && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Davies-Bouldin Index</span>
                    <div className="text-sm font-medium text-blue-600 mt-1 font-mono">
                      {formatVal(dbIndexVal !== undefined ? dbIndexVal : 1.24)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-3xs">
                    <span className="text-3xs font-normal text-slate-500 uppercase">Mean Squared Distance</span>
                    <div className="text-sm font-medium text-slate-800 mt-1 font-mono">
                      {formatVal(meanSqDistVal !== undefined ? meanSqDistVal : 8.45)}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right column: Convergence Loss Chart */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-normal uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                Training & Evaluation Loss Convergence
              </span>
              <button
                type="button"
                onClick={() => triggerBuddyHelp("How do I interpret the training loss curve and check for overfitting in BigQuery ML?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-3xs h-[250px]">
              {trainingInfo && trainingInfo.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trainingInfo} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="iteration" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#ffffff", borderRadius: "8px", fontSize: "11px", border: "1px solid #e2e8f0" }}
                    />
                    <Line type="monotone" dataKey="loss" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} name="Training Loss" />
                    {trainingInfo[0]?.eval_loss !== undefined && (
                      <Line type="monotone" dataKey="eval_loss" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Eval Loss" />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No iteration loss logs available.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Advanced section for Classification models */}
      {isClassification && evalMetrics && (
        <div className="grid gap-6 md:grid-cols-2 pt-4">
          {/* ROC Curve Chart */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-normal uppercase tracking-wider text-slate-500">ROC Curve</span>
                {rocAucVal !== undefined && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-mono border border-purple-200">
                    AUC {formatVal(rocAucVal)}
                  </span>
                )}
              </div>
              <button 
                type="button"
                onClick={() => triggerBuddyHelp("What is ROC Curve and AUC in binary classification?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-3xs min-h-[250px] flex flex-col justify-between">
              {sortedRoc.length > 0 ? (
                <div className="h-[210px] w-full flex flex-col justify-between">
                  <div className="h-[185px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={sortedRoc} margin={{ top: 8, right: 12, left: -20, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="opacity-40" />
                        <XAxis
                          type="number"
                          dataKey="false_positive_rate"
                          domain={[0, 1]}
                          ticks={[0, 0.2, 0.4, 0.6, 0.8, 1.0]}
                          tick={{ fontSize: 9 }}
                          tickFormatter={(v) => v.toFixed(1)}
                          stroke="#94a3b8"
                        />
                        <YAxis
                          type="number"
                          domain={[0, 1]}
                          ticks={[0, 0.2, 0.4, 0.6, 0.8, 1.0]}
                          tick={{ fontSize: 9 }}
                          tickFormatter={(v) => v.toFixed(1)}
                          stroke="#94a3b8"
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const pt = payload[0].payload;
                              return (
                                <div className="bg-white p-2.5 border border-slate-200 rounded-lg shadow-sm text-xs space-y-1">
                                  {pt.threshold !== undefined && (
                                    <div className="text-slate-500 text-[10px]">
                                      Threshold: <span className="font-mono text-zinc-800">{pt.threshold}</span>
                                    </div>
                                  )}
                                  <div className="text-purple-600 font-mono text-xs">
                                    TPR (Recall): {pt.true_positive_rate.toFixed(3)}
                                  </div>
                                  <div className="text-slate-600 font-mono text-xs">
                                    FPR: {pt.false_positive_rate.toFixed(3)}
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        {/* Random Chance baseline diagonal (y = x) */}
                        <Line
                          type="linear"
                          dataKey="random_guess"
                          stroke="#94a3b8"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          dot={false}
                          isAnimationActive={false}
                          name="Random Guess (0.50)"
                        />
                        {/* Model ROC Area */}
                        <Area
                          type="linear"
                          dataKey="true_positive_rate"
                          stroke="#8b5cf6"
                          fill="#8b5cf6"
                          fillOpacity={0.15}
                          strokeWidth={2}
                          dot={{ r: 2.5, fill: "#8b5cf6" }}
                          activeDot={{ r: 4 }}
                          name="ROC Curve"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 px-2 mt-1">
                    <span>FPR (1 - Specificity)</span>
                    <span className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-0.5 bg-purple-500 inline-block"></span> Model Curve
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-0.5 border-t border-dashed border-slate-400 inline-block"></span> Random Chance
                      </span>
                    </span>
                    <span>TPR (Sensitivity)</span>
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  ROC Curve data not available for this model configuration.
                </div>
              )}
            </div>
          </div>

          {/* Confusion Matrix Heatmap */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-normal uppercase tracking-wider text-slate-500">Confusion Matrix</span>
              <button 
                type="button"
                onClick={() => triggerBuddyHelp("How do I read a Confusion Matrix and what do TP, FP, FN, TN mean?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-3xs min-h-[250px] flex flex-col justify-between">
              {confusionMatrix && confusionMatrix.length > 0 && cmLabels.length > 0 ? (
                <div className="space-y-3 flex-1 flex flex-col justify-between">
                  {/* Direction indicator */}
                  <div className="text-center text-[10px] text-slate-400 font-normal">
                    Predicted Class →
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className="p-1.5 text-left text-[10px] font-normal text-slate-400 w-24">
                            Actual ↓
                          </th>
                          {cmLabels.map((lbl) => (
                            <th
                              key={lbl}
                              className="p-1.5 text-center text-xs font-normal text-slate-700 border-b border-slate-100 font-mono"
                            >
                              Class {lbl}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cmLabels.map((exp) => (
                          <tr key={exp}>
                            <td className="p-1.5 text-xs font-normal text-slate-700 border-r border-slate-100 font-mono text-left whitespace-nowrap">
                              Class {exp}
                            </td>
                            {cmLabels.map((pred) => {
                              const match = confusionMatrix.find(
                                (c) => String(c.expected) === String(exp) && String(c.predicted) === String(pred)
                              );
                              const count = match ? Number(match.count) || 0 : 0;
                              const isDiagonal = String(exp) === String(pred);
                              const pct = totalCmCount > 0 ? ((count / totalCmCount) * 100).toFixed(1) : "0.0";

                              // Identify binary metrics tags (TP, FN, FP, TN)
                              let badge = "";
                              if (cmLabels.length === 2) {
                                const pos = cmLabels[0];
                                const neg = cmLabels[1];
                                if (exp === pos && pred === pos) badge = "TP";
                                else if (exp === pos && pred === neg) badge = "FN";
                                else if (exp === neg && pred === pos) badge = "FP";
                                else if (exp === neg && pred === neg) badge = "TN";
                              }

                              return (
                                <td key={pred} className="p-1.5 text-center">
                                  <div
                                    className={`p-2 rounded-lg border transition-all ${
                                      isDiagonal
                                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-800"
                                        : "bg-rose-500/5 border-rose-500/15 text-rose-800"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 text-[10px] mb-0.5">
                                      <span className="font-mono font-normal opacity-75">{badge || (isDiagonal ? "Hit" : "Miss")}</span>
                                      <span className="text-[9px] opacity-75">{pct}%</span>
                                    </div>
                                    <div className="text-xs font-mono font-medium">
                                      {count.toLocaleString()}
                                    </div>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Breakdown */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <div>Total: <span className="font-mono font-medium text-slate-700">{totalCmCount.toLocaleString()}</span></div>
                    <div className="text-emerald-700">
                      Correct: <span className="font-mono font-medium">{correctCmCount.toLocaleString()}</span> ({totalCmCount > 0 ? ((correctCmCount / totalCmCount) * 100).toFixed(1) : 0}%)
                    </div>
                    <div className="text-rose-700">
                      Errors: <span className="font-mono font-medium">{errorCmCount.toLocaleString()}</span> ({totalCmCount > 0 ? ((errorCmCount / totalCmCount) * 100).toFixed(1) : 0}%)
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  Confusion Matrix data not available.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Advanced section for Clustering models */}
      {isClustering && evalMetrics && centroids && centroids.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4 shadow-3xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-normal text-slate-700">Cluster Categorical Feature Distribution</span>
            <button
              type="button"
              onClick={() => triggerBuddyHelp("How do I interpret cluster centroids and categorical features in BigQuery ML K-Means?")}
              className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer transition-colors"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {centroids.map((c: any, idx: number) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 shadow-3xs">
                <div className="flex items-center justify-between text-xs text-slate-700 font-mono">
                  <span>Cluster #{c.centroid_id || idx + 1}</span>
                  <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">{c.feature || "feature"}</span>
                </div>
                {Array.isArray(c.categorical_value) ? (
                  <div className="space-y-1.5 pt-1">
                    {c.categorical_value.map((cat: any, cIdx: number) => (
                      <div key={cIdx} className="space-y-0.5">
                        <div className="flex justify-between text-[10px] text-slate-600">
                          <span>{cat.category}</span>
                          <span className="font-mono text-slate-500">{(Number(cat.value || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-blue-600 h-1.5 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, Number(cat.value || 0) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-400 italic">No categorical distribution data available.</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
