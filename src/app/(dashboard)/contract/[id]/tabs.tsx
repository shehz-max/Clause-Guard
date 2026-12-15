"use client";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import { SummaryPanel } from "@/components/analysis/summary-panel";

// Non-default tab panels are code-split so the contract page does not
// ship every panel's JS up front; each loads on first tab open.
const panelLoading = () => (
  <div className="flex items-center justify-center py-16 text-[#8a919d]">
    <Loader2 className="w-6 h-6 animate-spin" />
  </div>
);
const RiskTable = dynamic(() => import("@/components/analysis/risk-table").then(m => m.RiskTable), { loading: panelLoading });
const ClauseAccordion = dynamic(() => import("@/components/analysis/clause-accordion").then(m => m.ClauseAccordion), { loading: panelLoading });
const ChatInterface = dynamic(() => import("@/components/chat/chat-interface").then(m => m.ChatInterface), { loading: panelLoading });
const DocumentViewer = dynamic(() => import("@/components/analysis/document-viewer").then(m => m.DocumentViewer), { loading: panelLoading });
import { FileText, ShieldAlert, FileCheck, MessageSquare, Loader2, RefreshCw, AlertTriangle, BookOpen } from "lucide-react";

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

  // Containment (15 Dec 2026): mock/theatre tabs cut. Only real,
  // data-backed surfaces remain until each feature passes its own gate.
  const tabs = [
    { id: "summary", label: "Review", icon: FileText },
    { id: "risks", label: "Risks", icon: ShieldAlert },
    { id: "clauses", label: "Clauses", icon: FileCheck },
    { id: "document", label: "Document", icon: BookOpen },
    { id: "chat", label: "Ask", icon: MessageSquare },
  ];

  if (!analysis && activeTab !== "chat") {
    const isFailed = document.status === "error";
    
    return (
      <div className="cg-card p-12 text-center">
        {isFailed ? (
          <>
            <div className="w-14 h-14 rounded-2xl bg-[#fdf0f2] flex items-center justify-center mx-auto mb-5 text-[#c8102e]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-[#171b22] mb-2">Analysis Failed</h3>
            <p className="text-[#5c6470] max-w-sm mx-auto mb-6">
              {document.error_message || "We encountered an error while processing this contract."}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button 
                onClick={() => window.location.reload()}
                className="cg-btn cg-btn-ghost sm"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
              <button 
                onClick={() => window.location.href = '/dashboard'}
                className="px-5 py-2.5 cg-btn cg-btn-red sm transition-all shadow-md hover:shadow-lg"
              >
                Back to Dashboard
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-[#fdf0f2] flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#c8102e] animate-spin" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#171b22] mb-1">Analyzing Document...</h3>
              <p className="text-[#5c6470]">Our AI is scanning and analyzing your contract</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="cg-card overflow-hidden">
      {/* Approved pill tab bar (echoes landing middle pill nav) */}
      <div className="px-4 sm:px-6 pt-5">
        <div className="inline-flex max-w-full overflow-x-auto gap-1 p-1 rounded-full bg-[#f4f2ec] border border-[#e2ded2] scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-semibold whitespace-nowrap rounded-full transition-all hover:-translate-y-px active:scale-[.97] shrink-0 ${
                activeTab === tab.id
                  ? "bg-[#0a0d12] text-[#f4f2ec] shadow-[0_10px_24px_rgba(10,13,18,.25)]"
                  : "text-[#5c6470] hover:text-[#171b22] hover:bg-white"
              }`}
            >
              <tab.icon className={`w-4 h-4 shrink-0 ${activeTab === tab.id ? "text-[#e02344]" : ""}`} />
              {tab.label}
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