"use client";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SummaryPanel } from "@/components/analysis/summary-panel";
import { RiskTable } from "@/components/analysis/risk-table";
import { ClauseAccordion } from "@/components/analysis/clause-accordion";
import { ChatInterface } from "@/components/chat/chat-interface";
import { DocumentViewer } from "@/components/analysis/document-viewer";
import { PlainEnglishPanel } from "@/components/analysis/plain-english-panel";
import { RiskComparison } from "@/components/analysis/risk-comparison";
import { LegalPrecedentPanel } from "@/components/analysis/legal-precedent-panel";
import { CollaborationPanel } from "@/components/analysis/collaboration-panel";
import { MultiLanguagePanel } from "@/components/analysis/multi-language-panel";
import { CustomKBPanel } from "@/components/analysis/custom-kb-panel";
import { FileText, ShieldAlert, FileCheck, MessageSquare, Loader2, RefreshCw, AlertTriangle, BookOpen, AlignLeft, GitCompare, Scale, Users, Languages, Brain, Building } from "lucide-react";

export function ContractTabs({ document, analysis, allDocuments = [] }: { document: any, analysis: any, allDocuments?: any[] }) {
  const [activeTab, setActiveTab] = useState("summary");
  const [highlightedChunkId, setHighlightedChunkId] = useState<string | null>(null);
  const [activeCitationIndex, setActiveCitationIndex] = useState<number | null>(null);

  // Listen for citation clicks from chat
  useEffect(() => {
    const handleCitationClick = (event: CustomEvent) => {
      const citationIndex = event.detail.citationIndex;
      setActiveCitationIndex(citationIndex);
      // Switch to document tab
      setActiveTab("document");
    };

    window.addEventListener('citation-click', handleCitationClick as EventListener);
    return () => window.removeEventListener('citation-click', handleCitationClick as EventListener);
  }, []);

  const tabs = [
    { id: "summary", label: "Summary", icon: FileText },
    { id: "risks", label: "Risks", icon: ShieldAlert },
    { id: "clauses", label: "Clauses", icon: FileCheck },
    { id: "plain-english", label: "Plain English", icon: AlignLeft },
    { id: "compare", label: "Compare", icon: GitCompare },
    { id: "precedents", label: "Precedents", icon: Scale },
    { id: "document", label: "Document", icon: BookOpen },
    { id: "collaborate", label: "Collaborate", icon: Users },
    { id: "translate", label: "Translate", icon: Languages },
    { id: "custom-kb", label: "Custom KB", icon: Brain },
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
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Tab Navigation - Scrollable on mobile */}
      <div className="relative border-b border-slate-200 bg-slate-50">
        <div className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-3 sm:py-4 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all relative shrink-0 snap-start min-w-[80px] sm:min-w-fit ${
                activeTab === tab.id 
                  ? "text-teal-600 bg-white border-b-2 border-teal-600" 
                  : "text-slate-500 hover:text-slate-700 hover:bg-white/50"
              }`}
            >
              <tab.icon className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>
      
      {/* Tab Content */}
      <div className="min-h-[400px] sm:min-h-[500px]">
        <AnimatePresence mode="wait">
          {activeTab === "summary" && (
            <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <SummaryPanel analysis={analysis} />
            </motion.div>
          )}
          {activeTab === "risks" && (
            <motion.div key="risks" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <RiskTable risks={analysis?.risks || []} />
            </motion.div>
          )}
          {activeTab === "clauses" && (
            <motion.div key="clauses" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <ClauseAccordion 
                clauses={analysis?.clause_analyses || []} 
                comparisons={analysis?.best_practice_comparisons || []}
              />
            </motion.div>
          )}
          {activeTab === "plain-english" && (
            <motion.div key="plain-english" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <PlainEnglishPanel clauses={analysis?.clause_analyses || []} />
            </motion.div>
          )}
          {activeTab === "compare" && (
            <motion.div key="compare" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <RiskComparison documents={allDocuments} currentAnalysis={analysis} />
            </motion.div>
          )}
          {activeTab === "precedents" && (
            <motion.div key="precedents" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <LegalPrecedentPanel risks={analysis?.risks || []} />
            </motion.div>
          )}
          {activeTab === "document" && (
            <motion.div key="document" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <DocumentViewer 
                chunks={document.chunks || []}
                onCitationClick={(chunkId) => setHighlightedChunkId(chunkId)}
                activeCitationIndex={activeCitationIndex}
                onCitationIndexChange={(index) => setActiveCitationIndex(index)}
              />
            </motion.div>
          )}
          {activeTab === "collaborate" && (
            <motion.div key="collaborate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full p-4 sm:p-6 lg:p-8">
              <CollaborationPanel documentId={document?.id} documentName={document?.filename} chunks={document?.chunks} />
            </motion.div>
          )}
          {activeTab === "translate" && (
            <motion.div key="translate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <MultiLanguagePanel clauses={analysis?.clause_analyses || []} />
            </motion.div>
          )}
          {activeTab === "custom-kb" && (
            <motion.div key="custom-kb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              <CustomKBPanel />
            </motion.div>
          )}
          {activeTab === "chat" && (
            <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full flex flex-col p-4 sm:p-6 lg:p-8">
              <ChatInterface documentId={document.id} highlightedChunkId={highlightedChunkId} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}