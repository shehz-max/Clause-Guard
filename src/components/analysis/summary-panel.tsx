import { ShieldAlert, TrendingUp, CheckCircle, Zap } from "lucide-react";
import { motion } from "framer-motion";
import { DeadlineTimeline } from "./deadline-timeline";
import { stripMarkdown } from "@/lib/text/markdown";

export function SummaryPanel({ analysis }: { analysis: any }) {
  if (!analysis) return null;


  const stats = [
    {
      label: "Risks flagged",
      value: analysis.risks?.length || 0,
      icon: ShieldAlert,
      color: "text-[#c8102e]",
      bg: "bg-[#fdf0f2]",
      border: "border-red-100"
    },
    {
      label: "Checklist items aligned",
      value: analysis.best_practice_comparisons?.filter((c:any) => c.alignment === 'aligned').length || 0,
      icon: CheckCircle,
      color: "text-[#1e7a44]",
      bg: "bg-[#e7f2ea]",
      border: "border-[#e7f2ea]"
    },
    {
      label: "Clauses with no issue flagged",
      value: analysis.clause_analyses?.filter((c:any) => c.is_standard).length || 0,
      icon: TrendingUp,
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-blue-100"
    }
  ];

  const coverageNote = analysis.metadata?.coverage_note;
  const coverageComplete = analysis.metadata?.coverage_complete;

  return (
    <div className="space-y-8">
      {/* Coverage honesty: analysis reads a bounded head of long
          contracts; say exactly what was reviewed. */}
      <div className={`rounded-2xl border px-5 py-4 text-sm leading-relaxed ${
        coverageComplete
          ? "bg-[#e7f2ea] border-[#cfe3d4] text-[#2c4a35]"
          : "bg-[#f7ecd4] border-[#e8d9ae] text-[#5c4a12]"
      }`}>
        <span className="font-semibold">{coverageComplete ? "Full review. " : "Coverage. "}</span>
        {coverageNote || "Coverage details were not recorded for this analysis. Re-run analysis to record exactly which sections were reviewed."}
      </div>
      {/* Executive Summary Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl border border-[#e2ded2] overflow-hidden shadow-sm"
      >
        <div className="bg-gradient-to-r from-[#171b22] to-[#3d4450] px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
                <Zap className="w-5 sm:w-6 h-5 sm:h-6 text-[#c8102e]" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Executive Summary</h2>
                <p className="text-[#d8d3c6] text-xs sm:text-sm">AI-generated overview of the reviewed sections</p>
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 sm:p-6 lg:p-8">
          <div className="bg-[#f4f2ec] p-6 rounded-xl border border-[#e2ded2]">
            <p className="text-base leading-relaxed text-[#3d4450] whitespace-pre-wrap">
              {stripMarkdown(analysis.summary || "")}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid with Benchmark */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Stats */}
        {stats.map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * (i + 1) }}
            className={`p-6 bg-white rounded-2xl border ${stat.border} flex items-center gap-4`}
          >
            <div className={`w-12 h-12 ${stat.bg} border ${stat.border} rounded-xl flex items-center justify-center shrink-0`}>
              <stat.icon className={`w-5 h-5 ${stat.color}`} />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#171b22]">{stat.value}</div>
              <div className="text-sm text-[#5c6470] font-medium">{stat.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Risk Overview Mini-Card */}
      {analysis.risks?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-r from-red-50 to-orange-50 rounded-2xl border border-red-100 p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#fdf0f2] rounded-xl flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-[#c8102e]" />
              </div>
              <div>
                <h3 className="font-semibold text-[#171b22]">Attention Required</h3>
                <p className="text-sm text-[#3d4450]">{analysis.risks.length} risk{analysis.risks.length > 1 ? 's' : ''} flagged. Open the Risks tab for the cited clauses.</p>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Key Dates Timeline */}
      {analysis.key_dates && analysis.key_dates.length > 0 && (
        <DeadlineTimeline keyDates={analysis.key_dates} />
      )}
    </div>
  );
}