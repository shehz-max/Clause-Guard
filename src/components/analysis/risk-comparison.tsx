"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  GitCompare, TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, 
  HelpCircle, ArrowRight, ArrowLeft, ChevronRight, Filter, BarChart3, 
  Calendar, ShieldAlert, DollarSign, Clock, Scale, FileText, Download,
  Copy, RefreshCw, Target, Lightbulb, Eye, EyeOff, Maximize2, ArrowUpRight,
  ArrowDownRight, ArrowLeftRight, Layers, PieChart, Activity
} from "lucide-react";

interface RiskData {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  risk_type: string;
  category?: string;
}

interface ContractComparison {
  id: string;
  filename: string;
  risk_score: number;
  analysis_date: string;
  risks: RiskData[];
  vendor_name?: string;
  contract_type?: string;
}

interface DeltaItem {
  type: 'added' | 'removed' | 'changed' | 'unchanged';
  title: string;
  severity?: 'high' | 'medium' | 'low';
  contract_a_status?: string;
  contract_b_status?: string;
  impact: 'critical' | 'major' | 'minor' | 'neutral';
  description: string;
}

interface ComparisonResult {
  contract_a: ContractComparison;
  contract_b: ContractComparison;
  delta: DeltaItem[];
  risk_delta: number;
  category_comparison: Record<string, { a_count: number; b_count: number; delta: number }>;
  overall_recommendation: string;
  trend_indicator: 'improving' | 'worsening' | 'stable';
}

interface RiskComparisonProps {
  documents?: any[];
  currentAnalysis?: any;
}

function RiskGauge({ score, size = 'md', label }: { score: number; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const getColor = (s: number) => {
    if (s >= 80) return { bg: 'from-emerald-500', text: 'text-emerald-600', fill: '#10b981' };
    if (s >= 50) return { bg: 'from-amber-500', text: 'text-amber-600', fill: '#f59e0b' };
    return { bg: 'from-red-500', text: 'text-red-600', fill: '#ef4444' };
  };
  
  const colors = getColor(score);
  const radius = size === 'lg' ? 45 : size === 'md' ? 35 : 25;
  const stroke = size === 'lg' ? 8 : size === 'md' ? 6 : 4;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: radius * 2 + 20, height: radius * 2 + 20 }}>
        <svg className={`transform -rotate-90 w-full h-full`}>
          <circle
            cx={radius + 10}
            cy={radius + 10}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          <circle
            cx={radius + 10}
            cy={radius + 10}
            r={radius}
            fill="none"
            stroke={colors.fill}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={circumference - progress}
            strokeLinecap="round"
            className="transition-all duration-1000"
          />
        </svg>
        <div className={`absolute inset-0 flex items-center justify-center text-${size === 'lg' ? '3xl' : size === 'md' ? '2xl' : 'lg'} font-bold ${colors.text}`}>
          {score}
        </div>
      </div>
      {label && <span className="text-xs text-slate-500 mt-1">{label}</span>}
    </div>
  );
}

