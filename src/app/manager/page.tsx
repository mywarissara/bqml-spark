"use client";

import React, { useState, useEffect } from "react";
import { useBq } from "@/context/BqContext";
import { 
  Building2, 
  ArrowLeft, 
  Loader2, 
  CheckCircle, 
  AlertCircle, 
  Copy, 
  Sparkles,
  Code,
  Info,
  Lock,
  Mail
} from "lucide-react";
import Link from "next/link";

interface UseCase {
  id: string;
  name: string;
  desc: string;
  type: "Classification" | "Regression" | "Time Series Forecasting" | "Clustering";
  target: string;
  features: string[];
  tips: string;
}

interface Industry {
  id: string;
  name: string;
  desc: string;
  useCases: UseCase[];
}

const INDUSTRIES: Industry[] = [
  {
    id: "retail",
    name: "Retail Industry",
    desc: "Target customer actions, maximize basket sizes, and accurately forecast products.",
    useCases: [
      {
        id: "customer_segmentation",
        name: "Customer Segmentation",
        desc: "Group customers based on spending patterns, discount preferences, and purchasing frequency.",
        type: "Clustering",
        target: "None (Unsupervised)",
        features: ["recency_days", "frequency_orders", "monetary_spend", "discount_usage_pct", "avg_basket_size"],
        tips: "Use K-Means clustering with options(model_type='KMEANS', num_clusters=4). Make sure to exclude customer_id during training.",
      },
      {
        id: "product_demand",
        name: "Product Demand Forecasting",
        desc: "Predict product sales volume across stores, accounting for holidays, price, and promotions.",
        type: "Regression",
        target: "units_sold",
        features: ["store_id", "product_id", "day_of_week", "is_holiday", "price", "promo_active"],
        tips: "Use option(model_type='LINEAR_REG') or option(model_type='BOOSTED_TREE_REGRESSOR') to predict target units_sold.",
      },
      {
        id: "retail_forecasting",
        name: "Sales Forecasting",
        desc: "Forecast units sold over time using historical timestamp points.",
        type: "Time Series Forecasting",
        target: "units_sold",
        features: ["timestamp"],
        tips: "Use option(model_type='ARIMA_PLUS', time_series_timestamp_col='timestamp', time_series_data_col='units_sold').",
      }
    ]
  },
  {
    id: "fintech",
    name: "Fintech Industry",
    desc: "Combat online fraud and identify loan default candidates using binary modeling.",
    useCases: [
      {
        id: "fraud_detection",
        name: "Credit Card Fraud Detection",
        desc: "Classify incoming credit card transactions as fraudulent or legitimate based on risk scores and travel distances.",
        type: "Classification",
        target: "is_fraud",
        features: ["amount", "distance_from_home", "online_order", "device_risk_score"],
        tips: "Train with option(model_type='LOGISTIC_REG') to compute probabilities. Remember to predict is_fraud (0 or 1).",
      },
      {
        id: "loan_risk",
        name: "Loan Risk Classification",
        desc: "Analyze applicant age, annual income, credit history, and debt ratio to forecast default risks.",
        type: "Classification",
        target: "is_high_risk",
        features: ["applicant_age", "annual_income", "credit_score", "debt_to_income_ratio", "loan_amount"],
        tips: "Use option(model_type='BOOSTED_TREE_CLASSIFIER') to capture complex loan defaults. Target column is is_high_risk.",
      }
    ]
  },
  {
    id: "ecommerce",
    name: "E-Commerce Industry",
    desc: "Predict high-value customer lifetimes and minimize refunds.",
    useCases: [
      {
        id: "customer_ltv",
        name: "Customer Lifetime Value (LTV)",
        desc: "Forecast a customer's total revenue contribution based on engagement metrics and refund rates.",
        type: "Regression",
        target: "ltv_value",
        features: ["months_active", "total_purchases", "refund_count", "average_session_duration"],
        tips: "Train a Regression model like BOOSTED_TREE_REGRESSOR to predict the continuous numeric target ltv_value.",
      }
    ]
  }
];

