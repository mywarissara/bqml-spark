"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export type ModelType =
  | "LINEAR_REG"
  | "LOGISTIC_REG"
  | "KMEANS"
  | "BOOSTED_TREE_CLASSIFIER"
  | "BOOSTED_TREE_REGRESSOR"
  | "ARIMA_PLUS";

export interface Hyperparameters {
  maxIterations: number;
  l1Reg?: number;
  l2Reg?: number;
  numClusters?: number;
  distanceType?: "EUCLIDEAN" | "COSINE";
  maxDepth?: number;
  numParallelTree?: number;
}

export interface TableColumn {
  name: string;
  type: string;
}

export interface PreviewData {
  columns: TableColumn[];
  rows: any[];
}

export interface BqContextType {
  // Connection Config
  projectId: string;
  datasetName: string;
  clientEmail: string;
  privateKey: string;
  isConnected: boolean;
  setProjectId: (v: string) => void;
  setDatasetName: (v: string) => void;
  setClientEmail: (v: string) => void;
  setPrivateKey: (v: string) => void;
  setIsConnected: (v: boolean) => void;
  testConnection: () => Promise<boolean>;

  // Data Selection
  activeTab: "sample" | "custom" | "csv";
  setActiveTab: (v: "sample" | "custom" | "csv") => void;
  sampleType: string;
  setSampleType: (v: string) => void;
  customTableId: string;
  setCustomTableId: (v: string) => void;
  previewData: PreviewData | null;
  setPreviewData: (v: PreviewData | null) => void;
  csvFileName: string | null;
  setCsvFileName: (v: string | null) => void;
  activeTableId: string; // The table BQML will train on
  setActiveTableId: (v: string) => void;
  
  // Model Setup
  modelName: string;
  setModelName: (v: string) => void;
  modelType: ModelType;
  setModelType: (v: ModelType) => void;
  targetLabel: string;
  setTargetLabel: (v: string) => void;
  selectedFeatures: string[];
  setSelectedFeatures: (v: string[]) => void;
  hyperparameters: Hyperparameters;
  setHyperparameters: (v: Hyperparameters) => void;
  sqlPreview: string;

  // Training
  isTraining: boolean;
  trainingLogs: string[];
  addTrainingLog: (log: string) => void;
  clearTrainingLogs: () => void;
  trainingError: string | null;
  startTraining: () => Promise<void>;
  runEvaluation: () => Promise<void>;
  isEvaluating: boolean;

  // Metrics
  evalMetrics: any | null;
  trainingInfo: any[] | null;
  rocCurve: any[] | null;
  confusionMatrix: any[] | null;
  centroids: any[] | null;
  clearMetrics: () => void;

  activeHackathon: {
    useCase: string;
    trainingTable: string;
    evaluationTable: string;
    industry: string;
    type: string;
  } | null;
  setActiveHackathon: (v: any) => void;

  accessId: string | null;
  joinRoomError: string | null;
  joinHackathonRoom: (code: string) => Promise<boolean>;
  leaveHackathonRoom: () => void;

  // Gemini Buddy State
  geminiApiKey: string;
  saveGeminiApiKey: (key: string) => void;
  isBuddyOpen: boolean;
  setIsBuddyOpen: (open: boolean) => void;
  buddyPreQuery: string | null;
  setBuddyPreQuery: (query: string | null) => void;

  // Persisted Test Prediction States
  customInputs: Record<string, string>;
  setCustomInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  singleResult: any;
  setSingleResult: (v: any) => void;
  singleSqlUsed: string;
  setSingleSqlUsed: (v: string) => void;
  trainedFeatures: string[];
  setTrainedFeatures: (features: string[]) => void;
  theme: "light" | "dark" | "minimal";
  setTheme: (t: "light" | "dark" | "minimal") => void;
}

const BqContext = createContext<BqContextType | undefined>(undefined);