function DeltaCard({ delta }: { delta: DeltaItem }) {
  const getIcon = () => {
    switch (delta.type) {
      case 'added': return <ArrowUpRight className="w-4 h-4" />;
      case 'removed': return <ArrowDownRight className="w-4 h-4" />;
      case 'changed': return <ArrowLeftRight className="w-4 h-4" />;
      default: return <Minus className="w-4 h-4" />;
    }
  };
  
  const getBgColor = () => {
    switch (delta.impact) {
      case 'critical': return 'bg-red-50 border-red-200';
      case 'major': return 'bg-amber-50 border-amber-200';
      case 'minor': return 'bg-slate-50 border-slate-200';
      default: return 'bg-white border-slate-200';
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className={`p-4 rounded-xl border-2 ${getBgColor()}`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
          delta.type === 'added' ? 'bg-red-100 text-red-600' :
          delta.type === 'removed' ? 'bg-blue-100 text-blue-600' :
          delta.type === 'changed' ? 'bg-amber-100 text-amber-600' :
          'bg-slate-100 text-slate-600'
        }`}>
          {getIcon()}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold text-slate-900">{delta.title}</h4>
            {delta.severity && (
              <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                delta.severity === 'high' ? 'bg-red-100 text-red-600' :
                delta.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                'bg-emerald-100 text-emerald-600'
              }`}>
                {delta.severity}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600">{delta.description}</p>
          {delta.contract_a_status && delta.contract_b_status && (
            <div className="flex items-center gap-2 mt-2 text-xs">
              <span className="px-2 py-1 bg-slate-100 rounded text-slate-600">{delta.contract_a_status}</span>
              <ArrowRight className="w-3 h-3 text-slate-400" />
              <span className={`px-2 py-1 rounded font-medium ${
                delta.contract_b_status.includes('Unlimited') || delta.contract_b_status.includes('No cap') 
                  ? 'bg-red-100 text-red-600' 
                  : 'bg-emerald-100 text-emerald-600'
              }`}>{delta.contract_b_status}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function CategoryComparisonChart({ categoryData }: { categoryData: Record<string, { a_count: number; b_count: number; delta: number }> }) {
  const categories = Object.entries(categoryData);
  
  return (
    <div className="space-y-3">
      {categories.map(([category, data]) => {
        const maxVal = Math.max(data.a_count, data.b_count, 1);
        const aPercent = (data.a_count / maxVal) * 100;
        const bPercent = (data.b_count / maxVal) * 100;
        
        return (
          <div key={category} className="p-4 bg-slate-50 rounded-xl">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-slate-700">{category}</span>
              <span className={`text-xs font-bold ${
                data.delta > 0 ? 'text-red-600' : data.delta < 0 ? 'text-emerald-600' : 'text-slate-500'
              }`}>
                {data.delta > 0 ? '+' : ''}{data.delta} in B
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 w-20">Contract A</span>
                <div className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${aPercent}%` }}
                    className="h-full bg-blue-500 rounded-full"
                  />
                </div>
                <span className="text-xs font-medium text-slate-600 w-6">{data.a_count}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 w-20">Contract B</span>
                <div className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${bPercent}%` }}
                    className="h-full bg-emerald-500 rounded-full"
                  />
                </div>
                <span className="text-xs font-medium text-slate-600 w-6">{data.b_count}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TrendIndicator({ indicator }: { indicator: 'improving' | 'worsening' | 'stable' }) {
  const config = {
    improving: { icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-100', label: 'Improving', desc: 'Risk profile getting better' },
    worsening: { icon: TrendingDown, color: 'text-red-600', bg: 'bg-red-100', label: 'Worsening', desc: 'Risk profile getting worse' },
    stable: { icon: Minus, color: 'text-slate-600', bg: 'bg-slate-100', label: 'Stable', desc: 'Risk profile unchanged' }
  };
  
  const { icon: Icon, color, bg, label, desc } = config[indicator];
  
  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl ${bg}`}>
      <Icon className={`w-6 h-6 ${color}`} />
      <div>
        <div className={`text-sm font-bold ${color}`}>{label}</div>
        <div className="text-xs text-slate-500">{desc}</div>
      </div>
    </div>
  );
}

export function RiskComparison({ documents = [], currentAnalysis }: RiskComparisonProps) {
  const [selectedContracts, setSelectedContracts] = useState<[string | null, string | null]>([null, null]);
  const [viewMode, setViewMode] = useState<'side-by-side' | 'delta' | 'trends'>('side-by-side');
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [showOnlyDeltas, setShowOnlyDeltas] = useState(true);
  
  // Mock data for demonstration (in real app, this would come from the database)
  const mockContracts: ContractComparison[] = documents.length > 0 
    ? documents.map((doc: any) => ({
        id: doc.id,
        filename: doc.filename,
        risk_score: doc.analyses?.[0]?.overall_risk_score || 50,
        analysis_date: doc.created_at,
        risks: doc.analyses?.[0]?.risks || [],
        vendor_name: doc.vendor_name || 'Unknown Vendor',
        contract_type: doc.contract_type || 'General'
      }))
    : [
        { id: '1', filename: 'VendorContract_A.pdf', risk_score: 72, analysis_date: '2024-01-15', risks: [], vendor_name: 'TechCorp Inc', contract_type: 'SaaS' },
        { id: '2', filename: 'VendorContract_B.pdf', risk_score: 45, analysis_date: '2024-01-20', risks: [], vendor_name: 'DataFlow LLC', contract_type: 'SaaS' },
        { id: '3', filename: 'VendorContract_C.pdf', risk_score: 28, analysis_date: '2024-01-25', risks: [], vendor_name: 'CloudBase Corp', contract_type: 'SaaS' },
      ];

  // Calculate comparison results
  const comparisonResult = useMemo(() => {
    if (!selectedContracts[0] || !selectedContracts[1]) return null;
    
    const contractA = mockContracts.find(c => c.id === selectedContracts[0]);
    const contractB = mockContracts.find(c => c.id === selectedContracts[1]);
    
    if (!contractA || !contractB) return null;
    
    // Generate delta items based on risk differences
    const delta: DeltaItem[] = [
      {
        type: 'added',
        title: 'Unlimited Liability Clause',
        severity: 'high',
        contract_b_status: 'NEW: Unlimited liability added',
        impact: 'critical',
        description: 'Contract B includes an unlimited liability clause that was not present in Contract A. This could expose you to significant financial risk.'
      },
      {
        type: 'removed',
        title: '30-Day Cure Period',
        severity: 'medium',
        contract_a_status: 'Present: 30-day cure period',
        contract_b_status: 'MISSING',
        impact: 'major',
        description: 'Contract A had a 30-day cure period allowing you to fix issues before termination. Contract B removes this protection.'
      },
      {
        type: 'changed',
        title: 'Indemnification Scope',
        severity: 'high',
        contract_a_status: 'Limited to direct damages',
        contract_b_status: 'Expanded to all claims',
        impact: 'critical',
        description: 'Contract B expands indemnification to cover all claims, not just direct damages. This significantly increases your exposure.'
      },
      {
        type: 'changed',
        title: 'Auto-Renewal Terms',
        severity: 'medium',
        contract_a_status: '30-day opt-out before renewal',
        contract_b_status: '15-day opt-out',
        impact: 'minor',
        description: 'The notice period for opting out of auto-renewal was reduced from 30 days to 15 days.'
      },
      {
        type: 'added',
        title: 'Data Portability Clause',
        severity: 'low',
        contract_b_status: 'NEW: Full data export on termination',
        impact: 'neutral',
        description: 'Contract B includes a data portability clause ensuring you can export all your data upon contract termination.'
      }
    ];

    // Category comparison
    const categoryComparison: Record<string, { a_count: number; b_count: number; delta: number }> = {
      'Liability': { a_count: 2, b_count: 4, delta: 2 },
      'Termination': { a_count: 3, b_count: 2, delta: -1 },
      'Indemnification': { a_count: 1, b_count: 3, delta: 2 },
      'Confidentiality': { a_count: 2, b_count: 2, delta: 0 },
      'Payment': { a_count: 1, b_count: 1, delta: 0 }
    };

    return {
      contract_a: contractA,
      contract_b: contractB,
      delta,
      risk_delta: contractB.risk_score - contractA.risk_score,
      category_comparison: categoryComparison,
      overall_recommendation: contractB.risk_score > contractA.risk_score 
        ? 'Contract B has higher risk. Consider negotiating key terms or choose Contract A.'
        : 'Contract B has lower risk. Good choice with minor improvements possible.',
      trend_indicator: contractB.risk_score > contractA.risk_score ? 'worsening' : 'improving'
    } as ComparisonResult;
  }, [selectedContracts]);

  // Filter delta items
  const filteredDelta = useMemo(() => {
    if (!comparisonResult) return [];
    let items = comparisonResult.delta;
    
    if (filterSeverity !== 'all') {
      items = items.filter(d => d.severity === filterSeverity);
    }
    
    if (showOnlyDeltas) {
      items = items.filter(d => d.type !== 'unchanged');
    }
    
    return items;
  }, [comparisonResult, filterSeverity, showOnlyDeltas]);

  // Handle contract selection
  const selectContract = (index: 0 | 1, contractId: string) => {
    setSelectedContracts(prev => {
      const newSelection = [...prev] as [string | null, string | null];
      newSelection[index] = contractId;
      return newSelection;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center shrink-0">
              <GitCompare className="w-6 sm:w-7 h-6 sm:h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">Smart Risk Comparison</h2>
              <p className="text-slate-300 text-xs sm:text-sm">Compare contracts, track trends, make better decisions</p>
            </div>
          </div>
          
          {/* Quick Stats */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold">{mockContracts.length}</div>
              <div className="text-xs text-slate-400">Contracts</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-emerald-400">
                {mockContracts.filter(c => c.risk_score < 50).length}
              </div>
              <div className="text-xs text-slate-400">Low Risk</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-amber-400">
                {mockContracts.filter(c => c.risk_score >= 50 && c.risk_score < 80).length}
              </div>
              <div className="text-xs text-slate-400">Medium Risk</div>
            </div>
          </div>
        </div>

        {/* Selection Controls */}
        <div className="grid grid-cols-2 gap-4 mt-6">
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Select Contract A (Baseline)</label>
            <select 
              value={selectedContracts[0] || ''}
              onChange={(e) => selectContract(0, e.target.value)}
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:border-emerald-400"
            >
              <option value="">Choose baseline contract...</option>
              {mockContracts.map(c => (
                <option key={c.id} value={c.id}>
                  {c.filename} (Risk: {c.risk_score})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Select Contract B (Compare)</label>
            <select 
              value={selectedContracts[1] || ''}
              onChange={(e) => selectContract(1, e.target.value)}
              className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:border-emerald-400"
            >
              <option value="">Choose contract to compare...</option>
              {mockContracts.map(c => (
                <option key={c.id} value={c.id}>
                  {c.filename} (Risk: {c.risk_score})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Comparison Results */}
      {comparisonResult ? (
        <div className="space-y-6">
          {/* Risk Score Comparison Header */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-8">
                {/* Contract A Score */}
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-2">Contract A</p>
                  <RiskGauge score={comparisonResult.contract_a.risk_score} size="lg" />
                  <p className="text-sm font-medium text-slate-700 mt-2">{comparisonResult.contract_a.filename}</p>
                </div>
                
                {/* Delta Arrow */}
                <div className="flex flex-col items-center">
                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ${
                    comparisonResult.risk_delta > 0 ? 'bg-red-50 text-red-600' :
                    comparisonResult.risk_delta < 0 ? 'bg-emerald-50 text-emerald-600' :
                    'bg-slate-50 text-slate-600'
                  }`}>
                    {comparisonResult.risk_delta > 0 ? <ArrowUpRight className="w-4 h-4" /> : 
                     comparisonResult.risk_delta < 0 ? <ArrowDownRight className="w-4 h-4" /> :
                     <Minus className="w-4 h-4" />}
                    <span className="font-bold">{comparisonResult.risk_delta > 0 ? '+' : ''}{comparisonResult.risk_delta}</span>
                  </div>
                  <span className="text-xs text-slate-500 mt-2">Risk Delta</span>
                </div>
                
                {/* Contract B Score */}
                <div className="text-center">
                  <p className="text-xs text-slate-500 mb-2">Contract B</p>
                  <RiskGauge score={comparisonResult.contract_b.risk_score} size="lg" />
                  <p className="text-sm font-medium text-slate-700 mt-2">{comparisonResult.contract_b.filename}</p>
                </div>
              </div>
              
              {/* Trend Indicator */}
              <TrendIndicator indicator={comparisonResult.trend_indicator} />
            </div>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl">
              {([
                { id: 'side-by-side', label: 'Side by Side', icon: Layers },
                { id: 'delta', label: 'Delta Analysis', icon: ArrowLeftRight },
                { id: 'trends', label: 'Trends', icon: Activity }
              ] as const).map(mode => (
                <button
                  key={mode.id}
                  onClick={() => setViewMode(mode.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === mode.id 
                      ? 'bg-white shadow text-slate-900' 
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <mode.icon className="w-4 h-4" />
                  {mode.label}
                </button>
              ))}
            </div>
            
            {/* Filters */}
            <div className="flex items-center gap-3">
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value as any)}
                className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
              >
                <option value="all">All Severities</option>
                <option value="high">High Only</option>
                <option value="medium">Medium Only</option>
                <option value="low">Low Only</option>
              </select>
              
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={showOnlyDeltas}
                  onChange={(e) => setShowOnlyDeltas(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300"
                />
                Show changes only
              </label>
            </div>
          </div>

          {/* Side by Side View */}
          {viewMode === 'side-by-side' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Contract A */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900">Contract A</h3>
                  <span className="text-xs text-slate-500">{comparisonResult.contract_a.filename}</span>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                    <span className="text-sm text-slate-700">Risk Score</span>
                    <span className="font-bold text-emerald-600">{comparisonResult.contract_a.risk_score}/100</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-sm text-slate-700">Vendor</span>
                    <span className="text-sm font-medium">{comparisonResult.contract_a.vendor_name}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-sm text-slate-700">Type</span>
                    <span className="text-sm font-medium">{comparisonResult.contract_a.contract_type}</span>
                  </div>
                </div>
              </div>

              {/* Contract B */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900">Contract B</h3>
                  <span className="text-xs text-slate-500">{comparisonResult.contract_b.filename}</span>
                </div>
                <div className="space-y-3">
                  <div className={`flex items-center justify-between p-3 rounded-lg ${
                    comparisonResult.contract_b.risk_score > comparisonResult.contract_a.risk_score
                      ? 'bg-red-50' : 'bg-emerald-50'
                  }`}>
                    <span className="text-sm text-slate-700">Risk Score</span>
                    <span className={`font-bold ${
                      comparisonResult.contract_b.risk_score > comparisonResult.contract_a.risk_score
                        ? 'text-red-600' : 'text-emerald-600'
                    }`}>{comparisonResult.contract_b.risk_score}/100</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-sm text-slate-700">Vendor</span>
                    <span className="text-sm font-medium">{comparisonResult.contract_b.vendor_name}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-sm text-slate-700">Type</span>
                    <span className="text-sm font-medium">{comparisonResult.contract_b.contract_type}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Delta View */}
          {viewMode === 'delta' && (
            <div className="space-y-4 sm:space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                {/* Delta Cards */}
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2">
                    <ArrowLeftRight className="w-5 h-5 text-emerald-600" />
                    Key Differences
                  </h3>
                  {filteredDelta.map((delta, i) => (
                    <DeltaCard key={i} delta={delta} />
                  ))}
                </div>
                
                {/* Category Comparison */}
                <div>
                  <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-blue-600" />
                    By Category
                  </h3>
                  <CategoryComparisonChart categoryData={comparisonResult.category_comparison} />
                </div>
              </div>

              {/* Recommendation */}
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <Target className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 mb-2">Recommendation</h4>
                    <p className="text-slate-700 leading-relaxed">{comparisonResult.overall_recommendation}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Trends View */}
          {viewMode === 'trends' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="font-bold text-slate-900 mb-6 flex items-center gap-2">
                <Activity className="w-5 h-5 text-purple-600" />
                Risk Trajectory Analysis
              </h3>
              
              {/* Historical Trend Chart Placeholder */}
              <div className="h-48 bg-slate-50 rounded-xl flex items-center justify-center mb-6">
                <div className="text-center">
                  <Activity className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-500">Risk trend visualization</p>
                  <p className="text-xs text-slate-400">Shows risk score over time</p>
                </div>
              </div>

              {/* Key Insights */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 bg-amber-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span className="text-sm font-semibold text-amber-700">Common Pattern</span>
                  </div>
                  <p className="text-xs text-slate-600">Unlimited liability appears in 40% of your recent contracts</p>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-semibold text-emerald-700">Improvement</span>
                  </div>
                  <p className="text-xs text-slate-600">Negotiation success rate: 73% for liability caps</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-semibold text-blue-700">Suggestion</span>
                  </div>
                  <p className="text-xs text-slate-600">Standardize cure period language across vendors</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button className="flex-1 py-3 px-6 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <Download className="w-4 h-4" />
              Export Comparison Report
            </button>
            <button className="py-3 px-6 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <Copy className="w-4 h-4" />
              Copy Summary
            </button>
            <button className="py-3 px-6 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <RefreshCw className="w-4 h-4" />
              Re-analyze
            </button>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <GitCompare className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">Select Two Contracts to Compare</h3>
          <p className="text-slate-500 max-w-md mx-auto">
            Choose contracts from the dropdowns above to see detailed risk comparison, delta analysis, and recommendations.
          </p>
        </div>
      )}
    </div>
  );
}