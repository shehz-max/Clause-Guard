import { DeadlineTimeline } from "./deadline-timeline";
import { stripMarkdown } from "@/lib/text/markdown";
import { deriveContractStatus } from "@/lib/contract-status";

export function SummaryPanel({ analysis }: { analysis: any }) {
  if (!analysis) return null;

  const risks = analysis.risks?.length || 0;
  const aligned =
    analysis.best_practice_comparisons?.filter((c: any) => c.alignment === "aligned").length || 0;
  const standard = analysis.clause_analyses?.filter((c: any) => c.is_standard).length || 0;
  // Split detailed vs extractive-fallback wording; the stored
  // coverage_note counts fallback sections as reviewed.
  const derived = deriveContractStatus({
    documentStatus: "analyzed",
    metadata: analysis.metadata,
  });
  const coverageNote = derived.coverage.note;
  const coverageComplete = derived.status === "ready";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#171b22]">Summary</h2>
        <p className="text-sm text-[#5c6470] mt-1">
          {risks} {risks === 1 ? "risk" : "risks"} flagged · {aligned} checklist items aligned ·{" "}
          {standard} clauses with no issue flagged
        </p>
        <p className="mt-4 text-base leading-relaxed text-[#3d4450] whitespace-pre-wrap">
          {stripMarkdown(analysis.summary || "")}
        </p>
        <p className={`mt-4 text-sm leading-relaxed ${coverageComplete ? "text-[#2c4a35]" : "text-[#9a6206]"}`}>
          <span className="font-semibold">{coverageComplete ? "Full review. " : "Partial review. "}</span>
          {coverageNote ||
            "Coverage details were not recorded for this analysis. Re-run analysis to record exactly which sections were reviewed."}
        </p>
        {risks > 0 && (
          <p className="mt-2 text-sm text-[#5c6470]">
            Open the Risks tab for the cited clauses behind each flag.
          </p>
        )}
      </div>

      {analysis.key_dates && analysis.key_dates.length > 0 && (
        <DeadlineTimeline keyDates={analysis.key_dates} />
      )}
    </div>
  );
}
