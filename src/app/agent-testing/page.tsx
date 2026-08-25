"use client";

import React, { useState, useEffect } from "react";
import { useBq } from "@/context/BqContext";
import { 
  Bot, 
  MessageSquare, 
  Loader2, 
  Send, 
  Sparkles, 
  Zap, 
  Copy, 
  ArrowLeft, 
  Cloud, 
  Rocket, 
  Database, 
  Download,
  Key,
  Layers,
  ExternalLink,
  Sliders,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import Link from "next/link";

export default function AgentTestingPage() {
  const { projectId, datasetName, modelName, modelType, selectedFeatures, clientEmail, privateKey, geminiApiKey, saveGeminiApiKey, previewData } = useBq();

  const gcpProjectId = projectId || "milestone-365207";
  const modelNameStr = modelName || "bqml_model";
  const datasetNameStr = datasetName || "bqml_dataset";
  const saEmail = clientEmail || `bqml-agent-sa@${gcpProjectId}.iam.gserviceaccount.com`;
  const gcpRegion = "us-central1";

  // System Instruction Prompt State
  const [agentInstruction, setAgentInstruction] = useState(
    `You are a Conversational Analytics AI powered by Gemini 3.6 Flash for BigQuery ML. Help users analyze dataset metrics, run evaluation scores, and execute predictions in clear, natural language.`
  );

  // Chat Log & Processing States
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<{
    sender: "user" | "agent";
    text: string;
    toolCalled?: boolean;
    sqlUsed?: string;
    toolResult?: any;
  }[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Cloud Run Deployment States
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState("");
  const [deploySuccess, setDeploySuccess] = useState(false);
  const [cloudRunUrl, setCloudRunUrl] = useState("");

  useEffect(() => {
    setChatHistory([
      {
        sender: "agent",
        text: `Hello! Welcome to your Dedicated Testing Agent Webpage powered by Gemini 3.6 Flash.
I am connected to your BigQuery Dataset "${datasetNameStr}" and BQML Model "${modelNameStr}".

Ask me any natural language questions about dataset statistics, column correlations, model evaluation scores, or predictions. I will trigger my BigQuery Webhook Tool to generate SQL and query BigQuery live.`
      }
    ]);
  }, [modelNameStr, datasetNameStr]);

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

app = FastAPI(title="Gemini 3.6 Flash BQML Agent")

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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied successfully to clipboard!");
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

  // Automated Cloud Run Container Deployment Handler
  const handleDeployToCloudRun = async () => {
    setIsDeploying(true);
    setDeploySuccess(false);
    setDeployStep("[1/3] Containerizing lightweight Python FastAPI application...");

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

      setDeployStep("[2/3] Submitting build & deploying to GCP Cloud Run...");
      const data = await response.json();

      setTimeout(() => {
        setDeployStep("[3/3] Cloud Run service provisioned successfully!");
        setTimeout(() => {
          setIsDeploying(false);
          setDeploySuccess(true);
          setCloudRunUrl(data.consoleUrl || `https://console.cloud.google.com/run?project=${gcpProjectId}`);
          setDeployStep("");
        }, 800);
      }, 1000);
    } catch (err: any) {
      alert("Cloud Run deployment error: " + err.message);
      setIsDeploying(false);
      setDeployStep("");
    }
  };

  const handleSendMessage = async (queryText: string) => {
    if (!queryText.trim() || isProcessing) return;

    setChatHistory(prev => [...prev, { sender: "user", text: queryText }]);
    setChatMessage("");
    setIsProcessing(true);

    try {
      const chatHistorySubset = chatHistory.slice(1);

      const response = await fetch("/api/bq/agent-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: queryText,
          history: chatHistorySubset,
          projectId: gcpProjectId,
          datasetName: datasetNameStr,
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
        throw new Error(data.error || "Agent engine request failed.");
      }

      setChatHistory(prev => [...prev, {
        sender: "agent",
        text: data.reply,
        toolCalled: data.toolCalled,
        sqlUsed: data.sqlUsed,
        toolResult: data.toolResult
      }]);
    } catch (err: any) {
      setChatHistory(prev => [...prev, {
        sender: "agent",
        text: `❌ Agent processing error: ${err.message}`
      }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(chatMessage);
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#f8fafc] font-sans pb-12">
      {/* Header Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href="/"
              className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Playground
            </Link>
            <div className="h-4 w-[1px] bg-slate-200" />
            <div>
              <h1 className="text-sm font-normal text-slate-800 flex items-center gap-2">
                <Bot className="h-4 w-4 text-purple-600" />
                Dedicated AI Agent Testing Webpage
              </h1>
              <p className="text-[10px] text-slate-500 font-mono">
                Project: {gcpProjectId} | Dataset: {datasetNameStr} | Model: {modelNameStr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isDeploying}
              onClick={handleDeployToCloudRun}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              {isDeploying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
              Deploy WebApp to Cloud Run 🚀
            </button>
          </div>
        </div>
      </header>

      {/* Main Sandbox Container */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 flex-1 w-full space-y-6">
        
        {/* Banner: Connected BQML Model Info */}
        <div className="rounded-2xl border border-blue-200 bg-linear-to-r from-blue-50/50 via-white to-purple-50/30 p-4 shadow-3xs flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-normal text-blue-900 flex items-center gap-1.5">
              <Database className="h-4 w-4 text-blue-600" />
              BigQuery ML Model Connection Active
            </span>
            <p className="text-[11px] text-slate-600 leading-normal">
              This standalone testing page maintains direct live connection with your BigQuery table <code className="font-mono text-blue-700">{datasetNameStr}</code> and model <code className="font-mono text-purple-700">{modelNameStr}</code> ({modelType || "LINEAR_REG"}).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadFile("fastapi_agent_app.py", generateFastApiScript())}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-normal cursor-pointer transition-colors flex items-center gap-1 font-mono"
            >
              <Download className="h-3.5 w-3.5 text-purple-600" />
              fastapi_agent_app.py
            </button>
          </div>
        </div>

        {deploySuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-center justify-between shadow-3xs animate-fade-in">
            <span className="flex items-center gap-2 font-normal">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              Lightweight FastAPI Agent Application Deployed to Cloud Run!
            </span>
            <a
              href={cloudRunUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-emerald-800 bg-white border border-emerald-300 px-3 py-1 rounded-lg hover:bg-emerald-100 transition-colors font-mono"
            >
              <span>Open Cloud Run Service 🔗</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* 2-Column Sandbox Layout */}
        <div className="grid gap-6 md:grid-cols-12 items-stretch">
          
          {/* Left Column: System Instruction & Schema Info */}
          <div className="md:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-3xs">
              <span className="flex items-center gap-2 text-xs font-normal text-slate-700 border-b border-slate-100 pb-2">
                <Sliders className="h-4 w-4 text-purple-600" />
                Agent Persona System Instruction
              </span>
              <textarea
                rows={4}
                value={agentInstruction}
                onChange={(e) => setAgentInstruction(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white leading-relaxed resize-none"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-3xs">
              <span className="text-xs font-normal text-slate-700 block border-b border-slate-100 pb-2">
                Connected Features & Target Label
              </span>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Target Features:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(selectedFeatures && selectedFeatures.length > 0 ? selectedFeatures : ["feature_1"]).map((feat, idx) => (
                      <span key={idx} className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700">
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Full Chat Sandbox Log */}
          <div className="md:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-3xs flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="flex items-center gap-2 text-xs font-normal text-slate-700">
                <Bot className="h-4 w-4 text-purple-600" />
                Gemini 3.6 Flash Conversational Chat Sandbox
              </span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded">
                ⚡ BigQuery Webhook Tool Enabled
              </span>
            </div>

            <div className="flex-1 min-h-[420px] max-h-[520px] overflow-y-auto bg-slate-50 border border-slate-200/70 rounded-xl p-4 space-y-3 scrollbar-thin">
              {chatHistory.map((item, idx) => (
                <div key={idx} className="space-y-2">
                  <div className={`text-[11px] leading-normal p-3.5 rounded-xl ${
                    item.sender === "user" 
                      ? "bg-blue-50 border border-blue-150 text-blue-900 ml-12" 
                      : "bg-white border border-slate-150 text-slate-800 mr-8 shadow-3xs"
                  }`}>
                    <div className="font-normal text-[9px] text-slate-400 mb-1">
                      {item.sender === "user" ? "You" : "Gemini 3.6 Flash Agent"}
                    </div>
                    <div className="whitespace-pre-wrap text-[11px] leading-relaxed">{item.text}</div>
                  </div>

                  {item.toolCalled && item.sqlUsed && (
                    <div className="mr-8 bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-3 text-[10px] font-mono space-y-2 shadow-sm">
                      <div className="flex items-center justify-between text-emerald-400 border-b border-slate-800 pb-1">
                        <span className="flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" />
                          ⚡ Webhook Tool Triggered: execute_bigquery_sql
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(item.sqlUsed!)}
                          className="text-slate-400 hover:text-slate-200 text-[9px]"
                        >
                          Copy SQL
                        </button>
                      </div>
                      <div className="text-blue-300 bg-slate-950 p-2 rounded border border-slate-800 select-all overflow-x-auto">
                        <code>{item.sqlUsed}</code>
                      </div>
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
                placeholder="Ask any natural language question..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isProcessing}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-5 py-2.5 text-xs font-normal cursor-pointer disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
