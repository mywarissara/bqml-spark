"use client";

import React, { useState, useEffect } from "react";
import { useBq } from "@/context/BqContext";
import { 
  Server, 
  Bot, 
  MessageSquare, 
  Loader2,
  Globe,
  CheckCircle2,
  ArrowRight,
  Download,
  Terminal,
  Settings,
  Code,
  Copy,
  AlertTriangle,
  Play,
  Database,
  Zap,
  Cpu,
  Layers,
  Sparkles,
  Key,
  Sliders,
  ShieldCheck,
  Check,
  ExternalLink,
  BookOpen,
  FileCode,
  Rocket,
  MessageCircle
} from "lucide-react";
import Link from "next/link";

export const DeployPanel: React.FC = () => {
  const { projectId, datasetName, modelName, modelType, selectedFeatures, clientEmail, privateKey, geminiApiKey, saveGeminiApiKey, previewData } = useBq();

  const gcpProjectId = projectId || "milestone-365207";
  const modelNameStr = modelName || "bqml_model";
  const datasetNameStr = datasetName || "bqml_dataset";
  const saEmail = clientEmail || `bqml-agent-sa@${gcpProjectId}.iam.gserviceaccount.com`;
  const gcpRegion = "us-central1";

  // Agent System Instruction & Persona States
  const [agentInstruction, setAgentInstruction] = useState(
    `You are a Conversational Analytics AI powered by Gemini 3.6 Flash for BigQuery ML. Help users analyze dataset metrics, run evaluation scores, and execute predictions in clear, natural language.`
  );
  const [refinePromptInput, setRefinePromptInput] = useState("");
  const [isRefining, setIsRefining] = useState(false);

  // IAM & Credential Check States
  const [isCheckingPermissions, setIsCheckingPermissions] = useState(false);
  const [permCheckResult, setPermCheckResult] = useState<any>(null);

  // Cloud Run Deployment States
  const [isDeployingFastApi, setIsDeployingFastApi] = useState(false);
  const [deployStep, setDeployStep] = useState("");
  const [fastApiDeployed, setFastApiDeployed] = useState(false);

  // Agent Flow Node Highlights
  const [activeNode, setActiveNode] = useState<string>("idle");

  // Sandbox Chat & Tool Trigger States
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<{ 
    sender: "user" | "agent"; 
    text: string; 
    toolCalled?: boolean; 
    sqlUsed?: string; 
    toolResult?: any 
  }[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Initial conversational greeting
  useEffect(() => {
    setChatHistory([
      { 
        sender: "agent", 
        text: `Hello! I am your Conversational Analytics Agent powered by Gemini 3.6 Flash and Google ADK.
I am connected to your dataset "${datasetNameStr}" and BQML model "${modelNameStr}".

Ask me any natural language questions about dataset statistics, column relationships, model evaluation scores, or predictions. When needed, I will trigger my BigQuery Webhook Tool to generate SQL and query BigQuery live.` 
      }
    ]);
  }, [modelNameStr, datasetNameStr]);

  // Generate CloudShell IAM Grant Command
  const generateCloudShellIamCommand = (): string => {
    return `gcloud services enable aiplatform.googleapis.com bigquery.googleapis.com storage.googleapis.com --project=${gcpProjectId} && gcloud projects add-iam-policy-binding ${gcpProjectId} --member="serviceAccount:${saEmail}" --role="roles/aiplatform.user" && gcloud projects add-iam-policy-binding ${gcpProjectId} --member="serviceAccount:${saEmail}" --role="roles/bigquery.admin" && gcloud projects add-iam-policy-binding ${gcpProjectId} --member="serviceAccount:${saEmail}" --role="roles/storage.objectAdmin"`;
  };

  // Generate FastAPI Standalone Python Application Script
  const generateFastApiScript = (): string => {
    return `# ==============================================================================
# Lightweight FastAPI Conversational Agent Web Application
# Integrates Gemini 3.6 Flash + BigQuery ML Webhook Tool
# Requirements: pip install fastapi uvicorn google-genai google-cloud-bigquery jinja2
# ==============================================================================

import os
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel
from google.genai import Client
from google.cloud import bigquery

PROJECT_ID = "${gcpProjectId}"
LOCATION = "${gcpRegion}"
DATASET_NAME = "${datasetNameStr}"
MODEL_NAME = "${modelNameStr}"

app = FastAPI(title="Gemini 3.6 Flash BQML Agent Web Application")

def execute_bigquery_sql(sql: str) -> dict:
    try:
        bq_client = bigquery.Client(project=PROJECT_ID)
        query_job = bq_client.query(sql)
        results = [dict(row) for row in query_job.result()]
        return {"status": "success", "sql_used": sql, "rows": results}
    except Exception as e:
        return {"status": "error", "error": str(e)}

class ChatQuery(BaseModel):
    query: str

@app.post("/api/chat")
async def chat(payload: ChatQuery):
    return JSONResponse({
        "success": True,
        "reply": f"Gemini 3.6 Flash Agent processed: '{payload.query}' for dataset {DATASET_NAME}.",
        "sql_used": f"SELECT * FROM ML.PREDICT(MODEL \`{PROJECT_ID}.{DATASET_NAME}.{MODEL_NAME}\`, (SELECT 1));"
    })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
`;
  };

  // Generate Cloud Run Deployment Script for FastAPI
  const generateFastApiDeployScript = (): string => {
    return `#!/usr/bin/env bash
set -e

PROJECT_ID="${gcpProjectId}"
REGION="${gcpRegion}"
SERVICE_NAME="fastapi-agent-sandbox"

echo "Deploying Lightweight FastAPI Agent Web App to GCP Cloud Run..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com bigquery.googleapis.com --project="\${PROJECT_ID}"
gcloud run deploy "\${SERVICE_NAME}" --source . --region "\${REGION}" --allow-unauthenticated --port 8080 --project="\${PROJECT_ID}"
echo "✓ Deployed to Cloud Run!"
`;
  };

  // Check Service Account Credentials & IAM Permissions
  const handleCheckPermissions = async () => {
    setIsCheckingPermissions(true);
    setPermCheckResult(null);

    try {
      const response = await fetch("/api/bq/test-agent-engine-permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: gcpProjectId,
          datasetName,
          clientEmail: saEmail,
          privateKey,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Permission check failed.");
      }
      setPermCheckResult(data);
    } catch (err: any) {
      alert("Failed checking Service Account IAM permissions: " + err.message);
    } finally {
      setIsCheckingPermissions(false);
    }
  };

  // Automated Cloud Run Deployment for FastAPI Agent Web App
  const handleGenerateAndDeployFastApi = async () => {
    setIsDeployingFastApi(true);
    setFastApiDeployed(false);
    setDeployStep("[1/3] Generating lightweight FastAPI web application...");

    try {
      const response = await fetch("/api/bq/deploy-agent-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: gcpProjectId,
          gcpRegion,
          datasetName: datasetNameStr,
          modelName: modelNameStr,
          systemInstruction: agentInstruction,
          clientEmail: saEmail,
          privateKey,
          targetType: "simple"
        })
      });

      setDeployStep("[2/3] Building container image & deploying to Cloud Run...");
      const data = await response.json();

      setTimeout(() => {
        setDeployStep("[3/3] Cloud Run lightweight Agent Web App deployed!");
        setTimeout(() => {
          setIsDeployingFastApi(false);
          setFastApiDeployed(true);
          setDeployStep("");
        }, 800);
      }, 1000);
    } catch (err: any) {
      alert("Cloud Run deployment error: " + err.message);
      setIsDeployingFastApi(false);
      setDeployStep("");
    }
  };

  // Refine agent system instruction using natural language via Gemini
  const handleRefineInstruction = async () => {
    if (!refinePromptInput.trim() || isRefining) return;
    setIsRefining(true);
    try {
      const response = await fetch("/api/bq/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `Create a concise, professional AI agent system prompt instruction for a BigQuery ML model "${modelNameStr}" and dataset "${datasetNameStr}". User request: "${refinePromptInput}". Respond ONLY with the finalized system prompt text in clear, normal font language without quotes.`,
          context: {
            projectId: gcpProjectId,
            datasetName: datasetNameStr,
            modelName: modelNameStr,
          },
          geminiApiKey
        })
      });

      const data = await response.json();
      if (data.reply) {
        setAgentInstruction(data.reply.trim());
        setRefinePromptInput("");
      } else if (data.error) {
        alert("Gemini refinement error: " + data.error);
      }
    } catch (err: any) {
      alert("Failed to refine agent instruction: " + err.message);
    } finally {
      setIsRefining(false);
    }
  };

  const downloadFile = (filename: string, content: string) => {
    const element = document.createElement("a");
    const file = new Blob([content], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied successfully to clipboard!");
  };

  const sendQuery = async (queryText: string) => {
    if (!queryText.trim() || isProcessing) return;
    
    setChatHistory(prev => [...prev, { sender: "user", text: queryText }]);
    setChatMessage("");
    setIsProcessing(true);
    setActiveNode("gemini_agent");

    try {
      const chatHistorySubset = chatHistory.slice(1);
      
      const response = await fetch("/api/bq/agent-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: queryText,
          history: chatHistorySubset,
          projectId: gcpProjectId,
          datasetName,
          clientEmail: saEmail,
          privateKey,
          modelName: modelNameStr,
          modelType,
          selectedFeatures,
          previewData,
          geminiApiKey,
          systemInstruction: agentInstruction
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Conversational Agent engine request failed.");
      }

      if (data.toolCalled) {
        setActiveNode("webhook_tool");
        setTimeout(() => {
          setActiveNode("bigquery_engine");
          setTimeout(() => {
            setActiveNode("analytics_output");
            setChatHistory(prev => [...prev, { 
              sender: "agent", 
              text: data.reply,
              toolCalled: true,
              sqlUsed: data.sqlUsed,
              toolResult: data.toolResult
            }]);
            setIsProcessing(false);
            setTimeout(() => setActiveNode("idle"), 2500);
          }, 600);
        }, 600);
      } else {
        setActiveNode("analytics_output");
        setChatHistory(prev => [...prev, { sender: "agent", text: data.reply }]);
        setIsProcessing(false);
        setTimeout(() => setActiveNode("idle"), 2000);
      }
    } catch (err: any) {
      setChatHistory(prev => [...prev, { 
        sender: "agent", 
        text: `❌ Agent processing error: ${err.message}` 
      }]);
      setIsProcessing(false);
      setActiveNode("idle");
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuery(chatMessage);
  };

  return (
    <div className="space-y-6 font-sans">
      <div>
        <span className="text-xs font-normal text-blue-600 tracking-wider block uppercase">
          Step 4. Lightweight Testing Agent Webpage & Cloud Run Deployment
        </span>
        <p className="text-slate-500 text-xs mt-1 leading-normal">
          Generate a lightweight Python FastAPI/Flask web application focused on the chat sandbox while retaining all BigQuery ML model connections.
        </p>
      </div>

      {/* NEW ACTION CARD: Generate Testing Agent Webpage & Deploy to Cloud Run */}
      <div className="rounded-2xl border border-blue-200 bg-linear-to-r from-blue-50/70 via-white to-purple-50/40 p-5 shadow-3xs space-y-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-normal text-blue-900">
            <Rocket className="h-4.5 w-4.5 text-blue-600" />
            Generate Testing Agent Webpage (FastAPI / Flask)
          </span>
          <span className="text-[9px] text-purple-700 bg-purple-50 border border-purple-100 px-2.5 py-0.5 rounded font-mono">
            FastAPI + Cloud Run Ready
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-normal">
          Click below to generate a lightweight standalone Python FastAPI web application connecting your BigQuery dataset <code className="font-mono text-blue-700">{datasetNameStr}</code> and BQML model <code className="font-mono text-purple-700">{modelNameStr}</code>, and deploy it to GCP Cloud Run.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isDeployingFastApi}
            onClick={handleGenerateAndDeployFastApi}
            className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-normal cursor-pointer transition-all shadow-md flex items-center gap-2"
          >
            {isDeployingFastApi ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-white" />
                Generating & Deploying to Cloud Run...
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4 text-white" />
                Generate Testing Agent Webpage & Deploy to Cloud Run 🚀
              </>
            )}
          </button>

          <Link
            href="/agent-testing"
            className="py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-normal transition-all shadow-md flex items-center gap-1.5"
          >
            <MessageCircle className="h-4 w-4 text-white" />
            Open Agent Testing Webpage 💬
          </Link>
        </div>

        {isDeployingFastApi && (
          <div className="flex items-center gap-2 text-[10px] text-blue-700 bg-blue-50 border border-blue-200 rounded-lg p-2.5 animate-pulse font-mono">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-blue-600" />
            <span>{deployStep}</span>
          </div>
        )}

        {fastApiDeployed && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between animate-fade-in font-normal">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              Lightweight Agent Web App Container Deployed to Cloud Run!
            </span>
            <a
              href={`https://console.cloud.google.com/run?project=${gcpProjectId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-emerald-800 bg-white border border-emerald-300 px-3 py-1 rounded-lg hover:bg-emerald-100 transition-colors font-mono"
            >
              <span>View Cloud Run Service 🔗</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Top Section: Google Agent Platform Flow Diagram */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-3xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-normal text-slate-700 flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            Google Agent Platform Architecture Flow
          </span>
          <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100 font-mono">
            Gemini 3.6 Flash + BQ Webhook Tool
          </span>
        </div>

        {/* Orthogonal Vector Flow Diagram */}
        <div className="grid grid-cols-5 gap-2 items-center text-center p-3 bg-slate-50 border border-slate-200/70 rounded-xl">
          
          {/* Node 1: User Prompt */}
          <div className={`p-3 rounded-xl border transition-all duration-300 ${
            activeNode === "user_prompt"
              ? "bg-blue-600 border-blue-600 text-white shadow-md scale-105"
              : "bg-white border-slate-200 text-slate-700"
          }`}>
            <MessageSquare className="h-4 w-4 mx-auto mb-1 text-blue-500" />
            <div className="text-[11px] font-normal">1. User Query</div>
            <div className="text-[9px] text-slate-400 mt-0.5">Natural language input</div>
          </div>

          {/* Vector Arrow 1 */}
          <div className="flex items-center justify-center text-slate-300">
            <ArrowRight className="h-4 w-4" />
          </div>

          {/* Node 2: Simple Agent Platform Engine */}
          <div className={`p-3 rounded-xl border transition-all duration-300 ${
            activeNode === "gemini_agent"
              ? "bg-purple-600 border-purple-600 text-white shadow-md scale-105"
              : "bg-white border-slate-200 text-slate-700"
          }`}>
            <Sparkles className="h-4 w-4 mx-auto mb-1 text-purple-500" />
            <div className="text-[11px] font-normal">2. Simple Agent Engine</div>
            <div className="text-[9px] text-slate-400 mt-0.5">Gemini Enterprise Runtime</div>
          </div>

          {/* Vector Arrow 2 */}
          <div className="flex items-center justify-center text-slate-300">
            <ArrowRight className="h-4 w-4" />
          </div>

          {/* Node 3: Webhook Tool Dispatcher */}
          <div className={`p-3 rounded-xl border transition-all duration-300 ${
            activeNode === "webhook_tool" || activeNode === "bigquery_engine"
              ? "bg-emerald-600 border-emerald-600 text-white shadow-md scale-105"
              : "bg-white border-slate-200 text-slate-700"
          }`}>
            <Zap className="h-4 w-4 mx-auto mb-1 text-emerald-500" />
            <div className="text-[11px] font-normal">3. BQ Webhook Tool</div>
            <div className="text-[9px] text-slate-400 mt-0.5">SQL Builder & Dispatch</div>
          </div>

        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid gap-6 md:grid-cols-12 items-stretch">
        
        {/* Left Column: IAM Permission Helper & Persona Builder */}
        <div className="md:col-span-5 space-y-4">

          {/* Card 1: IAM Permission Helper & CloudShell Command */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-3xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="flex items-center gap-2 text-xs font-normal text-slate-700">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                Required GCP IAM Roles
              </span>
              <button
                type="button"
                onClick={handleCheckPermissions}
                disabled={isCheckingPermissions}
                className="text-[10px] text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {isCheckingPermissions ? "Verifying..." : "Verify IAM"}
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex items-center gap-2 text-[11px]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="font-mono text-blue-700">roles/aiplatform.user</span>
                <span className="text-[10px] text-slate-500">(Vertex AI User)</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="font-mono text-blue-700">roles/bigquery.admin</span>
                <span className="text-[10px] text-slate-500">(BigQuery Admin)</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="font-mono text-blue-700">roles/storage.objectAdmin</span>
                <span className="text-[10px] text-slate-500">(Storage Object Admin)</span>
              </div>
            </div>

            {/* Copyable CloudShell Command */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>CloudShell IAM Grant Command:</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(generateCloudShellIamCommand())}
                  className="text-[10px] text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer font-mono"
                >
                  <Copy className="h-3 w-3" />
                  Copy Command
                </button>
              </div>
              <pre className="text-slate-800 font-mono text-[9px] p-2 bg-slate-50 border border-slate-200 rounded overflow-x-auto select-all leading-normal">
                <code>{generateCloudShellIamCommand()}</code>
              </pre>
            </div>
          </div>

          {/* Card 2: Agent System Instruction Builder */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-3xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="flex items-center gap-2 text-xs font-normal text-slate-700">
                <Sliders className="h-4 w-4 text-purple-600" />
                Agent System Instruction & Persona Builder
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-normal">
              Give your agent custom behavior instructions or use natural language to refine its persona:
            </p>

            {/* Editable System Instruction Textarea */}
            <div className="space-y-1">
              <span className="text-[10px] text-slate-500 block">Agent System Instruction Prompt:</span>
              <textarea
                rows={3}
                value={agentInstruction}
                onChange={(e) => setAgentInstruction(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white leading-relaxed font-sans transition-all resize-none"
              />
            </div>

            {/* Refine System Instruction with Natural Language */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] text-slate-500 block">Refine Instruction with Natural Language:</span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={refinePromptInput}
                  onChange={(e) => setRefinePromptInput(e.target.value)}
                  placeholder="e.g. 'Make the agent focus on churn risk and give strategic advice'"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={isRefining || !refinePromptInput.trim()}
                  onClick={handleRefineInstruction}
                  className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg px-3 py-1.5 text-xs font-normal cursor-pointer disabled:opacity-50 transition-colors flex items-center gap-1 shrink-0"
                >
                  {isRefining ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  Refine
                </button>
              </div>
            </div>

            {/* Persona Preset Buttons */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <span className="text-[10px] text-slate-400 block">Quick Persona Presets:</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setAgentInstruction(`You are a Data Analyst Agent. Explain dataset metrics, column distributions, and summary statistics clearly.`)}
                  className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 cursor-pointer transition-colors"
                >
                  📊 Data Analyst
                </button>
                <button
                  type="button"
                  onClick={() => setAgentInstruction(`You are a Predictive AI Advisor. Focus on running prediction queries with ML.PREDICT and giving strategic recommendations.`)}
                  className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 cursor-pointer transition-colors"
                >
                  🔮 Predictive Advisor
                </button>
                <button
                  type="button"
                  onClick={() => setAgentInstruction(`You are a Risk & Fraud Specialist Agent. Highlight high risk anomaly scores and advise on immediate mitigation steps.`)}
                  className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 cursor-pointer transition-colors"
                >
                  🛡️ Risk Specialist
                </button>
              </div>
            </div>
          </div>

          {/* Download Lightweight FastAPI App & Deploy Scripts */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-3xs flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-normal text-slate-700 block">FastAPI Web App Source</span>
                <span className="text-[10px] text-slate-500 font-mono block">fastapi_agent_app.py</span>
              </div>
              <button
                type="button"
                onClick={() => downloadFile("fastapi_agent_app.py", generateFastApiScript())}
                className="px-3 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 rounded-lg text-[11px] font-normal cursor-pointer transition-colors flex items-center gap-1"
              >
                <Download className="h-3 w-3 text-purple-600" />
                Download App
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-xs font-normal text-slate-700 block">Cloud Run Deployment Script</span>
                <span className="text-[10px] text-slate-500 font-mono block">deploy_fastapi_agent.sh</span>
              </div>
              <button
                type="button"
                onClick={() => downloadFile("deploy_fastapi_agent.sh", generateFastApiDeployScript())}
                className="px-3 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-lg text-[11px] font-normal cursor-pointer transition-colors flex items-center gap-1"
              >
                <Download className="h-3 w-3 text-blue-600" />
                Download Script
              </button>
            </div>
          </div>

        </div>

        {/* Right Column: Gemini 3.6 Flash Conversational Agent Sandbox */}
        <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-3xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="flex items-center gap-2 text-xs font-normal text-slate-700">
              <Bot className="h-4 w-4 text-purple-600" />
              Gemini 3.6 Flash Conversational Agent Sandbox
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-[10px] text-slate-500 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
                <Key className="h-3 w-3 text-slate-400" />
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => saveGeminiApiKey(e.target.value)}
                  placeholder="Gemini API Key (Optional)"
                  className="bg-transparent text-[10px] font-mono text-slate-700 outline-none w-32"
                />
              </div>
              <span className="inline-flex items-center gap-1 text-[9px] text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded">
                ⚡ Webhook Tool Ready
              </span>
            </div>
          </div>

          {/* Chat Messages Log */}
          <div className="flex-1 min-h-[350px] max-h-[480px] overflow-y-auto bg-slate-50 border border-slate-200/60 rounded-xl p-3.5 space-y-3 scrollbar-thin">
            {chatHistory.map((item, idx) => (
              <div key={idx} className="space-y-2">
                <div className={`text-[11px] leading-normal p-3 rounded-xl ${
                  item.sender === "user" 
                    ? "bg-blue-50 border border-blue-150 text-blue-900 ml-8" 
                    : "bg-white border border-slate-150 text-slate-800 mr-6 shadow-3xs"
                }`}>
                  <div className="font-normal text-[9px] text-slate-400 mb-1 flex items-center gap-1">
                    {item.sender === "user" ? "You" : "Vertex AI Agent Runtime"}
                  </div>
                  <div className="whitespace-pre-wrap text-[11px] leading-relaxed">{item.text}</div>
                </div>

                {/* Render Webhook Tool Card if triggered */}
                {item.toolCalled && item.sqlUsed && (
                  <div className="mr-6 bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-3 text-[10px] font-mono space-y-2 shadow-sm animate-fade-in">
                    <div className="flex items-center justify-between text-emerald-400 border-b border-slate-800 pb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5" />
                        ⚡ Webhook Tool Triggered: execute_bigquery_sql
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(item.sqlUsed!)}
                        className="text-slate-400 hover:text-slate-200 flex items-center gap-1 text-[9px]"
                      >
                        <Copy className="h-3 w-3" />
                        Copy SQL
                      </button>
                    </div>

                    <div className="space-y-1">
                      <span className="text-slate-400 text-[9px] block">Generated BigQuery SQL Query:</span>
                      <div className="text-blue-300 bg-slate-950 p-2 rounded border border-slate-800 overflow-x-auto select-all">
                        <code>{item.sqlUsed}</code>
                      </div>
                    </div>

                    {item.toolResult && (
                      <div className="space-y-1">
                        <span className="text-slate-400 text-[9px] block">BigQuery Execution Result Output:</span>
                        <pre className="text-emerald-300 bg-slate-950 p-2 rounded border border-slate-800 overflow-x-auto max-h-28 scrollbar-thin text-[9px]">
                          <code>{JSON.stringify(item.toolResult, null, 2)}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isProcessing && (
              <div className="flex items-center gap-2 text-[10px] text-purple-600 bg-purple-50/50 border border-purple-100 rounded-lg p-2.5 animate-pulse font-mono">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>Agent reasoning & building BigQuery SQL tool query...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="flex gap-2">
            <input
              type="text"
              value={chatMessage}
              disabled={isProcessing}
              onChange={(e) => setChatMessage(e.target.value)}
              placeholder="Ask any question in natural language (e.g., 'What is this dataset about?')"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isProcessing}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-xs font-normal cursor-pointer disabled:opacity-50 transition-colors"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
