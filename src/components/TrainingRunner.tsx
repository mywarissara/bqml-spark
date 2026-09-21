"use client";

import React, { useRef, useEffect } from "react";
import { useBq } from "@/context/BqContext";
import { Play, Loader2, Terminal, AlertTriangle, ShieldCheck, Info } from "lucide-react";

export const TrainingRunner: React.FC = () => {
  const {
    isConnected,
    previewData,
    sqlPreview,
    isTraining,
    trainingLogs,
    trainingError,
    startTraining,
    setIsBuddyOpen,
    setBuddyPreQuery,
  } = useBq();

  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll the terminal to the latest line
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [trainingLogs]);

  const triggerBuddyHelp = (question: string) => {
    setBuddyPreQuery(question);
    setIsBuddyOpen(true);
  };

  const canTrain = isConnected && previewData && sqlPreview && !isTraining;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200">
      <div className="mb-6 flex flex-wrap items-center justify-between border-b border-slate-200/80 pb-4 gap-4">
        <div className="flex items-center justify-between w-full">
          <div>
            <h2 className="text-xs font-medium tracking-tight text-zinc-900 flex items-center gap-2">
              <Terminal className="h-4 w-4 text-zinc-700" />
              3. Live Training Console
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Submit the model definition query to BigQuery ML and view execution progress.
            </p>
          </div>
          <button 
            type="button"
            onClick={() => triggerBuddyHelp("What does the training console log represent? Explain the steps from query submission to table output.")}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!isConnected && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500 text-sm">
          Please connect to BigQuery and select a dataset to enable training.
        </div>
      )}

      {isConnected && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={startTraining}
              disabled={!canTrain}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/30 px-6 py-3 text-sm font-bold text-white shadow-sm disabled:shadow-none hover:shadow-blue-550/20 transition-all cursor-pointer disabled:cursor-not-allowed duration-200"
            >
              {isTraining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Training Model...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Run BigQuery ML Training
                </>
              )}
            </button>
          </div>

          {/* Terminal Console (Keep dark theme for console code highlighting contrast) */}
          <div className="rounded-xl bg-slate-950 border border-slate-900 p-4 shadow-inner">
            <div className="flex items-center justify-between border-b border-slate-900 pb-2 mb-3">
              <span className="text-3xs font-semibold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                <span className="h-2 w-2 rounded-full bg-blue-500 animate-ping"></span>
                Console Logs
              </span>
              <span className="text-3xs font-mono text-slate-505">interactive terminal v1.0.0</span>
            </div>

            <div className="h-44 overflow-y-auto font-mono text-3xs text-slate-350 space-y-1.5 scrollbar-thin">
              {trainingLogs.length === 0 ? (
                <div className="text-slate-600 italic">
                  Console idle. Press "Run BigQuery ML Training" to initialize...
                </div>
              ) : (
                trainingLogs.map((log, index) => {
                  let logColor = "text-slate-300";
                  if (log.includes("Error:") || log.includes("failed")) {
                    logColor = "text-rose-450";
                  } else if (log.includes("successfully") || log.includes("updated!")) {
                    logColor = "text-emerald-450";
                  } else if (log.includes("Job ID:") || log.includes("Model type:")) {
                    logColor = "text-blue-300";
                  }
                  return (
                    <div key={index} className={`${logColor} break-all leading-normal`}>
                      {log}
                    </div>
                  );
                })
              )}
              {isTraining && (
                <div className="text-blue-400 flex items-center gap-1.5 animate-pulse">
                  <span>&gt;</span>
                  <span className="h-3 w-1 bg-blue-400 animate-blink"></span>
                </div>
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>

          {/* Training Status Indicators */}
          {trainingError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-600 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
              <div>
                <p className="font-bold">Training failed</p>
                <p className="mt-0.5 text-slate-600 leading-normal">{trainingError}</p>
              </div>
            </div>
          )}

          {!trainingError && trainingLogs.length > 0 && !isTraining && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-600 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Training completed successfully. Evaluation stats are visualized below.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
