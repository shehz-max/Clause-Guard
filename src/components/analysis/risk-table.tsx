import { AlertCircle, AlertTriangle, Info, ShieldAlert, ArrowRight, Lightbulb } from "lucide-react";
import { IdentifiedRisk } from "@/lib/analysis/risk-detector";
import { motion } from "framer-motion";

export function RiskTable({ risks }: { risks: IdentifiedRisk[] }) {
  if (!risks || risks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 rounded-2xl">
        <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center mb-5">
          <Info className="w-8 h-8 text-emerald-600" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">No Significant Risks Found</h3>
        <p className="text-slate-500 max-w-sm">This contract aligns well with standard legal safety protocols.</p>
      </div>
    );
  }

  const sortedRisks = [...risks].sort((a, b) => {
    const sMap = { high: 3, medium: 2, low: 1 };
    return sMap[b.severity as keyof typeof sMap] - sMap[a.severity as keyof typeof sMap];
  });

  const highCount = sortedRisks.filter(r => r.severity === 'high').length;
  const mediumCount = sortedRisks.filter(r => r.severity === 'medium').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-50 to-rose-50 border border-red-200 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Risk Assessment</h2>
            <p className="text-sm text-slate-500">{risks.length} issue{risks.length > 1 ? 's' : ''} identified</p>
          </div>
        </div>
        
        {/* Quick Stats */}
        <div className="flex items-center gap-4">
          {highCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <span className="text-sm font-semibold text-red-600">{highCount} High</span>
            </div>
          )}
          {mediumCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-semibold text-amber-600">{mediumCount} Medium</span>
            </div>
          )}
        </div>
      </div>

      {/* Risk Cards */}
      <div className="space-y-4">
        {sortedRisks.map((risk, i) => (
          <motion.div 
            key={i} 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`group p-6 rounded-2xl border transition-all hover:shadow-lg ${
              risk.severity === 'high' 
                ? 'bg-gradient-to-br from-red-50/50 to-rose-50/50 border-red-200 hover:border-red-300' 
                : risk.severity === 'medium' 
                ? 'bg-gradient-to-br from-amber-50/50 to-orange-50/50 border-amber-200 hover:border-amber-300'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-start gap-5">
              {/* Severity Icon */}
              <div className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${
                risk.severity === 'high' ? 'bg-red-100 text-red-600' : 
                risk.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                'bg-emerald-100 text-emerald-600'
              }`}>
                {risk.severity === 'high' ? <AlertCircle className="w-6 h-6" /> : 
                 risk.severity === 'medium' ? <AlertTriangle className="w-6 h-6" /> :
                 <Info className="w-6 h-6" />}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-3 flex-wrap">
                  <h3 className="text-base font-semibold text-slate-900">{risk.title}</h3>
                  <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg uppercase ${
                    risk.severity === 'high' ? 'bg-red-100 text-red-600' :
                    risk.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                    'bg-emerald-100 text-emerald-600'
                  }`}>
                    {risk.severity} Risk
                  </span>
                </div>
                
                <p className="text-sm text-slate-600 mb-4 leading-relaxed">{risk.description}</p>
                
                {/* Recommendation */}
                <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center gap-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Recommendation</div>
                  </div>
                  <p className="text-sm text-slate-800 font-medium">{risk.recommendation}</p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}