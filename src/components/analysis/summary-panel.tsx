import { ShieldAlert, TrendingUp, CheckCircle, Zap, Calendar, ChevronRight, Target, Award } from "lucide-react";
import { motion } from "framer-motion";
import { DeadlineTimeline } from "./deadline-timeline";

function ConfidenceRing({ confidence }: { confidence: number }) {
  const circumference = 2 * Math.PI * 20; // radius = 20
  const strokeDashoffset = circumference - (confidence / 100) * circumference;
  
  const getColor = (conf: number) => {
    if (conf >= 85) return { stroke: '#059669', text: 'text-emerald-600', label: 'High' };
    if (conf >= 70) return { stroke: '#0d9488', text: 'text-teal-600', label: 'Good' };
    return { stroke: '#d97706', text: 'text-amber-600', label: 'Review' };
  };
  
  const color = getColor(confidence);
  
  return (
    <div className="relative w-14 h-14">
      <svg className="w-14 h-14 transform -rotate-90">
        <circle
          cx="28"
          cy="28"
          r="20"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="4"
        />
        <circle
          cx="28"
          cy="28"
          r="20"
          fill="none"
          stroke={color.stroke}
          strokeWidth="4"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={`text-sm font-bold ${color.text}`}>{confidence}%</span>
      </div>
    </div>
  );
}

export function SummaryPanel({ analysis }: { analysis: any }) {
  if (!analysis) return null;

  const metadata = analysis.metadata || {};
  const overallConfidence = metadata.overall_confidence || 85;
  const benchmarkScore = metadata.benchmark_score || 0;

  const stats = [
    { 
      label: "Critical Risks", 
      value: analysis.risks?.length || 0, 
      icon: ShieldAlert, 
      color: "text-red-500", 
      bg: "bg-red-50", 
      border: "border-red-100" 
    },
    { 
      label: "Best Practices Met", 
      value: analysis.best_practice_comparisons?.filter((c:any) => c.alignment === 'aligned').length || 0, 
      icon: CheckCircle, 
      color: "text-emerald-600", 
      bg: "bg-emerald-50", 
      border: "border-emerald-100" 
    },
    { 
      label: "Standard Clauses", 
      value: analysis.clause_analyses?.filter((c:any) => c.is_standard).length || 0, 
      icon: TrendingUp, 
      color: "text-blue-600", 
      bg: "bg-blue-50", 
      border: "border-blue-100" 
    }
  ];

  return (
    <div className="space-y-8">
      {/* Executive Summary Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
      >
        <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
                <Zap className="w-5 sm:w-6 h-5 sm:h-6 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Executive Summary</h2>
                <p className="text-slate-300 text-xs sm:text-sm">AI-generated contract overview</p>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-auto">
              <div className="text-right">
                <div className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wider mb-1">AI Confidence</div>
                <div className="text-xl sm:text-2xl font-bold text-emerald-400">{overallConfidence}%</div>
              </div>
              <ConfidenceRing confidence={overallConfidence} />
            </div>
          </div>
        </div>
        <div className="p-4 sm:p-6 lg:p-8">
          <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
            <p className="text-base leading-relaxed text-slate-700 whitespace-pre-wrap">
              {analysis.summary}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid with Benchmark */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Benchmark Score Card */}
        {benchmarkScore > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0 }}
            className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl border border-indigo-100"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                <Award className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <div className="text-xs text-indigo-600 font-semibold uppercase tracking-wider">Benchmark Score</div>
                <div className="text-sm text-indigo-500">vs. Industry Standards</div>
              </div>
            </div>
            <div className="text-3xl font-bold text-indigo-700 mb-1">{benchmarkScore}%</div>
            <div className="w-full h-2 bg-indigo-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all"
                style={{ width: `${benchmarkScore}%` }}
              />
            </div>
          </motion.div>
        )}
        
        {/* Other Stats */}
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
              <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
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
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-r from-red-50 to-orange-50 rounded-2xl border border-red-100 p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Attention Required</h3>
                <p className="text-sm text-slate-600">{analysis.risks.length} risk{analysis.risks.length > 1 ? 's' : ''} identified with avg {Math.round(analysis.risks.reduce((sum: number, r: any) => sum + (r.confidence || 75), 0) / analysis.risks.length)}% confidence</p>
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