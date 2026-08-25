"use client";

import React, { useState } from "react";
import { GcpConfigPanel } from "@/components/GcpConfigPanel";
import { DatasetSelector } from "@/components/DatasetSelector";
import { ModelConfigBuilder } from "@/components/ModelConfigBuilder";
import { TrainingRunner } from "@/components/TrainingRunner";
import { MetricsVisualizer } from "@/components/MetricsVisualizer";
import { ModelTestingPanel } from "@/components/ModelTestingPanel";
import { DeployPanel } from "@/components/DeployPanel";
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
        alert("Please connect to BigQuery or join a Hackathon Room first!");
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
      if (!evalMetrics) {
        alert("Please train and evaluate the model before deploying!");
        return;
      }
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
      if (!isConnected || !previewData) {
        alert("Please complete Step 1: Connect & Prepare Data before proceeding!");
        return;
      }
      if (!evalMetrics) {
        alert("Please train and evaluate the model before deploying!");
        return;
      }
      setStep(4);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#f8fafc] pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-sm shadow-blue-500/10">
                <Cpu className="h-5.5 w-5.5 text-white" />
                <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white font-bold ring-2 ring-white">
                  ✓
                </span>
              </div>
              <div>
                <h1 className="text-md font-bold tracking-tight text-slate-800 sm:text-lg">
                  BigQuery ML Playground
                </h1>
                <p className="text-4xs font-bold uppercase tracking-wider text-blue-600">
                  Interactive Model Trainer & Analyzer
                </p>
              </div>
            </div>

            {/* Navigation tabs */}
            <div className="hidden sm:flex items-center gap-4 border-l border-slate-200 pl-6 h-8">
              <span className="text-xs font-bold text-slate-800 border-b-2 border-blue-600 py-1 cursor-default select-none">
                Playground
              </span>
              <Link 
                href="/manager" 
                className="text-xs font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1 py-1 transition-colors"
              >
                <Sparkles className="h-3 w-3 text-blue-500" />
                Hackathon Creator
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Mobile Navigation link */}
            <Link 
              href="/manager" 
              className="sm:hidden text-2xs font-bold text-slate-600 hover:text-blue-600 flex items-center gap-1 border border-slate-205 bg-slate-100 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              <Sparkles className="h-3 w-3 text-blue-500" />
              Creator
            </Link>

            {/* Gemini Buddy Button */}
            <button
              onClick={() => setIsBuddyOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 text-xs font-bold shadow-md cursor-pointer transition-all hover:scale-[1.03]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Gemini Buddy
            </button>

            {/* Theme switcher dropdown */}
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as any)}
              className="text-3xs font-bold bg-slate-100 border border-slate-200 text-slate-800 rounded-lg px-2 py-1 cursor-pointer outline-none hover:bg-slate-200/80 transition-colors"
            >
              <option value="light">☀️ Light</option>
              <option value="dark">🌙 Dark</option>
              <option value="minimal">🍏 Minimal</option>
            </select>

            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${isConnected ? "bg-emerald-500 shadow-md shadow-emerald-500/20" : "bg-slate-400"}`} />
              <button 
                onClick={() => setShowGcpModal(true)}
                className="text-3xs font-bold text-slate-550 hover:text-blue-600 transition-colors cursor-pointer select-none underline outline-none"
              >
                {isConnected ? (accessId ? `Hackathon ${accessId}` : "BigQuery Connected ⚙️") : "Offline (Configure) ⚙️"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 flex-1 w-full flex flex-col justify-between">
        
        <div className="space-y-6">
          {/* Light & Clean Modern 4-Step Navigation Header */}
          <div className="bg-white/80 backdrop-blur border border-slate-200/70 rounded-2xl p-4 shadow-3xs space-y-4 font-sans">
            <div className="relative flex items-center justify-between">
              
              {/* Progress Background Connector Line */}
              <div className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-[2px] bg-slate-150 -z-0" />
              <div 
                className="absolute left-8 top-1/2 -translate-y-1/2 h-[2px] bg-blue-500 transition-all duration-300 -z-0"
                style={{ right: `calc(${100 - ((step - 1) / 3) * 100}% + 32px)` }}
              />

              {[
                { s: 1, label: "Gather Data", desc: "Connect & prepare dataset" },
                { s: 2, label: "Design Model", desc: "Configure BQML model" },
                { s: 3, label: "Train & Test", desc: "Compile & evaluate weights" },
                { s: 4, label: "Deploy & Analytics", desc: "Agent Runtime & sandbox" }
              ].map((stepObj) => {
                const isActive = step === stepObj.s;
                const isCompleted = step > stepObj.s;

                return (
                  <button
                    key={stepObj.s}
                    type="button"
                    onClick={() => handleStepJump(stepObj.s)}
                    className={`relative z-10 flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-normal transition-all cursor-pointer border ${
                      isActive
                        ? "bg-blue-50 border-blue-200 text-blue-900 shadow-3xs"
                        : isCompleted
                        ? "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        : "bg-white border-slate-150 text-slate-400 hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-normal transition-colors ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : isCompleted
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-400"
                    }`}>
                      {isCompleted ? "✓" : stepObj.s}
                    </span>
                    <div className="text-left hidden sm:block">
                      <div className="text-xs font-normal leading-tight">{stepObj.label}</div>
                      <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{stepObj.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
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
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-blue-200">
                      <MetricsVisualizer />
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center flex flex-col items-center justify-center min-h-[350px] shadow-xs">
                      <AlertCircle className="h-8 w-8 text-slate-350 mb-3 animate-pulse" />
                      <h3 className="text-sm font-bold text-slate-700">Evaluation Dashboard Idle</h3>
                      <p className="text-xs text-slate-500 mt-1 max-w-sm leading-normal">
                        Press "Run BigQuery ML Training" on the left to start compiling your parameters. Once complete, evaluation statistics, loss history curves, and validation details will automatically render here.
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
              <div className="animate-fade-in max-w-4xl mx-auto w-full">
                <DeployPanel />
              </div>
            )}
          </div>
        </div>

        {/* Navigation Step Actions at the Bottom */}
        <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between">
          <div>
            {step > 1 ? (
              <button
                onClick={handlePrevStep}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 px-5 py-2.5 text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous Step
              </button>
            ) : (
              <div />
            )}
          </div>

          <div>
            {step < 4 ? (
              <button
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 text-xs font-semibold cursor-pointer shadow-sm shadow-blue-500/10 transition-all"
              >
                Next Step
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-3xs font-semibold text-emerald-700 uppercase tracking-widest bg-emerald-50 px-3.5 py-2 rounded-lg border border-emerald-200">
                ✓ Pipeline Config & Deployment Ready
              </div>
            )}
          </div>
        </div>
      </main>

      {/* GCP Connection Modal Overlay */}
      {(showGcpModal || !isConnected) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto scrollbar-thin animate-scale-up">
            {isConnected && (
              <button 
                onClick={() => setShowGcpModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg p-1.5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            )}
            <GcpConfigPanel />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200 pt-8 text-center text-3xs text-slate-500 font-mono max-w-7xl mx-auto w-full px-4">
        <p>© 2026 BigQuery ML Playground. Built using Next.js App Router & Tailwind CSS.</p>
        <p className="mt-1">All data modeling transactions are executed inside your GCP billing project.</p>
      </footer>
    </div>
  );
}
