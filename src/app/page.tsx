"use client";

import React, { useState } from "react";
import { GcpConfigPanel } from "@/components/GcpConfigPanel";
import { DatasetSelector } from "@/components/DatasetSelector";
import { ModelConfigBuilder } from "@/components/ModelConfigBuilder";
import { TrainingRunner } from "@/components/TrainingRunner";
import { MetricsVisualizer } from "@/components/MetricsVisualizer";
import { ModelTestingPanel } from "@/components/ModelTestingPanel";
import { WorkshopHandoverPanel } from "@/components/WorkshopHandoverPanel";
import { useBq } from "@/context/BqContext";
import { Cpu, Database, Play, BarChart3, AlertCircle, Sparkles, ChevronRight, ChevronLeft } from "lucide-react";
import Link from "next/link";

export default function Home() {
  const { isConnected, previewData, evalMetrics, accessId, activeHackathon, setIsBuddyOpen, theme, setTheme } = useBq();
  const [step, setStep] = useState<number>(1);
  const [showGcpModal, setShowGcpModal] = useState(false);

  // Validation helpers across 4-step wizard
  const handleNextStep = () => {
    if (step === 1) {
      if (!isConnected) {
        alert("Please connect to BigQuery first!");
        return;
      }
      if (!previewData) {
        alert("Please generate or select a sample dataset to preview first!");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!isConnected || !previewData) {
        alert("Please complete Step 1: Connect & Prepare Data before proceeding!");
        return;
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handlePrevStep = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleStepJump = (targetStep: number) => {
    if (targetStep === 1) {
      setStep(1);
    } else if (targetStep === 2) {
      if (!isConnected || !previewData) {
        alert("Please complete Step 1: Connect & Prepare Data before proceeding!");
        return;
      }
      setStep(2);
    } else if (targetStep === 3) {
      if (!isConnected || !previewData) {
        alert("Please complete Step 1: Connect & Prepare Data before proceeding!");
        return;
      }
      setStep(3);
    } else if (targetStep === 4) {
      setStep(4);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen pb-12">
      {/* Minimal Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {/* Minimal Brand Logo */}
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950 text-white shadow-2xs group-hover:bg-zinc-800 transition-colors">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                </svg>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-medium tracking-tight text-zinc-950">spark</span>
                <span className="text-zinc-300 font-light text-xs">/</span>
                <span className="text-xs text-zinc-500 tracking-tight font-normal">bigquery ml</span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">

            {/* Gemini Buddy Button */}
            <button
              onClick={() => setIsBuddyOpen(true)}
              className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 px-2.5 py-1 text-xs font-medium shadow-2xs cursor-pointer transition-colors"
            >
              <Sparkles className="h-3 w-3 text-zinc-500" />
              <span>Gemini Buddy</span>
            </button>

            {/* Theme switcher dropdown */}
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as any)}
              className="text-2xs font-medium bg-transparent border border-zinc-200 text-zinc-700 rounded-md px-2 py-1 cursor-pointer outline-none hover:bg-zinc-50 transition-colors"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="minimal">Minimal</option>
            </select>

            <div className="flex items-center gap-1.5 border-l border-zinc-200 pl-3">
              <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? "bg-emerald-500" : "bg-zinc-300"}`} />
              <button 
                onClick={() => setShowGcpModal(true)}
                className="text-2xs font-mono text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer select-none outline-none"
              >
                {isConnected ? "bq:connected" : "gcp:offline"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 flex-1 w-full flex flex-col justify-between">
        
        <div className="space-y-6">
          {/* Minimal 4-Step Segmented Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 bg-zinc-100/80 border border-zinc-200/80 rounded-xl">
            {[
              { s: 1, num: "01", label: "Gather Data", desc: "Select or upload dataset" },
              { s: 2, num: "02", label: "Design Model", desc: "Configure model architecture" },
              { s: 3, num: "03", label: "Train & Test", desc: "Run BQML & evaluate" },
              { s: 4, num: "04", label: "Review & Adopt", desc: "SQL recap & Google Doc handover" }
            ].map((stepObj) => {
              const isActive = step === stepObj.s;
              const isCompleted = step > stepObj.s;

              return (
                <button
                  key={stepObj.s}
                  type="button"
                  onClick={() => handleStepJump(stepObj.s)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-zinc-950 shadow-xs border border-zinc-200/80 font-medium"
                      : isCompleted
                      ? "text-zinc-700 hover:bg-white/60 hover:text-zinc-950"
                      : "text-zinc-400 hover:text-zinc-600 hover:bg-white/40"
                  }`}
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-mono font-medium transition-colors ${
                    isActive
                      ? "bg-zinc-950 text-white"
                      : isCompleted
                      ? "bg-zinc-200 text-zinc-800"
                      : "bg-zinc-200/60 text-zinc-400"
                  }`}>
                    {isCompleted ? "✓" : stepObj.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs tracking-tight truncate font-medium">{stepObj.label}</div>
                    <div className="text-[11px] text-zinc-400 truncate hidden sm:block font-normal">{stepObj.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Step Panel */}
          <div className="transition-all duration-300">
            {step === 1 && (
              <div className="max-w-4xl mx-auto w-full animate-fade-in">
                <DatasetSelector />
              </div>
            )}

            {step === 2 && (
              <div className="animate-fade-in max-w-4xl mx-auto w-full">
                <ModelConfigBuilder />
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6 animate-fade-in">
                <div className="grid gap-6 md:grid-cols-2">
                  <TrainingRunner />
                  
                  {evalMetrics ? (
                    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs transition-all duration-300">
                      <MetricsVisualizer />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center flex flex-col items-center justify-center min-h-[350px] shadow-xs">
                      <AlertCircle className="h-7 w-7 text-zinc-300 mb-3" />
                      <h3 className="text-xs font-medium text-zinc-900">Evaluation Dashboard Idle</h3>
                      <p className="text-xs text-zinc-500 mt-1 max-w-sm leading-relaxed">
                        Click "Run BigQuery ML Training" on the left to start compiling your parameters. Once complete, evaluation metrics and loss curves will appear here.
                      </p>
                    </div>
                  )}
                </div>

                {evalMetrics && (
                  <div className="animate-fade-in">
                    <ModelTestingPanel />
                  </div>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="animate-fade-in max-w-5xl mx-auto w-full">
                <WorkshopHandoverPanel />
              </div>
            )}
          </div>
        </div>

        {/* Navigation Step Actions at the Bottom */}
        <div className="mt-8 pt-6 border-t border-zinc-200 flex items-center justify-between">
          <div>
            {step > 1 ? (
              <button
                onClick={handlePrevStep}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 px-4 py-2 text-xs font-medium cursor-pointer shadow-2xs transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous step
              </button>
            ) : (
              <div />
            )}
          </div>

          <div>
            {step < 4 ? (
              <button
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 text-xs font-medium cursor-pointer shadow-xs transition-all"
              >
                Next step
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs text-zinc-700 bg-zinc-100 px-3.5 py-1.5 rounded-lg border border-zinc-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="font-medium">Workshop Complete</span>
                <span className="text-zinc-400">•</span>
                <span className="text-zinc-500">Ready for Production Adoption</span>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* GCP Connection Modal Overlay */}
      {(showGcpModal || !isConnected) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative bg-white rounded-2xl border border-zinc-200 p-6 shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto scrollbar-thin animate-scale-up">
            {isConnected && (
              <button 
                onClick={() => setShowGcpModal(false)}
                className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 rounded-lg p-1.5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            )}
            <GcpConfigPanel />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-16 border-t border-zinc-200 py-8 text-center text-xs text-zinc-400 max-w-7xl mx-auto w-full px-4">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <span className="font-medium text-zinc-600">spark / bigquery ml</span>
          <span className="hidden sm:inline text-zinc-300">•</span>
          <span>author: <a href="mailto:warissara@google.com" className="hover:text-zinc-600 underline underline-offset-2 transition-colors">warissara@google.com</a> (Miley Warissara)</span>
          <span className="hidden sm:inline text-zinc-300">•</span>
          <span>executed securely in your GCP project</span>
        </div>
      </footer>
    </div>
  );
}
