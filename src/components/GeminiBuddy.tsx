"use client";

import React, { useState, useEffect, useRef } from "react";
import { useBq } from "@/context/BqContext";
import { Sparkles, X, Send, Key, HelpCircle, Loader2 } from "lucide-react";

interface Message {
  role: "user" | "buddy";
  text: string;
}

export const GeminiBuddy: React.FC = () => {
  const {
    projectId,
    datasetName,
    activeTableId,
    previewData,
    modelType,
    targetLabel,
    selectedFeatures,
    hyperparameters,
    evalMetrics,
    trainingInfo,
    geminiApiKey,
    saveGeminiApiKey,
    isBuddyOpen,
    setIsBuddyOpen,
    buddyPreQuery,
    setBuddyPreQuery,
  } = useBq();

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "buddy",
      text: "👋 Hi! I'm Gemini, your BQML Buddy. I can analyze your active dataset schema, compare your chosen machine learning model, and guide you through interpreting evaluation charts. Ask me anything!"
    }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Listen to contextual pre-filled queries from the info icons
  useEffect(() => {
    if (buddyPreQuery && isBuddyOpen) {
      sendMessage(buddyPreQuery);
      setBuddyPreQuery(null);
    }
  }, [buddyPreQuery, isBuddyOpen]);

  const sendMessage = async (textToSend: string) => {
    if (!textToSend.trim()) return;

    // Append user message
    const userMsg: Message = { role: "user", text: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/bq/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: textToSend,
          geminiApiKey,
          context: {
            projectId,
            datasetName,
            activeTableId,
            modelType,
            targetLabel,
            selectedFeatures,
            hyperparameters,
            evalMetrics,
            trainingInfo,
          }
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to get reply from Gemini.");
      }

      setMessages((prev) => [...prev, { role: "buddy", text: data.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "buddy", text: `❌ **Error:** ${err.message || "Failed to connect to Gemini API. Please make sure your API key is correct."}` }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputMessage);
  };

  if (!isBuddyOpen) return null;

  return (
    <>
      {/* Backdrop blur overlay */}
      <div 
        onClick={() => setIsBuddyOpen(false)}
        className="fixed inset-0 z-45 bg-slate-950/20 backdrop-blur-xs transition-opacity duration-300"
      />

      {/* Floating Right Drawer */}
      <div className="fixed top-0 right-0 z-50 h-screen w-80 sm:w-96 border-l border-slate-200 bg-white p-5 flex flex-col justify-between shadow-2xl animate-slide-in">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-blue-600 p-2 text-white shadow-sm shadow-blue-500/10">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  Gemini BQML Buddy
                </h2>
                <span className="text-[9px] text-blue-600 font-mono font-bold tracking-wide uppercase">
                  AI Context Assistant
                </span>
              </div>
            </div>

            <button 
              onClick={() => setIsBuddyOpen(false)}
              className="rounded-lg bg-slate-100 p-2 text-slate-500 hover:text-slate-900 border border-slate-200 hover:bg-slate-200 cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Gemini API Key Configuration field */}
          <div className="mt-4 flex items-center justify-between">
            <button
              onClick={() => setShowKeyInput(!showKeyInput)}
              className="text-4xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Key className="h-3 w-3" />
              {geminiApiKey ? "✓ API Key Configured" : "⚙ Set Gemini API Key (Optional)"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    role: "buddy",
                    text: "👋 Chat history cleared. I'm ready for new questions! Ask me anything about your active BigQuery ML workspace."
                  }
                ]);
              }}
              className="text-4xs font-bold uppercase tracking-wider text-rose-650 hover:text-rose-700 hover:underline cursor-pointer"
            >
              Clear History
            </button>
          </div>
            
          {showKeyInput && (
            <div className="mt-2 flex gap-1 animate-fade-in">
              <input
                type="password"
                placeholder="Paste AI Studio API Key..."
                value={geminiApiKey}
                onChange={(e) => saveGeminiApiKey(e.target.value)}
                className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-2xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 scrollbar-thin">
          {messages.map((msg, idx) => (
            <div 
              key={idx} 
              className={`flex items-start gap-2.5 max-w-[85%] ${
                msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
              }`}
            >
              {msg.role === "buddy" && (
                <div className="rounded-md bg-blue-600 p-1.5 text-white shrink-0 mt-0.5 shadow-2xs">
                  <Sparkles className="h-3 w-3" />
                </div>
              )}
              <div className={`rounded-xl px-3.5 py-2 text-xs leading-relaxed shadow-3xs ${
                msg.role === "user" 
                  ? "bg-blue-600 text-white font-semibold" 
                  : "bg-slate-50 border border-slate-200 text-slate-805 whitespace-pre-wrap"
              }`}>
                {msg.text}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex items-center gap-2 text-2xs text-slate-450 italic ml-8 animate-pulse">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              Gemini is thinking...
            </div>
          )}
          <div ref={scrollToBottom} />
        </div>

        {/* Quick Action Suggesters */}
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <span className="text-[9px] font-bold text-slate-450 uppercase tracking-widest block">Suggested Queries</span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { text: "🔍 Analyze my data columns insights", short: "Dataset Insights" },
              { text: "⚙️ Explain my selected model vs other BQML options", short: "Model Comparison" },
              { text: "📊 Interpret my BQML evaluation scores", short: "Score Interpretation" }
            ].map((chip, idx) => (
              <button
                key={idx}
                disabled={isLoading}
                onClick={() => sendMessage(chip.text)}
                className="bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg px-2.5 py-1 text-3xs font-semibold text-blue-600 hover:text-blue-850 hover:bg-slate-100 cursor-pointer transition-colors"
              >
                {chip.short}
              </button>
            ))}
          </div>

          {/* Form Entry */}
          <form onSubmit={handleSend} className="flex gap-2 mt-3">
            <input
              type="text"
              placeholder="Ask Gemini Buddy a question..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 p-2 text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          </form>
        </div>

      </div>
    </>
  );
};
