"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SummaryPanel } from "@/components/analysis/summary-panel";
import { RiskTable } from "@/components/analysis/risk-table";
import { ClauseAccordion } from "@/components/analysis/clause-accordion";
import { ChatInterface } from "@/components/chat/chat-interface";
import { FileText, ShieldAlert, FileCheck, MessageSquare, Loader2, RefreshCw, AlertTriangle } from "lucide-react";

export function ContractTabs({ document, analysis }: { document: any, analysis: any }) {
  const [activeTab, setActiveTab] = useState("summary");

  const tabs = [
    { id: "summary", label: "Summary", icon: FileText },
    { id: "risks", label: "Risks", icon: ShieldAlert },
    { id: "clauses", label: "Clauses", icon: FileCheck },
    { id: "chat", label: "AI Chat", icon: MessageSquare },
  ];

  if (!analysis && activeTab !== "chat") {
    const isFailed = document.status === "error";
    
    return (
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-12 text-center">
        {isFailed ? (
          <>
            <div className="w-14 h-14 rounded-2xl bg-[#fee2e2] flex items-center justify-center mx-auto mb-5 text-[#dc2626]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-[#1e293b] mb-2">Analysis Failed</h3>
            <p className="text-[#64748b] max-w-sm mx-auto mb-6">
              {document.error_message || "We encountered an error while processing this contract."}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button 
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-[#f1f5f9] text-[#475569] font-medium text-sm rounded-xl hover:bg-[#e2e8f0] transition-colors flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
              <button 
                onClick={() => window.location.href = '/dashboard'}
                className="px-5 py-2.5 bg-[#0d9488] hover:bg-[#0f766e] text-white font-medium text-sm rounded-xl transition-all shadow-md hover:shadow-lg"
              >
                Back to Dashboard
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-[#ccfbf1] flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#0d9488] animate-spin" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#1e293b] mb-1">Analyzing Document...</h3>
              <p className="text-[#64748b]">Our AI is scanning and analyzing your contract</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#e2e8f0] overflow-hidden">
      {/* Tab Navigation */}
      <div className="flex border-b border-[#e2e8f0] bg-[#f8fafc] overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-6 py-4 text-sm font-semibold whitespace-nowrap transition-all relative ${
              activeTab === tab.id 
                ? "text-[#0d9488] bg-white border-b-2 border-[#0d9488]" 
                : "text-[#64748b] hover:text-[#1e293b] hover:bg-white/50"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>
      
      {/* Tab Content */}
      <div className="min-h-[500px]">
        <AnimatePresence mode="wait">
          {activeTab === "summary" && (
            <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-6 md:p-8">
              <SummaryPanel analysis={analysis} />
            </motion.div>
          )}
          {activeTab === "risks" && (
            <motion.div key="risks" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-6 md:p-8">
              <RiskTable risks={analysis?.risks || []} />
            </motion.div>
          )}
          {activeTab === "clauses" && (
            <motion.div key="clauses" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-6 md:p-8">
              <ClauseAccordion 
                clauses={analysis?.clause_analyses || []} 
                comparisons={analysis?.best_practice_comparisons || []}
              />
            </motion.div>
          )}
          {activeTab === "chat" && (
            <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full flex flex-col p-6 md:p-8">
              <ChatInterface documentId={document.id} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}