export const BqProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [projectId, setProjectId] = useState("");
  const [datasetName, rawSetDatasetName] = useState("");
  const [theme, setTheme] = useState<"light" | "dark" | "minimal">("light");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("bq-playground-theme") as any;
      if (saved) {
        setTheme(saved);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("bq-playground-theme", theme);
      const root = document.documentElement;
      root.classList.remove("theme-light", "theme-dark", "theme-minimal");
      root.classList.add(`theme-${theme}`);
    }
  }, [theme]);
  
  const setDatasetName = (val: string) => {
    const clean = val.includes(".") ? val.split(".").pop() || "" : val;
    rawSetDatasetName(clean.trim());
  };

  const [clientEmail, setClientEmail] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [isConnected, setIsConnected] = useState(false);

  const [activeTab, setActiveTab] = useState<"sample" | "custom" | "csv">("sample");
  const [sampleType, setSampleType] = useState<string>("equity_price");
  const [customTableId, setCustomTableId] = useState("");
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [activeTableId, setActiveTableId] = useState("");

  // Persisted Predict States
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [singleResult, setSingleResult] = useState<any>(null);
  const [singleSqlUsed, setSingleSqlUsed] = useState("");

  const [activeHackathon, setActiveHackathonState] = useState<any>(null);
  const [accessId, setAccessId] = useState<string | null>(null);
  const [joinRoomError, setJoinRoomError] = useState<string | null>(null);

  // Gemini Buddy States
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [isBuddyOpen, setIsBuddyOpen] = useState(false);
  const [buddyPreQuery, setBuddyPreQuery] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("bqml_gemini_api_key");
      if (savedKey) {
        setGeminiApiKey(savedKey);
      }
    }
  }, []);

  const saveGeminiApiKey = (val: string) => {
    setGeminiApiKey(val);
    if (typeof window !== "undefined") {
      localStorage.setItem("bqml_gemini_api_key", val);
    }
  };

  // Sync active hackathon metadata with localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("bqml_active_hackathon");
      if (saved) {
        try {
          setActiveHackathonState(JSON.parse(saved));
        } catch (e) {
          console.warn("Failed to load saved hackathon", e);
        }
      }
    }
  }, []);

  const setActiveHackathon = (val: any) => {
    setActiveHackathonState(val);
    if (typeof window !== "undefined") {
      if (val) {
        localStorage.setItem("bqml_active_hackathon", JSON.stringify(val));
      } else {
        localStorage.removeItem("bqml_active_hackathon");
      }
    }
  };

  const fetchRoomDetails = async (code: string): Promise<boolean> => {
    try {
      const response = await fetch("/api/bq/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessId: code }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        const { room } = data;
        setProjectId(room.projectId);
        rawSetDatasetName(room.datasetName);
        setClientEmail(room.clientEmail);
        setPrivateKey(room.privateKey);
        setIsConnected(true);
        setActiveTableId(room.trainingTable);
        setAccessId(room.accessId);
        
        setActiveHackathon({
          useCase: room.useCase,
          trainingTable: room.trainingTable,
          evaluationTable: room.evaluationTable,
          industry: room.industry,
          type: room.type,
        });

        // Set suitable defaults for features and target based on hackathon useCase
        if (room.useCase === "fraud_detection") {
          setTargetLabel("is_fraud");
          setModelType("LOGISTIC_REG");
          setSelectedFeatures(["amount", "distance_from_home", "online_order", "device_risk_score"]);
        } else if (room.useCase === "customer_segmentation") {
          setTargetLabel("");
          setModelType("KMEANS");
          setSelectedFeatures(["recency_days", "frequency_orders", "monetary_spend", "discount_usage_pct", "avg_basket_size"]);
        } else if (room.useCase === "product_demand") {
          setTargetLabel("units_sold");
          setModelType("LINEAR_REG");
          setSelectedFeatures(["store_id", "product_id", "day_of_week", "is_holiday", "price", "promo_active"]);
        } else if (room.useCase === "retail_forecasting") {
          setTargetLabel("units_sold");
          setModelType("ARIMA_PLUS");
          setSelectedFeatures(["timestamp"]);
        } else if (room.useCase === "loan_risk") {
          setTargetLabel("is_high_risk");
          setModelType("LOGISTIC_REG");
          setSelectedFeatures(["applicant_age", "annual_income", "credit_score", "debt_to_income_ratio", "loan_amount"]);
        } else if (room.useCase === "customer_ltv") {
          setTargetLabel("ltv_value");
          setModelType("LINEAR_REG");
          setSelectedFeatures(["months_active", "total_purchases", "refund_count", "average_session_duration"]);
        }

        // Fetch preview automatically
        try {
          const prevRes = await fetch("/api/bq/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              projectId: room.projectId,
              datasetName: room.datasetName,
              clientEmail: room.clientEmail,
              privateKey: room.privateKey,
              tableId: room.trainingTable,
            }),
          });
          const prevData = await prevRes.json();
          if (prevRes.ok && prevData.success) {
            setPreviewData({
              columns: prevData.columns,
              rows: prevData.rows,
            });
          }
        } catch (e) {
          console.warn("Could not load preview", e);
        }

        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Sync participant room code with localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedCode = localStorage.getItem("bqml_participant_access_id");
      if (savedCode) {
        fetchRoomDetails(savedCode);
      }
    }
  }, []);

  const joinHackathonRoom = async (code: string): Promise<boolean> => {
    setJoinRoomError(null);
    const success = await fetchRoomDetails(code);
    if (success) {
      if (typeof window !== "undefined") {
        localStorage.setItem("bqml_participant_access_id", code.toUpperCase());
      }
      return true;
    } else {
      setJoinRoomError("Invalid Room Code. Please double check with the creator.");
      return false;
    }
  };

  const leaveHackathonRoom = () => {
    setAccessId(null);
    setProjectId("");
    rawSetDatasetName("");
    setClientEmail("");
    setPrivateKey("");
    setIsConnected(false);
    setActiveTableId("");
    setActiveHackathon(null);
    setPreviewData(null);
    setTargetLabel("");
    setSelectedFeatures([]);
    if (typeof window !== "undefined") {
      localStorage.removeItem("bqml_participant_access_id");
    }
  };

  const [modelName, setModelName] = useState("bqml_playground_model");
  const [modelType, setModelType] = useState<ModelType>("LOGISTIC_REG");
  const [targetLabel, setTargetLabel] = useState("");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [trainedFeatures, setTrainedFeatures] = useState<string[]>([]);
  const [hyperparameters, setHyperparameters] = useState<Hyperparameters>({
    maxIterations: 15,
    l1Reg: 0.1,
    l2Reg: 0.1,
    numClusters: 3,
    distanceType: "EUCLIDEAN",
    maxDepth: 5,
    numParallelTree: 1,
  });

  const [isTraining, setIsTraining] = useState(false);
  const [trainingLogs, setTrainingLogs] = useState<string[]>([]);
  const [trainingError, setTrainingError] = useState<string | null>(null);

  const [evalMetrics, setEvalMetrics] = useState<any | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [trainingInfo, setTrainingInfo] = useState<any[] | null>(null);
  const [rocCurve, setRocCurve] = useState<any[] | null>(null);
  const [confusionMatrix, setConfusionMatrix] = useState<any[] | null>(null);
  const [centroids, setCentroids] = useState<any[] | null>(null);

  // Generate SQL dynamically when options change
  const [sqlPreview, setSqlPreview] = useState("");

  useEffect(() => {
    // Generate syntax
    const options: string[] = [];
    options.push(`model_type='${modelType}'`);
    
    // Don't append input_label_cols for KMEANS (unsupervised) or ARIMA_PLUS (time series)
    if (modelType !== "KMEANS" && modelType !== "ARIMA_PLUS" && targetLabel) {
      options.push(`input_label_cols=['${targetLabel}']`);
    }

    if (hyperparameters.maxIterations !== undefined && modelType !== "ARIMA_PLUS") {
      options.push(`max_iterations=${hyperparameters.maxIterations}`);
    }

    if (modelType === "LINEAR_REG" || modelType === "LOGISTIC_REG") {
      if (hyperparameters.l1Reg !== undefined) options.push(`l1_reg=${hyperparameters.l1Reg}`);
      if (hyperparameters.l2Reg !== undefined) options.push(`l2_reg=${hyperparameters.l2Reg}`);
    }

    if (modelType === "ARIMA_PLUS") {
      options.push(`time_series_timestamp_col='timestamp'`);
      options.push(`time_series_data_col='${targetLabel || "units_sold"}'`);
    }

    if (modelType === "KMEANS") {
      if (hyperparameters.numClusters !== undefined) options.push(`num_clusters=${hyperparameters.numClusters}`);
      if (hyperparameters.distanceType) options.push(`distance_type='${hyperparameters.distanceType}'`);
    }

    if (modelType === "BOOSTED_TREE_CLASSIFIER" || modelType === "BOOSTED_TREE_REGRESSOR") {
      if (hyperparameters.maxDepth !== undefined) options.push(`max_tree_depth=${hyperparameters.maxDepth}`);
      if (hyperparameters.numParallelTree !== undefined) options.push(`num_parallel_tree=${hyperparameters.numParallelTree}`);
    }

    const selectCols = selectedFeatures.length > 0 
      ? [targetLabel, ...selectedFeatures].filter(Boolean).map(c => `\`${c}\``).join(", ")
      : "*";

    const query = `CREATE OR REPLACE MODEL \`${projectId || "project"}.${datasetName || "dataset"}.${modelName}\`
OPTIONS(
  ${options.join(",\n  ")}
) AS
SELECT
  ${selectCols}
FROM
  \`${activeTableId || "project.dataset.table"}\`;`;

    setSqlPreview(query);
  }, [
    projectId,
    datasetName,
    activeTableId,
    modelName,
    modelType,
    targetLabel,
    selectedFeatures,
    hyperparameters,
  ]);

  const addTrainingLog = (log: string) => {
    setTrainingLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${log}`]);
  };

  const clearTrainingLogs = () => setTrainingLogs([]);
  
  const clearMetrics = () => {
    setEvalMetrics(null);
    setTrainingInfo(null);
    setRocCurve(null);
    setConfusionMatrix(null);
    setCentroids(null);
  };

  // Connection validation
  const testConnection = async (): Promise<boolean> => {
    if (!projectId || !datasetName || !clientEmail || !privateKey) {
      return false;
    }
    try {
      const response = await fetch("/api/bq/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, datasetName, clientEmail, privateKey }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setIsConnected(true);
        return true;
      }
      setIsConnected(false);
      return false;
    } catch {
      setIsConnected(false);
      return false;
    }
  };

  // Training launcher
  const startTraining = async () => {
    if (!isConnected) {
      setTrainingError("Please connect to BigQuery first.");
      return;
    }

    setIsTraining(true);
    setTrainingError(null);
    clearTrainingLogs();
    clearMetrics();
    
    addTrainingLog("Initializing BigQuery ML model training job...");
    addTrainingLog(`Model type: ${modelType}`);
    addTrainingLog(`Target Label: ${targetLabel || "None (Clustering)"}`);
    addTrainingLog("Sending query request to server...");

    try {
      const response = await fetch("/api/bq/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          modelName,
          sql: sqlPreview,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to train model");
      }

      addTrainingLog(`BigQuery Job ID: ${data.jobId || "N/A"}`);
      addTrainingLog("Model trained successfully in BigQuery!");
      addTrainingLog("Fetching evaluation metrics and training metadata...");

      // Fetch metrics after training completes
      const evalResponse = await fetch("/api/bq/eval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          modelName,
          modelType,
        }),
      });

      const evalData = await evalResponse.json();
      if (!evalResponse.ok || !evalData.success) {
        throw new Error(evalData.error || "Failed to retrieve evaluation metrics");
      }

      setEvalMetrics(evalData.metrics);
      setTrainingInfo(evalData.trainingInfo);
      setRocCurve(evalData.rocCurve);
      setConfusionMatrix(evalData.confusionMatrix);
      setCentroids(evalData.centroids || null);

      const effectiveTrained = (data.trainedFeatures && data.trainedFeatures.length > 0)
        ? data.trainedFeatures
        : (evalData.trainedFeatures && evalData.trainedFeatures.length > 0)
        ? evalData.trainedFeatures
        : selectedFeatures.length > 0
        ? selectedFeatures.filter(f => f !== targetLabel)
        : previewData?.columns
        ? previewData.columns.map(c => c.name).filter(c => c !== targetLabel)
        : [];

      if (effectiveTrained.length > 0) {
        setTrainedFeatures(effectiveTrained);
        setSelectedFeatures(effectiveTrained);

        // Sync testing inputs with the freshly trained dataset row 0
        if (previewData?.rows?.[0]) {
          const row0 = previewData.rows[0];
          const freshInputs: Record<string, string> = {};
          effectiveTrained.forEach((feat: string) => {
            if (row0[feat] !== undefined && row0[feat] !== null) {
              freshInputs[feat] = String(row0[feat]);
            } else {
              const col = previewData?.columns?.find((c) => c.name === feat);
              freshInputs[feat] = col?.type === "INT64" || col?.type === "FLOAT64" ? "0" : "sample";
            }
          });
          setCustomInputs(freshInputs);
        }
      }

      setSingleResult(null);
      setSingleSqlUsed("");

      addTrainingLog("Training metadata loaded successfully.");
      addTrainingLog("Metrics and visualization charts updated!");
    } catch (err: any) {
      setTrainingError(err.message || "An unexpected error occurred during training.");
      addTrainingLog(`Error: ${err.message || "Training job failed"}`);
    } finally {
      setIsTraining(false);
    }
  };

  const runEvaluation = async () => {
    setIsEvaluating(true);
    addTrainingLog("Executing BigQuery ML model evaluation job...");
    try {
      const evalResponse = await fetch("/api/bq/eval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          modelName: modelName || "bqml_model",
          modelType: modelType || "LINEAR_REG",
        }),
      });

      const evalData = await evalResponse.json();
      if (!evalResponse.ok || !evalData.success) {
        throw new Error(evalData.error || "Failed to retrieve evaluation metrics");
      }

      setEvalMetrics(evalData.metrics);
      setTrainingInfo(evalData.trainingInfo);
      setRocCurve(evalData.rocCurve);
      setConfusionMatrix(evalData.confusionMatrix);
      setCentroids(evalData.centroids || null);

      if (evalData.trainedFeatures && evalData.trainedFeatures.length > 0) {
        setTrainedFeatures(evalData.trainedFeatures);
        setSelectedFeatures(evalData.trainedFeatures);
      }

      addTrainingLog("Evaluation metrics loaded successfully!");
    } catch (err: any) {
      console.error("Evaluation Error:", err);
      addTrainingLog(`Evaluation Error: ${err.message || "Failed to evaluate model"}`);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <BqContext.Provider
      value={{
        projectId,
        datasetName,
        clientEmail,
        privateKey,
        isConnected,
        setProjectId,
        setDatasetName,
        setClientEmail,
        setPrivateKey,
        setIsConnected,
        testConnection,

        activeTab,
        setActiveTab,
        sampleType,
        setSampleType,
        customTableId,
        setCustomTableId,
        previewData,
        setPreviewData,
        csvFileName,
        setCsvFileName,
        activeTableId,
        setActiveTableId,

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

        isTraining,
        trainingLogs,
        addTrainingLog,
        clearTrainingLogs,
        trainingError,
        startTraining,
        runEvaluation,
        isEvaluating,

        evalMetrics,
        trainingInfo,
        rocCurve,
        confusionMatrix,
        centroids,
        clearMetrics,

        activeHackathon,
        setActiveHackathon,

        accessId,
        joinRoomError,
        joinHackathonRoom,
        leaveHackathonRoom,

        geminiApiKey,
        saveGeminiApiKey,
        isBuddyOpen,
        setIsBuddyOpen,
        buddyPreQuery,
        setBuddyPreQuery,

        customInputs,
        setCustomInputs,
        singleResult,
        setSingleResult,
        singleSqlUsed,
        setSingleSqlUsed,
        trainedFeatures,
        setTrainedFeatures,
        theme,
        setTheme,
      }}
    >
      {children}
    </BqContext.Provider>
  );
};

export const useBq = () => {
  const context = useContext(BqContext);
  if (!context) {
    throw new Error("useBq must be used within a BqProvider");
  }
  return context;
};