export default function HackathonManager() {
  const { projectId, datasetName, clientEmail, privateKey, isConnected, setActiveHackathon } = useBq();

  // Authentication State
  const [googleEmail, setGoogleEmail] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authError, setAuthError] = useState("");

  const [selectedIndustry, setSelectedIndustry] = useState<string>("retail");
  const [selectedUseCaseId, setSelectedUseCaseId] = useState<string>("customer_segmentation");
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    trainingTable: string;
    evaluationTable: string;
    accessId: string;
  } | null>(null);

  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Persistence check for creator login session
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedEmail = sessionStorage.getItem("creator_google_email");
      if (savedEmail && savedEmail.endsWith("@google.com")) {
        setGoogleEmail(savedEmail);
        setIsLoggedIn(true);
      }
    }
  }, []);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    
    const email = googleEmail.trim().toLowerCase();
    if (!email) {
      setAuthError("Email address is required.");
      return;
    }

    if (!email.endsWith("@google.com")) {
      setAuthError("Access denied. Only @google.com corporate emails are permitted to create hackathons.");
      return;
    }

    setIsLoggedIn(true);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("creator_google_email", email);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setGoogleEmail("");
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("creator_google_email");
    }
  };

  const activeIndustry = INDUSTRIES.find(ind => ind.id === selectedIndustry);
  const activeUseCase = activeIndustry?.useCases.find(uc => uc.id === selectedUseCaseId) || INDUSTRIES[0].useCases[0];

  const handleGenerateHackathon = async () => {
    if (!isConnected) return;
    setIsLoading(true);
    setError(null);
    setSuccessResult(null);

    try {
      const response = await fetch("/api/bq/rooms/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          datasetName,
          clientEmail,
          privateKey,
          useCase: selectedUseCaseId,
          industry: activeIndustry?.name,
          type: activeUseCase.type,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to create hackathon room.");
      }

      setSuccessResult({
        trainingTable: data.room.trainingTable,
        evaluationTable: data.room.evaluationTable,
        accessId: data.room.accessId,
      });

      // Update shared global state
      setActiveHackathon({
        useCase: selectedUseCaseId,
        trainingTable: data.room.trainingTable,
        evaluationTable: data.room.evaluationTable,
        industry: activeIndustry?.name || "",
        type: activeUseCase.type,
      });
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = (text: string, sectionId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionId);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const getChallengeInstructions = () => {
    if (!successResult) return "";
    return `🏆 BIGQUERY ML HACKATHON CHALLENGE 🏆
----------------------------------------------
Dataset Details:
- Industry: ${activeIndustry?.name}
- Use Case: ${activeUseCase.name} (${activeUseCase.type})
- Target Label: ${activeUseCase.target}
- Features: ${activeUseCase.features.join(", ")}

BigQuery Tables:
- Training Table (Use this to train your model): 
  \`${successResult.trainingTable}\`
- Evaluation Table (Use this to test your model's accuracy): 
  \`${successResult.evaluationTable}\`

Hackathon Room Code:
- Access ID: ${successResult.accessId}
  (Enter this code in the BQML Playground sidebar to connect instantly!)

Participant Guidelines:
1. Build a BQML model using the training table.
2. Run ML.EVALUATE to inspect your training performance.
3. Generate predictions against the evaluation table.
4. Tips: ${activeUseCase.tips}
`;
  };

  const sampleTrainQuery = `CREATE OR REPLACE MODEL \`${projectId}.${datasetName}.hackathon_model\`
OPTIONS(
  model_type='${activeUseCase.type === "Classification" ? "LOGISTIC_REG" : activeUseCase.type === "Regression" ? "LINEAR_REG" : activeUseCase.type === "Time Series Forecasting" ? "ARIMA_PLUS" : "KMEANS"}'${
    activeUseCase.type === "Time Series Forecasting" 
      ? ",\n  time_series_timestamp_col='timestamp',\n  time_series_data_col='units_sold'" 
      : activeUseCase.type !== "Clustering" 
      ? `,\n  input_label_cols=['${activeUseCase.target}']` 
      : ",\n  num_clusters=4"
  }
) AS
SELECT
  *${activeUseCase.type === "Clustering" ? " EXCEPT(customer_id)" : activeUseCase.target === "is_fraud" ? " EXCEPT(transaction_id)" : activeUseCase.target === "units_sold" && activeUseCase.type !== "Time Series Forecasting" ? " EXCEPT(store_id, product_id)" : activeUseCase.target === "ltv_value" ? " EXCEPT(user_id)" : ""}
FROM
  \`${successResult?.trainingTable || `${projectId}.${datasetName}.hackathon_${selectedUseCaseId}_training`}\`;`;

  const samplePredictQuery = activeUseCase.type === "Time Series Forecasting"
    ? `SELECT
  *
FROM
  ML.FORECAST(MODEL \`${projectId}.${datasetName}.hackathon_model\`,
    STRUCT(30 AS horizon)
  );`
    : `SELECT
  *
FROM
  ML.PREDICT(MODEL \`${projectId}.${datasetName}.hackathon_model\`,
    (SELECT * FROM \`${successResult?.evaluationTable || `${projectId}.${datasetName}.hackathon_${selectedUseCaseId}_evaluation`}\`)
  );`;

  // --- Google / Teachable Machine Light Theme styling classes ---
  const headerBg = "bg-white border-b border-gray-200 shadow-sm";
  const mainBg = "bg-[#f8f9fa] text-gray-800 min-h-screen pb-16 font-sans";
  const cardStyle = "bg-white rounded-2xl border border-gray-200/80 p-6 shadow-xs hover:shadow-sm transition-shadow duration-200";
  const buttonPrimary = "bg-[#1a73e8] hover:bg-[#1557b0] text-white text-sm font-semibold rounded-lg px-6 py-2.5 shadow-sm transition-colors duration-150 cursor-pointer disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed";
  const buttonOutline = "border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold rounded-lg px-4 py-2 transition-colors cursor-pointer";
  const badgeStyle = (type: string) => {
    switch (type) {
      case "Classification":
        return "bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-full px-2.5 py-0.5";
      case "Regression":
        return "bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold rounded-full px-2.5 py-0.5";
      case "Time Series Forecasting":
        return "bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold rounded-full px-2.5 py-0.5";
      default:
        return "bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold rounded-full px-2.5 py-0.5";
    }
  };

  return (
    <div className={mainBg}>
      {/* Header */}
      <header className={`sticky top-0 z-40 ${headerBg}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="rounded-lg bg-gray-100 hover:bg-gray-200 p-2 text-gray-500 hover:text-gray-800 transition-colors">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-md font-bold tracking-tight text-gray-900 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1a73e8] text-white font-mono text-xs">G</span>
                Hackathon Creator Hub
              </h1>
              <p className="text-4xs font-bold uppercase tracking-wider text-gray-400 font-mono">
                Teachable Machine Style Setup
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isLoggedIn && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 font-mono hidden md:inline">{googleEmail}</span>
                <button onClick={handleLogout} className="text-xs text-red-500 hover:text-red-700 hover:underline cursor-pointer">
                  Sign Out
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${isConnected ? "bg-[#34a853] shadow-sm" : "bg-gray-300"}`} />
              <span className="text-xs font-semibold text-gray-600">
                {isConnected ? "BQ Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Grid or Login */}
      {!isLoggedIn ? (
        <div className="flex flex-col items-center justify-center pt-24 px-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="rounded-full bg-[#1a73e8]/10 p-4 text-[#1a73e8]">
                <Lock className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Google Creator Authentication</h2>
              <p className="text-xs text-gray-500 max-w-[280px]">
                Access to the Hackathon Creator Hub is restricted to corporate <span className="font-semibold text-gray-700">@google.com</span> accounts.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="mt-8 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  Google Email Address
                </label>
                <input
                  type="email"
                  placeholder="username@google.com"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-[#1a73e8] focus:ring-1 focus:ring-[#1a73e8] transition-colors"
                />
              </div>

              {authError && (
                <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-red-700 text-2xs leading-normal">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full flex justify-center items-center gap-2 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] py-2.5 text-sm font-semibold text-white cursor-pointer shadow-xs transition-colors"
              >
                Sign In with Google
              </button>
            </form>
          </div>
        </div>
      ) : (
        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Side: selectors */}
          <div className="lg:col-span-5 space-y-6">
            {/* Choose Industry */}
            <div className={cardStyle}>
              <h2 className="text-md font-bold text-gray-900 flex items-center gap-2 mb-1.5">
                <Building2 className="h-5 w-5 text-[#1a73e8]" />
                1. Target Industry
              </h2>
              <p className="text-2xs text-gray-500 mb-4 leading-relaxed">
                Choose the vertical. This determines the use cases and datasets generated.
              </p>

              <div className="space-y-2">
                {INDUSTRIES.map((ind) => (
                  <button
                    key={ind.id}
                    onClick={() => {
                      setSelectedIndustry(ind.id);
                      setSelectedUseCaseId(ind.useCases[0].id);
                      setSuccessResult(null);
                      setError(null);
                    }}
                    className={`w-full flex flex-col rounded-xl border p-4 text-left cursor-pointer transition-all ${
                      selectedIndustry === ind.id
                        ? "border-[#1a73e8] bg-[#1a73e8]/5"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    <span className="text-sm font-bold text-gray-900">{ind.name}</span>
                    <span className="text-3xs text-gray-500 mt-1 leading-relaxed">{ind.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Choose Usecase */}
            {activeIndustry && (
              <div className={cardStyle}>
                <h2 className="text-md font-bold text-gray-900 mb-1.5">2. Use Case Selection</h2>
                <p className="text-2xs text-gray-500 mb-4">
                  Select a hackathon topic. Each use case deploys matching Training and Test datasets.
                </p>

                <div className="space-y-2">
                  {activeIndustry.useCases.map((uc) => (
                    <button
                      key={uc.id}
                      onClick={() => {
                        setSelectedUseCaseId(uc.id);
                        setSuccessResult(null);
                        setError(null);
                      }}
                      className={`w-full flex flex-col rounded-xl border p-4 text-left cursor-pointer transition-all ${
                        selectedUseCaseId === uc.id
                          ? "border-[#1a73e8] bg-[#1a73e8]/5"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span className="text-sm font-bold text-gray-900">{uc.name}</span>
                        <span className={badgeStyle(uc.type)}>
                          {uc.type}
                        </span>
                      </div>
                      <span className="text-3xs text-gray-500 mt-1 leading-relaxed">{uc.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Submit Block */}
            <div>
              <button
                onClick={handleGenerateHackathon}
                disabled={isLoading}
                className={`${buttonPrimary} w-full py-4 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deploying Challenge Datasets...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Deploy Hackathon Datasets
                  </>
                )}
              </button>

              <div className="mt-3 text-center">
                <span className="text-[10px] text-gray-500 font-medium">
                  {isConnected 
                    ? `✓ Authenticated: Deploys tables directly to BigQuery dataset '${datasetName}'` 
                    : "ℹ No GCP Credentials: Running in Teachable Machine Simulated Mode"}
                </span>
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
                  <div>
                    <p className="font-bold">Generation Failed</p>
                    <p className="mt-0.5 text-gray-500 leading-normal">{error}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Deployment instructions & Copyable elements */}
          <div className="lg:col-span-7 space-y-6">
            {successResult ? (
              <div className="space-y-6 animate-fade-in">
                {/* Status card */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 flex gap-4 items-start shadow-xs">
                  <div className="rounded-full bg-emerald-100 p-3 text-emerald-600">
                    <CheckCircle className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-gray-900">Datasets Deployed & Hackathon Room Active!</h3>
                    <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 font-mono border border-emerald-200 px-3 py-1 rounded-lg text-sm font-extrabold select-all">
                      Access ID: {successResult.accessId}
                    </div>
                    <p className="text-2xs text-gray-500 mt-1.5 leading-normal">
                      Share the Access ID code with your participants. When entered on the main BQML Playground sidebar, it locks their configuration and connects them to the tables.
                    </p>
                  </div>
                </div>

                {/* Challenge card */}
                <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5 shadow-xs">
                  <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                    <span className="text-xs font-bold text-gray-800 tracking-wide uppercase flex items-center gap-1.5">
                      <Info className="h-4.5 w-4.5 text-[#1a73e8]" />
                      Participant Guide Card
                    </span>
                    <button
                      onClick={() => handleCopyText(getChallengeInstructions(), "card")}
                      className={buttonOutline}
                    >
                      {copiedSection === "card" ? "Copied!" : "Copy Instructions"}
                    </button>
                  </div>

                  <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 font-mono text-3xs text-gray-600 leading-relaxed whitespace-pre-wrap select-all max-h-56 overflow-auto scrollbar-thin">
                    {getChallengeInstructions()}
                  </div>

                  {/* Schema fields mapping */}
                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-gray-500 block">Dataset Columns Schema</span>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {activeUseCase.features.map(feat => (
                        <div key={feat} className="rounded-lg bg-gray-50 p-2 border border-gray-200 font-mono">
                          <span className="text-[10px] text-gray-400 block">Feature</span>
                          <span className="text-xs text-gray-700 font-bold">{feat}</span>
                        </div>
                      ))}
                      {activeUseCase.target !== "None (Unsupervised)" && (
                        <div className="rounded-lg bg-amber-50 p-2 border border-amber-200 font-mono">
                          <span className="text-[10px] text-amber-600 block">Target Label</span>
                          <span className="text-xs text-amber-700 font-bold">{activeUseCase.target}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Code snippets */}
                  <div className="space-y-4 pt-4 border-t border-gray-100">
                    <span className="text-2xs font-bold uppercase tracking-wider text-gray-500 block flex items-center gap-1">
                      <Code className="h-3.5 w-3.5 text-[#1a73e8]" />
                      Sample Participant SQL Queries
                    </span>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-3xs font-mono text-gray-400">
                        <span>Compile Model in BigQuery ML</span>
                        <button 
                          onClick={() => handleCopyText(sampleTrainQuery, "train")} 
                          className="text-[#1a73e8] hover:underline"
                        >
                          {copiedSection === "train" ? "Copied!" : "Copy"}
                        </button>
                      </div>
                      <pre className="text-sm font-mono text-gray-600 p-4 bg-gray-50 border border-gray-200 rounded-xl overflow-x-auto select-all leading-normal max-h-40 scrollbar-thin">
                        <code>{sampleTrainQuery}</code>
                      </pre>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-3xs font-mono text-gray-400">
                        <span>Predict/Evaluate Test Set</span>
                        <button 
                          onClick={() => handleCopyText(samplePredictQuery, "predict")} 
                          className="text-[#1a73e8] hover:underline"
                        >
                          {copiedSection === "predict" ? "Copied!" : "Copy"}
                        </button>
                      </div>
                      <pre className="text-sm font-mono text-gray-600 p-4 bg-gray-50 border border-gray-200 rounded-xl overflow-x-auto select-all leading-normal">
                        <code>{samplePredictQuery}</code>
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center flex flex-col items-center justify-center min-h-[450px] shadow-xs">
                <Info className="h-8 w-8 text-gray-300 mb-3 animate-pulse" />
                <h3 className="text-sm font-bold text-gray-700">Ready to Deploy</h3>
                <p className="text-xs text-gray-500 mt-1 max-w-sm leading-normal">
                  Select your target industry on the left, pick the hackathon topic, and click 
                  "Deploy Hackathon Datasets". The portal will generate training and evaluation datasets in your dataset explorer.
                </p>
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
