import { ShieldAlert, TrendingUp, CheckCircle, Zap, Calendar, FileText, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { DeadlineTimeline } from "./deadline-timeline";

export function SummaryPanel({ analysis }: { analysis: any }) {
  if (!analysis) return null;

  const stats = [
    { label: "Critical Risks", value: analysis.risks?.length || 0, icon: ShieldAlert, color: "text-red-500", bg: "bg-red-50", border: "border-red-100", accent: "from-red-500 to-rose-500" },
    { label: "Best Practices Met", value: analysis.best_practice_comparisons?.filter((c:any) => c.alignment === 'aligned').length || 0, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100", accent: "from-emerald-500 to-teal-500" },
    { label: "Standard Clauses", value: analysis.clause_analyses?.filter((c:any) => c.is_standard).length || 0, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100", accent: "from-blue-500 to-indigo-500" }
  ];

  return (
    <div className="space-y-8">
      {/* Executive Summary Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
      >
        <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-8 py-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Zap className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Executive Summary</h2>
              <p className="text-slate-300 text-sm">AI-generated contract overview</p>
            </div>
          </div>
        </div>
        <div className="p-8">
          <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
            <p className="text-base leading-relaxed text-slate-700 whitespace-pre-wrap">
              {analysis.summary}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {stats.map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * i }}
            whileHover={{ y: -4, boxShadow: "0 10px 40px -10px rgba(0,0,0,0.1)" }}
            className={`p-6 bg-white rounded-2xl border ${stat.border} flex items-center gap-5 transition-all cursor-default`}
          >
            <div className={`w-14 h-14 bg-gradient-to-br ${stat.bg} border ${stat.border} rounded-2xl flex items-center justify-center shrink-0`}>
              <stat.icon className={`w-6 h-6 ${stat.color}`} />
            </div>
            <div className="flex-1">
              <div className="text-3xl font-bold text-slate-900">{stat.value}</div>
              <div className="text-sm text-slate-500 font-medium">{stat.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Risk Overview Mini-Card */}
      {analysis.risks?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-r from-red-50 to-orange-50 rounded-2xl border border-red-100 p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Attention Required</h3>
                <p className="text-sm text-slate-600">{analysis.risks.length} risk{analysis.risks.length > 1 ? 's' : ''} identified in this contract</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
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