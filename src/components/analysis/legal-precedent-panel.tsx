"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Scale, Search, ExternalLink, ChevronRight, ChevronDown, Filter, 
  Globe, Building, DollarSign, Calendar, Gavel, AlertTriangle, CheckCircle,
  HelpCircle, Copy, Download, RefreshCw, BookOpen, Lightbulb, Shield,
  TrendingUp, TrendingDown, Minus, Star, Clock, ArrowRight, X, Info
} from "lucide-react";
import { 
  legalPrecedentsDatabase, 
  findRelevantPrecedents, 
  formatPrecedentForRisk,
  getIndustryBenchmark,
  LegalPrecedent 
} from "@/lib/legal-precedents";

interface Risk {
  title: string;
  severity: 'high' | 'medium' | 'low';
  risk_type: string;
  description?: string;
  clause_type?: string;
}

interface LegalPrecedentPanelProps {
  risks?: Risk[];
  onPrecedentClick?: (precedent: LegalPrecedent) => void;
}

function OutcomeBadge({ outcome }: { outcome: LegalPrecedent['outcome'] }) {
  const config = {
    favorable: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle, label: 'Favorable' },
    unfavorable: { bg: 'bg-red-100', text: 'text-red-700', icon: X, label: 'Unfavorable' },
    mixed: { bg: 'bg-amber-100', text: 'text-amber-700', icon: HelpCircle, label: 'Mixed' },
    settled: { bg: 'bg-slate-100', text: 'text-slate-700', icon: Scale, label: 'Settled' }
  };
  
  const { bg, text, icon: Icon, label } = config[outcome];
  
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${bg} ${text}`}>
      <Icon className="w-3.5 h-3.5" />
      {label}
    </span>
  );
}

function PrecedentCard({ precedent, isExpanded, onToggle, onCopy }: { 
  precedent: LegalPrecedent; 
  isExpanded: boolean; 
  onToggle: () => void;
  onCopy: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(formatPrecedentForRisk(precedent));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onCopy();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white rounded-2xl border-2 overflow-hidden transition-all ${
        precedent.outcome === 'favorable' ? 'border-emerald-200' :
        precedent.outcome === 'unfavorable' ? 'border-red-200' :
        'border-slate-200'
      }`}
    >
      {/* Header */}
      <div 
        className="p-5 cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={onToggle}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h4 className="font-semibold text-slate-900">{precedent.case_name}</h4>
              <span className="text-xs text-slate-400">({precedent.year})</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
              <Building className="w-3.5 h-3.5" />
              <span>{precedent.court}</span>
              <span>•</span>
              <span>{precedent.jurisdiction}</span>
            </div>
            <div className="flex items-center gap-2">
              <OutcomeBadge outcome={precedent.outcome} />
              {precedent.settlement_amount && (
                <span className="text-xs px-2 py-1 bg-emerald-50 text-emerald-600 rounded-lg font-medium">
                  {precedent.settlement_amount}
                </span>
              )}
              <span className="flex items-center gap-1 text-xs text-amber-600">
                <Star className="w-3 h-3" />
                {precedent.relevance_score}% match
              </span>
            </div>
          </div>
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            className="text-slate-400 ml-4"
          >
            <ChevronDown className="w-5 h-5" />
          </motion.div>
        </div>
        
        {/* Key Finding Preview */}
        <p className="text-sm text-slate-600 mt-3 line-clamp-2">{precedent.key_finding}</p>
      </div>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-slate-100"
          >
            <div className="p-5 space-y-4">
              {/* What Happened */}
              <div className="p-4 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <Gavel className="w-4 h-4 text-slate-600" />
                  <span className="text-xs font-semibold text-slate-600 uppercase">Ruling Summary</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{precedent.ruling_summary}</p>
              </div>

              {/* Key Finding */}
              <div className={`p-4 rounded-xl border-2 ${
                precedent.outcome === 'favorable' 
                  ? 'bg-emerald-50 border-emerald-200' 
                  : precedent.outcome === 'unfavorable'
                  ? 'bg-red-50 border-red-200'
                  : 'bg-amber-50 border-amber-200'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  <Lightbulb className={`w-4 h-4 ${
                    precedent.outcome === 'favorable' ? 'text-emerald-600' :
                    precedent.outcome === 'unfavorable' ? 'text-red-600' : 'text-amber-600'
                  }`} />
                  <span className={`text-xs font-semibold uppercase ${
                    precedent.outcome === 'favorable' ? 'text-emerald-700' :
                    precedent.outcome === 'unfavorable' ? 'text-red-700' : 'text-amber-700'
                  }`}>Key Finding</span>
                </div>
                <p className="text-sm font-medium text-slate-800 leading-relaxed">{precedent.key_finding}</p>
              </div>

              {/* Industry Benchmark */}
              <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-semibold text-blue-700 uppercase">Industry Standard</span>
                </div>
                {(() => {
                  const benchmark = getIndustryBenchmark(precedent.clause_type);
                  return (
                    <>
                      <p className="text-sm text-slate-700 leading-relaxed mb-3">{benchmark.standard_language}</p>
                      <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium ${
                        benchmark.risk_level === 'low' ? 'bg-emerald-100 text-emerald-700' :
                        benchmark.risk_level === 'medium' ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {benchmark.risk_level.toUpperCase()} RISK
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-2">
                {precedent.tags.map((tag, i) => (
                  <span key={i} className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs">
                    #{tag}
                  </span>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={handleCopy}
                  className="flex-1 py-2 px-4 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  {copied ? 'Copied!' : 'Copy Precedent'}
                </button>
                <a
                  href={precedent.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-4 bg-slate-100 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  View Source
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RiskPrecedentMapping({ risk, precedents }: { risk: Risk; precedents: LegalPrecedent[] }) {
  const [expanded, setExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (precedents.length === 0) return null;

  return (
    <div className="mb-6">
      {/* Risk Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between ${
          risk.severity === 'high' ? 'border-red-200 bg-red-50' :
          risk.severity === 'medium' ? 'border-amber-200 bg-amber-50' :
          'border-emerald-200 bg-emerald-50'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
            risk.severity === 'high' ? 'bg-red-100 text-red-600' :
            risk.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
            'bg-emerald-100 text-emerald-600'
          }`}>
            {risk.severity === 'high' ? <AlertTriangle className="w-5 h-5" /> :
             risk.severity === 'medium' ? <HelpCircle className="w-5 h-5" /> :
             <CheckCircle className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">{risk.title}</h4>
            <p className="text-xs text-slate-500">{precedents.length} relevant precedent{precedents.length > 1 ? 's' : ''}</p>
          </div>
        </div>
        <motion.div
          animate={{ rotate: expanded ? 180 : 0 }}
          className="text-slate-500"
        >
          <ChevronDown className="w-5 h-5" />
        </motion.div>
      </button>

      {/* Precedents */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-3 space-y-3 pl-4 border-l-2 border-emerald-200"
          >
            {precedents.map(precedent => (
              <PrecedentCard
                key={precedent.id}
                precedent={precedent}
                isExpanded={false}
                onToggle={() => {}}
                onCopy={() => {}}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function LegalPrecedentPanel({ risks = [], onPrecedentClick }: LegalPrecedentPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOutcome, setFilterOutcome] = useState<'all' | 'favorable' | 'unfavorable' | 'mixed'>('all');
  const [filterRiskLevel, setFilterRiskLevel] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [showByRisk, setShowByRisk] = useState(true);
  const [expandedPrecedents, setExpandedPrecedents] = useState<Set<string>>(new Set());
  const [searching, setSearching] = useState(false);

  // Search and filter precedents
  const filteredPrecedents = legalPrecedentsDatabase.filter(p => {
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        p.case_name.toLowerCase().includes(query) ||
        p.ruling_summary.toLowerCase().includes(query) ||
        p.tags.some(t => t.includes(query)) ||
        p.clause_type.includes(query);
      if (!matchesSearch) return false;
    }

    // Outcome filter
    if (filterOutcome !== 'all' && p.outcome !== filterOutcome) return false;

    // Risk level filter (based on clause type)
    const benchmark = getIndustryBenchmark(p.clause_type);
    if (filterRiskLevel !== 'all' && benchmark.risk_level !== filterRiskLevel) return false;

    return true;
  });

  // Get precedents for each risk type
  const getPrecedentsForRisk = useCallback((risk: Risk) => {
    const clauseType = risk.clause_type || risk.risk_type;
    return findRelevantPrecedents(clauseType, risk.risk_type, 3);
  }, []);

  // Toggle expanded state
  const toggleExpanded = (id: string) => {
    setExpandedPrecedents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // Copy all precedents for a risk
  const copyRiskPrecedents = async (risk: Risk) => {
    const precedents = getPrecedentsForRisk(risk);
    const text = precedents.map(p => formatPrecedentForRisk(p)).join('\n\n---\n\n');
    await navigator.clipboard.writeText(text);
  };

  // Stats
  const stats = {
    total: legalPrecedentsDatabase.length,
    favorable: legalPrecedentsDatabase.filter(p => p.outcome === 'favorable').length,
    unfavorable: legalPrecedentsDatabase.filter(p => p.outcome === 'unfavorable').length,
    settlement: legalPrecedentsDatabase.filter(p => p.settlement_amount).length
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Scale className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Legal Precedent Lookup</h2>
              <p className="text-slate-300 text-sm">Real court cases and settlements for your risks</p>
            </div>
          </div>
          
          {/* Quick Stats */}
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-slate-400">Total Cases</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-emerald-400">{stats.favorable}</div>
              <div className="text-xs text-slate-400">Favorable</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-400">{stats.unfavorable}</div>
              <div className="text-xs text-slate-400">Unfavorable</div>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative mt-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search precedents by case name, clause type, or tags..."
            className="w-full pl-12 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 mt-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Outcome:</span>
            {(['all', 'favorable', 'unfavorable', 'mixed'] as const).map(filter => (
              <button
                key={filter}
                onClick={() => setFilterOutcome(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filterOutcome === filter
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>
          
          <div className="h-6 w-px bg-white/20" />
          
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Risk:</span>
            {(['all', 'high', 'medium', 'low'] as const).map(filter => (
              <button
                key={filter}
                onClick={() => setFilterRiskLevel(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filterRiskLevel === filter
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>
          
          <label className="flex items-center gap-2 ml-auto text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showByRisk}
              onChange={(e) => setShowByRisk(e.target.checked)}
              className="w-4 h-4 rounded border-white/30"
            />
            Group by risk
          </label>
        </div>
      </div>

      {/* Group by Risk View */}
      {showByRisk && risks.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            Precedents for Identified Risks
          </h3>
          
          {risks.map((risk, i) => {
            const precedents = getPrecedentsForRisk(risk);
            if (precedents.length === 0) return null;
            
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <RiskPrecedentMapping risk={risk} precedents={precedents} />
              </motion.div>
            );
          })}
        </div>
      )}

      {/* All Precedents View */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            All Precedents ({filteredPrecedents.length})
          </h3>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const text = filteredPrecedents.map(p => formatPrecedentForRisk(p)).join('\n\n---\n\n');
                navigator.clipboard.writeText(text);
              }}
              className="px-4 py-2 bg-slate-100 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
            >
              <Copy className="w-4 h-4" />
              Copy All
            </button>
            <button className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-2">
              <Download className="w-4 h-4" />
              Export Report
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {filteredPrecedents.map(precedent => (
            <PrecedentCard
              key={precedent.id}
              precedent={precedent}
              isExpanded={expandedPrecedents.has(precedent.id)}
              onToggle={() => toggleExpanded(precedent.id)}
              onCopy={() => onPrecedentClick?.(precedent)}
            />
          ))}
        </div>

        {filteredPrecedents.length === 0 && (
          <div className="text-center py-12 bg-slate-50 rounded-2xl">
            <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">No precedents match your search criteria</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setFilterOutcome('all');
                setFilterRiskLevel('all');
              }}
              className="mt-4 px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Industry Standards Quick Reference */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl border border-blue-100 p-6">
        <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600" />
          Industry Standards Quick Reference
        </h3>
        
        <div className="grid grid-cols-2 gap-4">
          {[
            { clause: 'Unlimited Liability', risk: 'HIGH', standard: 'Cap at 1-2x annual fees' },
            { clause: 'Auto-Renewal', risk: 'MEDIUM', standard: '30+ day opt-out notice' },
            { clause: 'Indemnification', risk: 'MEDIUM', standard: 'Limit to direct damages only' },
            { clause: 'Confidentiality', risk: 'LOW', standard: 'Specific definitions + exclusions' },
          ].map((item, i) => (
            <div key={i} className="p-4 bg-white rounded-xl border border-blue-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-slate-900">{item.clause}</span>
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                  item.risk === 'HIGH' ? 'bg-red-100 text-red-600' :
                  item.risk === 'MEDIUM' ? 'bg-amber-100 text-amber-600' :
                  'bg-emerald-100 text-emerald-600'
                }`}>
                  {item.risk}
                </span>
              </div>
              <p className="text-xs text-slate-600">{item.standard}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}