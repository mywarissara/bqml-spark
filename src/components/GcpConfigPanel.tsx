"use client";

import React, { useState } from "react";
import { useBq } from "@/context/BqContext";
import { Key, Server, CheckCircle, XCircle, Loader2, UploadCloud, Eye, EyeOff, Sparkles, Info } from "lucide-react";

export const GcpConfigPanel: React.FC = () => {
  const {
    projectId,
    setProjectId,
    datasetName,
    setDatasetName,
    clientEmail,
    setClientEmail,
    privateKey,
    setPrivateKey,
    geminiApiKey,
    saveGeminiApiKey,
    isConnected,
    setIsConnected,
    testConnection,
    accessId,
    joinRoomError,
    joinHackathonRoom,
    leaveHackathonRoom,
    setIsBuddyOpen,
    setBuddyPreQuery,
  } = useBq();

  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<"success" | "error" | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [showPrivateKey, setShowPrivateKey] = useState(false);

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.project_id) setProjectId(json.project_id);
        if (json.client_email) setClientEmail(json.client_email);
        if (json.private_key) setPrivateKey(json.private_key);
        setTestResult(null);
        setIsConnected(false);
      } catch (err) {
        alert("Invalid Service Account JSON file. Please verify its content.");
      }
    };
    reader.readAsText(file);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    setErrorMessage("");
    try {
      const success = await testConnection();
      if (success) {
        setTestResult("success");
      } else {
        setTestResult("error");
        setErrorMessage("Connection failed. Check credentials and permissions.");
      }
    } catch (err: any) {
      setTestResult("error");
      setErrorMessage(err.message || "An unexpected error occurred.");
    } finally {
      setIsTesting(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    setIsJoiningRoom(true);
    const success = await joinHackathonRoom(roomCodeInput.trim());
    setIsJoiningRoom(false);
    if (success) {
      setRoomCodeInput("");
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-3xs transition-all duration-300 hover:border-blue-200 font-sans">
      
      {/* Join Room Form Banner */}
      <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50/30 p-4 shadow-3xs">
        {accessId ? (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2 text-blue-600">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-normal text-slate-800 flex items-center gap-1.5">
                  Hackathon Mode Enabled
                  <span className="bg-blue-600 text-white font-mono border border-blue-600 px-2 py-0.5 rounded text-3xs font-normal">
                    {accessId}
                  </span>
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Connection credentials, target dataset, and usecases are managed by the room creator.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={leaveHackathonRoom}
              className="rounded-lg border border-rose-200 hover:bg-rose-50 px-3 py-1.5 text-rose-600 text-xs font-normal cursor-pointer transition-colors"
            >
              Leave Room
            </button>
          </div>
        ) : (
          <form onSubmit={handleJoinSubmit} className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-normal text-slate-800 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                Join Hackathon Room
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Enter the unique Access ID code provided by the creator to connect instantly.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="e.g. HACK-A8F3"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                className="w-full sm:w-36 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white font-mono uppercase transition-colors"
              />
              <button
                type="submit"
                disabled={isJoiningRoom || !roomCodeInput}
                className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-xs font-normal cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 transition-colors"
              >
                {isJoiningRoom ? "Joining..." : "Join"}
              </button>
            </div>
          </form>
        )}
        
        {joinRoomError && !accessId && (
          <p className="text-rose-600 text-[10px] font-normal mt-2 flex items-center gap-1 animate-fade-in">
            <XCircle className="h-3 w-3 shrink-0 text-rose-500" />
            {joinRoomError}
          </p>
        )}
      </div>

      <div className="mb-6 flex items-center justify-between border-b border-slate-200/80 pb-4">
        <div>
          <h2 className="text-sm font-normal text-slate-800 flex items-center gap-2">
            <Server className="h-4.5 w-4.5 text-blue-600" />
            Step 1. GCP Connection & Gemini API Configuration
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Configure your BigQuery credentials and Gemini API Key securely. Credentials remain in-memory in your browser.
          </p>
        </div>
        <div>
          {isConnected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-3xs font-normal text-emerald-600 border border-emerald-200">
              <CheckCircle className="h-3 w-3" /> Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-3xs font-normal text-slate-500 border border-slate-200">
              <XCircle className="h-3 w-3" /> Disconnected
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Left Side: Upload SA JSON */}
        {!accessId ? (
          <div className="flex flex-col justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-5 hover:bg-slate-50 hover:border-slate-300 transition-all duration-200">
            <label className="flex flex-col items-center justify-center cursor-pointer text-center space-y-2">
              <div className="rounded-full bg-blue-50 p-3 text-blue-600">
                <UploadCloud className="h-6 w-6" />
              </div>
              <span className="text-xs font-normal text-slate-700">Upload Service Account JSON</span>
              <span className="text-3xs text-slate-500 max-w-[200px] leading-normal">
                Drag & drop or click to upload your key file to auto-fill configurations
              </span>
              <input
                type="file"
                accept=".json"
                onChange={handleJsonUpload}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-slate-500 text-xs italic leading-normal">
            Service Account Key Upload is disabled. You are connected to Hackathon Room {accessId} using shared connection parameters.
          </div>
        )}

        {/* Right Side: Manual Credentials */}
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-normal text-slate-700 mb-1 flex items-center justify-between">
                <span>GCP Project ID</span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("What is a GCP Project ID and where can I find it in my Google Cloud Console?")}
                  className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </label>
              <input
                type="text"
                placeholder="e.g. my-gcp-project"
                value={projectId}
                disabled={!!accessId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setIsConnected(false);
                  setTestResult(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-xs font-normal text-slate-700 mb-1 flex items-center justify-between">
                <span>BigQuery Dataset</span>
                <button
                  type="button"
                  onClick={() => triggerBuddyHelp("What is a BigQuery dataset and why does BigQuery ML require one to compile model metadata?")}
                  className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </label>
              <input
                type="text"
                placeholder="e.g. bqml_dataset"
                value={datasetName}
                disabled={!!accessId}
                onChange={(e) => {
                  setDatasetName(e.target.value);
                  setIsConnected(false);
                  setTestResult(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-normal text-slate-700 mb-1 flex items-center justify-between">
              <span>Service Account Client Email</span>
              <button
                type="button"
                onClick={() => triggerBuddyHelp("What is a GCP Service Account Client Email and why is it needed to sign BigQuery query requests?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </label>
            <input
              type="email"
              placeholder="service-account@project.iam.gserviceaccount.com"
              value={clientEmail}
              disabled={!!accessId}
              onChange={(e) => {
                setClientEmail(e.target.value);
                setIsConnected(false);
                setTestResult(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label className="text-xs font-normal text-slate-700 mb-1 flex items-center justify-between">
              <span>Private Key (PEM format)</span>
              <button
                type="button"
                onClick={() => triggerBuddyHelp("What is a GCP private key in PEM format, why are its newlines double-escaped, and how does the server decrypt it?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </label>
            <div className="relative">
              <input
                type={showPrivateKey ? "text" : "password"}
                placeholder="-----BEGIN PRIVATE KEY-----\n..."
                value={privateKey}
                disabled={!!accessId}
                onChange={(e) => {
                  setPrivateKey(e.target.value);
                  setIsConnected(false);
                  setTestResult(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-10 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              />
              <button
                type="button"
                disabled={!!accessId}
                onClick={() => setShowPrivateKey(!showPrivateKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:opacity-40"
              >
                {showPrivateKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Gemini API Key Input Field */}
          <div>
            <label className="text-xs font-normal text-slate-700 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                Gemini API Key
              </span>
              <button
                type="button"
                onClick={() => triggerBuddyHelp("What is a Gemini API Key and how is it used to power conversational analytics?")}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition-colors cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </label>
            <input
              type="password"
              placeholder="Enter Gemini API Key (e.g. AIzaSy...)"
              value={geminiApiKey}
              onChange={(e) => saveGeminiApiKey(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white font-mono transition-all"
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-slate-200/80 pt-4">
        <button
          type="button"
          onClick={handleTest}
          disabled={isTesting || !projectId || !datasetName || !clientEmail || !privateKey || !!accessId}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/30 px-5 py-2 text-xs font-normal text-white shadow-3xs transition-all cursor-pointer disabled:cursor-not-allowed duration-200"
        >
          {isTesting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying Connection...
            </>
          ) : (
            <>
              <Key className="h-4 w-4" />
              Test BigQuery Connection
            </>
          )}
        </button>

        {testResult === "success" && (
          <div className="flex items-center gap-2 text-xs text-emerald-600 font-normal animate-fade-in">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            <span>Connection verified! Dataset is ready.</span>
          </div>
        )}

        {testResult === "error" && (
          <div className="flex items-center gap-2 text-xs text-rose-600 font-normal animate-fade-in">
            <XCircle className="h-4 w-4 text-rose-500" />
            <span className="max-w-[300px] truncate md:max-w-md">{errorMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
