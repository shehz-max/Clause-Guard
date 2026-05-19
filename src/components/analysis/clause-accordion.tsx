import { Check, X, FileText, Scale, AlertTriangle, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

export function ClauseAccordion({ 
  clauses, comparisons 
}: { 
  clauses: any[], 
  comparisons: any[] 
}) {
  return (
    <div className="space-y-10">
      {/* Industry Benchmarking Section */}
      {comparisons.length > 0 && (
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 flex items-center justify-center">
              <Scale className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Industry Benchmarking</h2>
              <p className="text-sm text-slate-500">Contract vs. standard practices</p>
            </div>
          </div>
          
          <div className="grid gap-4">
            {comparisons.map((c, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-blue-200 hover:shadow-md transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
                  <div className="flex-1">
                    <div className="text-xs text-slate-400 mb-1 font-medium uppercase tracking-wider">Topic</div>
                    <div className="font-semibold text-slate-900">{c.topic}</div>
                  </div>
                  <span className={`text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-2 w-fit ${
                    c.alignment === 'aligned' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
                    c.alignment === 'missing' ? 'bg-red-50 text-red-600 border border-red-200' :
                    'bg-amber-50 text-amber-600 border border-amber-200'
                  }`}>
                    {c.alignment === 'aligned' ? <CheckCircle2 className="w-3.5 h-3.5" /> : 
                     c.alignment === 'missing' ? <AlertTriangle className="w-3.5 h-3.5" /> :
                     <Scale className="w-3.5 h-3.5" />}
                    {c.alignment.charAt(0).toUpperCase() + c.alignment.slice(1)}
                  </span>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wider">Your Contract</div>
                    <p className="text-sm text-slate-700">{c.contract_stance}</p>
                  </div>
                  <div className="p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
                    <div className="text-xs text-emerald-600 mb-2 font-medium uppercase tracking-wider">Best Practice</div>
                    <p className="text-sm text-slate-700">{c.best_practice}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* Clause Breakdown Section */}
      <section>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 flex items-center justify-center">
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Clause Breakdown</h2>
            <p className="text-sm text-slate-500">Detailed analysis of each clause</p>
          </div>
        </div>

        {clauses.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 border border-slate-200 rounded-2xl">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500 font-medium">No clause analysis available</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clauses.map((c, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-purple-200 hover:shadow-md transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-slate-900">{c.clause_title}</h3>
                  <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                    c.is_standard 
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                      : 'bg-amber-50 text-amber-600 border border-amber-100'
                  }`}>
                    {c.is_standard ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                    {c.is_standard ? 'Standard' : 'Non-Standard'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{c.plain_english}</p>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}