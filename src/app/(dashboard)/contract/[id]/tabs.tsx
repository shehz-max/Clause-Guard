"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import { SummaryPanel } from "@/components/analysis/summary-panel";
import { deriveContractStatus } from "@/lib/contract-status";
import { FileText, ShieldAlert, FileCheck, MessageSquare, Loader2, RefreshCw, AlertTriangle, BookOpen } from "lucide-react";

const panelLoading = () => (
  <div className="flex items-center justify-center py-16 text-[#8a919d]">
    <Loader2 className="w-6 h-6 animate-spin" />
  </div>
);
const RiskTable = dynamic(() => import("@/components/analysis/risk-table").then(m => m.RiskTable), { loading: panelLoading });
const ClauseAccordion = dynamic(() => import("@/components/analysis/clause-accordion").then(m => m.ClauseAccordion), { loading: panelLoading });
const ChatInterface = dynamic(() => import("@/components/chat/chat-interface").then(m => m.ChatInterface), { loading: panelLoading });
const DocumentViewer = dynamic(() => import("@/components/analysis/document-viewer").then(m => m.DocumentViewer), { loading: panelLoading });

export interface CitationTarget {
  index: number;
  chunk_id: string;
  page_number?: number | null;
  clause_title?: string | null;
}

export function ContractTabs({ document, analysis }: { document: any; analysis: any }) {
  const router = useRouter();
  const chunks = [...(document.chunks || [])].sort(
    (a: any, b: any) => (a.chunk_index ?? 0) - (b.chunk_index ?? 0)
  );
  const hasChunks = chunks.length > 0;
  // Single derived status, same helper as dashboard/contract page/
  // status API: a terminal-degraded analysis (phase complete, groups
  // failed) is Partial and shows its review, even if documents.status
  // still says "processing"; a genuinely in-flight row never renders
  // as a finished review.
  const derived = deriveContractStatus({
    documentStatus: document.status,
    errorMessage: document.error_message,
    metadata: analysis?.metadata,
  });
  const isFailed = derived.status === "needs_attention";
  const isProcessing = derived.status === "processing";
  const showAnalysis = !!analysis && (derived.status === "ready" || derived.status === "partial");
  const [progressInfo, setProgressInfo] = useState<any>(analysis?.metadata?.progress || null);
  // Split coverage wording from the status poll (detailed vs
  // extractive-fallback sections); seeded from server metadata.
  const [polledCoverage, setPolledCoverage] = useState<any>(null);
  const coverage = polledCoverage || derived.coverage;

  const [activeTab, setActiveTab] = useState("summary");
  const [highlightedChunkId, setHighlightedChunkId] = useState<string | null>(null);
  const [citations, setCitations] = useState<CitationTarget[]>([]);
  const [activeCitationIndex, setActiveCitationIndex] = useState<number | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");

  // Citation click from Ask: jump to Document with the exact chunk.
  useEffect(() => {
    const handler = (event: CustomEvent) => {
      const { citationIndex, chunkId, citationMap } = event.detail || {};
      if (Array.isArray(citationMap)) setCitations(citationMap);
      if (chunkId) setHighlightedChunkId(chunkId);
      setActiveCitationIndex(typeof citationIndex === "number" ? citationIndex : null);
      setActiveTab("document");
    };
    window.addEventListener("citation-click", handler as EventListener);
    return () => window.removeEventListener("citation-click", handler as EventListener);
  }, []);

  // Poll real status while processing; refresh server data when the
  // analysis lands or fails. No infinite spinner, no manual reload.
  useEffect(() => {
    if (!isProcessing) return;
    let stopped = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/contract/status?id=${document.id}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        const status = data?.data?.status;
        const derivedStatus = data?.data?.derived_status;
        if (!stopped && data?.data?.progressInfo) setProgressInfo(data.data.progressInfo);
        if (!stopped && data?.data?.coverage) setPolledCoverage(data.data.coverage);
        if (!stopped && (
          (derivedStatus && derivedStatus !== "processing") ||
          status === "analyzed" || status === "error" || status === "failed"
        )) {
          router.refresh();
        }
      } catch {
        // Keep polling; a transient failure is not a dead end.
      }
    };
    const id = setInterval(tick, 4000);
    tick();
    return () => { stopped = true; clearInterval(id); };
  }, [isProcessing, document.id, router]);

  const retryAnalysis = useCallback(async () => {
    setRetrying(true);
    setRetryError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: document.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Analysis failed again. Please try in a moment.");
      router.refresh();
    } catch (e: any) {
      setRetryError(e.message || "Analysis failed again. Please try in a moment.");
    } finally {
      setRetrying(false);
    }
  }, [document.id, router]);

  const tabs = [
    { id: "summary", label: "Review", icon: FileText },
    { id: "risks", label: "Risks", icon: ShieldAlert },
    { id: "clauses", label: "Clauses", icon: FileCheck },
    { id: "document", label: "Document", icon: BookOpen },
    { id: "chat", label: "Ask", icon: MessageSquare },
  ];

  const processingPanel = (
    <div className="p-12 text-center">
      {isFailed ? (
        <>
          <div className="w-14 h-14 rounded-2xl bg-[#fdf0f2] flex items-center justify-center mx-auto mb-5 text-[#c8102e]">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-[#171b22] mb-2">Analysis failed</h3>
          <p className="text-[#5c6470] max-w-sm mx-auto mb-6">
            {document.error_message || "We could not finish analyzing this contract. Your document is saved and Ask still works on its text."}
          </p>
          {retryError && <p className="text-[#c8102e] text-sm mb-4" role="alert">{retryError}</p>}
          <button onClick={retryAnalysis} disabled={retrying} className="cg-btn cg-btn-red sm disabled:opacity-60">
            <RefreshCw className={`w-4 h-4 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Re-analyzing…" : "Retry analysis"}
          </button>
        </>
      ) : (
        <div className="flex flex-col items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-[#fdf0f2] flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-[#c8102e] animate-spin" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#171b22] mb-1">Analysing your contract, section by section…</h3>
            <p className="text-[#5c6470]">
              {/* Split wording: detailed-reviewed sections only.
                  progressInfo.chunks_reviewed also counts extractive
                  fallback, which is how "Reviewed 31 of 31" appeared
                  next to 4 failed groups. */}
              {(coverage?.progressNote || coverage?.progress_note) ? `${coverage.progressNote || coverage.progress_note} ` : ""}
              Every section is read before the review is shown. This page updates itself; Ask and Document already work.
            </p>
            {progressInfo?.groups_total ? (
              <div className="w-64 max-w-full h-2 rounded-full bg-[#f4f2ec] border border-[#e2ded2] overflow-hidden mx-auto mt-4" role="progressbar" aria-valuenow={progressInfo.percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-[#c8102e] transition-all duration-500" style={{ width: `${progressInfo.percent}%` }} />
              </div>
            ) : null}
            {progressInfo?.groups_total ? (
              <p className="text-xs text-[#5c6470]">
                {progressInfo.detailed_groups ?? progressInfo.groups_done ?? 0} of {progressInfo.groups_total} section groups detailed
                {progressInfo.subgroups_total
                  ? `, ${progressInfo.subgroups_done} of ${progressInfo.subgroups_total} subgroups of the current group done`
                  : ''}
                {progressInfo.failed_groups
                  ? `, ${progressInfo.failed_groups} group${progressInfo.failed_groups === 1 ? '' : 's'} on extractive fallback`
                  : ''}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="cg-card overflow-hidden">
      {showAnalysis && derived.status === "partial" ? (
        <div className="mx-4 sm:mx-6 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f7ecd4] px-4 py-3 text-sm text-[#9a6206]">
          <span>{derived.coverage.note || "Some sections could not be analyzed in detail."}</span>
          <button onClick={retryAnalysis} disabled={retrying} className="cg-btn cg-btn-red sm disabled:opacity-60">
            <RefreshCw className={`w-4 h-4 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Re-analyzing…" : "Retry analysis"}
          </button>
        </div>
      ) : null}
      <div className="px-4 sm:px-6 pt-5">
        <div role="tablist" aria-label="Contract sections" className="inline-flex max-w-full overflow-x-auto gap-1 p-1 rounded-full bg-[#f4f2ec] border border-[#e2ded2] scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab" aria-selected={activeTab === tab.id}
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

      <div className="min-h-[400px] sm:min-h-[500px]">
        <AnimatePresence mode="wait">
          {activeTab === "summary" && (
            <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              {showAnalysis ? <SummaryPanel analysis={analysis} /> : processingPanel}
            </motion.div>
          )}
          {activeTab === "risks" && (
            <motion.div key="risks" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              {showAnalysis ? <RiskTable risks={analysis?.risks || []} coverageNote={derived.coverage.note || undefined} /> : processingPanel}
            </motion.div>
          )}
          {activeTab === "clauses" && (
            <motion.div key="clauses" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              {showAnalysis ? (
                <ClauseAccordion
                  clauses={analysis?.clause_analyses || []}
                  comparisons={analysis?.best_practice_comparisons || []}
                />
              ) : processingPanel}
            </motion.div>
          )}
          {activeTab === "document" && (
            <motion.div key="document" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 sm:p-6 lg:p-8">
              {hasChunks ? (
                <DocumentViewer
                  chunks={chunks}
                  citations={citations.map(c => ({ index: c.index, chunk_id: c.chunk_id, text: c.clause_title || "" }))}
                  highlightedChunkId={highlightedChunkId}
                  onCitationClick={(chunkId) => setHighlightedChunkId(chunkId)}
                  activeCitationIndex={activeCitationIndex}
                  onCitationIndexChange={(index) => setActiveCitationIndex(index)}
                />
              ) : processingPanel}
            </motion.div>
          )}
        </AnimatePresence>
        {/* Ask stays mounted so switching tabs never wipes the conversation */}
        <div className={activeTab === "chat" ? "h-full flex flex-col p-4 sm:p-6 lg:p-8" : "hidden"}>
          {hasChunks ? (
            <ChatInterface documentId={document.id} documentName={document.filename} chunks={chunks} />
          ) : (
            <div className="p-4 sm:p-6 lg:p-8">{processingPanel}</div>
          )}
        </div>
      </div>
    </div>
  );
}
