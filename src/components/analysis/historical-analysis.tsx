"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { 
  TrendingUp, TrendingDown, Minus, Calendar, BarChart3, LineChart,
  PieChart, Activity, ShieldAlert, Clock, DollarSign, ArrowUpRight,
  ArrowDownRight, ArrowRight, Filter, Download, RefreshCw, Eye,
  ChevronDown, ChevronRight, CheckCircle, AlertTriangle, XCircle,
  FileText, Users, Globe, Target, Zap, Award
} from "lucide-react";

interface ContractTrend {
  month: string;
  avg_risk_score: number;
  contracts_analyzed: number;
  high_risk_count: number;
  avg_confidence: number;
}

interface RiskTrend {
  risk_type: string;
  count: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
}

interface VendorTrend {
  vendor_name: string;
  contracts_count: number;
  avg_risk_score: number;
  trend: 'improving' | 'worsening' | 'stable';
}

interface HistoricalAnalysisPanelProps {
  documents?: any[];
  timeRange?: '30d' | '90d' | '6m' | '1y' | 'all';
}

function RiskScoreTrendChart({ data }: { data: ContractTrend[] }) {
  const maxScore = 100;
  const height = 200;
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-600" />
          Risk Score Trend
        </h3>
        <select className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm">
          <option>Last 6 months</option>
          <option>Last year</option>
        </select>
      </div>
      
      <div className="relative h-48">
        {/* Y-axis labels */}
        <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-slate-400">
          <span>100</span>
          <span>75</span>
          <span>50</span>
          <span>25</span>
          <span>0</span>
        </div>
        
        {/* Chart area */}
        <div className="ml-10 h-full relative">
          {/* Grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className="border-t border-dashed border-slate-100" />
            ))}
          </div>
          
          {/* Trend line */}
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </linearGradient>
            </defs>
            
            {/* Area fill */}
            <path
              d={`M 0 ${height - (data[0]?.avg_risk_score || 50) * 2} ${data.map((d, i) => 
                `L ${(i / (data.length - 1)) * 100}% ${height - d.avg_risk_score * 2}`
              ).join(' ')} L 100% ${height} L 0 ${height} Z`}
              fill="url(#trendGradient)"
            />
            
            {/* Line */}
            <path
              d={`M 0 ${height - (data[0]?.avg_risk_score || 50) * 2} ${data.map((d, i) => 
                `L ${(i / (data.length - 1)) * 100}% ${height - d.avg_risk_score * 2}`
              ).join(' ')}`}
              fill="none"
              stroke="#10b981"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            
            {/* Data points */}
            {data.map((d, i) => (
              <circle
                key={i}
                cx={`${(i / (data.length - 1)) * 100}%`}
                cy={height - d.avg_risk_score * 2}
                r="5"
                fill="#10b981"
                stroke="white"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>
      </div>
      
      {/* X-axis labels */}
      <div className="ml-10 flex justify-between mt-4 text-xs text-slate-500">
        {data.map((d, i) => (
          <span key={i} className="text-center">{d.month}</span>
        ))}
      </div>
    </div>
  );
}

function RiskDistributionChart({ data }: { data: RiskTrend[] }) {
  const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
  const total = data.reduce((sum, d) => sum + d.count, 0);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="font-semibold text-slate-900 mb-6 flex items-center gap-2">
        <PieChart className="w-5 h-5 text-blue-600" />
        Risk Distribution
      </h3>
      
      <div className="flex items-center gap-6">
        {/* Pie chart visualization */}
        <div className="relative w-32 h-32">
          <svg className="w-full h-full transform -rotate-90">
            <circle cx="64" cy="64" r="56" fill="none" stroke="#e2e8f0" strokeWidth="12" />
            {data.reduce((acc, item, i) => {
              const percentage = (item.count / total) * 100;
              const strokeDasharray = `${(percentage / 100) * 351} 351`;
              const offset = acc.offset;
              acc.elements.push(
                <circle
                  key={i}
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth="12"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={-offset}
                />
              );
              acc.offset += (percentage / 100) * 351;
              return acc;
            }, { elements: [], offset: 0 }).elements}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-900">{total}</div>
              <div className="text-xs text-slate-500">Total</div>
            </div>
          </div>
        </div>
        
        {/* Legend */}
        <div className="flex-1 space-y-2">
          {data.map((item, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: colors[i % colors.length] }} />
                <span className="text-sm text-slate-700">{item.risk_type}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900">{item.count}</span>
                <span className={`text-xs ${
                  item.trend === 'up' ? 'text-red-500' : 
                  item.trend === 'down' ? 'text-emerald-500' : 'text-slate-400'
                }`}>
                  {item.trend === 'up' ? '+' : item.trend === 'down' ? '-' : ''}{item.change}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VendorComparisonChart({ data }: { data: VendorTrend[] }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="font-semibold text-slate-900 mb-6 flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-amber-600" />
        Vendor Comparison
      </h3>
      
      <div className="space-y-4">
        {data.map((vendor, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="w-24 text-sm font-medium text-slate-700 truncate">{vendor.vendor_name}</div>
            <div className="flex-1">
              <div className="h-6 bg-slate-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${vendor.avg_risk_score}%` }}
                  className={`h-full rounded-full ${
                    vendor.avg_risk_score >= 70 ? 'bg-red-400' :
                    vendor.avg_risk_score >= 40 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
              </div>
            </div>
            <div className="w-20 text-right">
              <span className={`text-sm font-bold ${
                vendor.avg_risk_score >= 70 ? 'text-red-600' :
                vendor.avg_risk_score >= 40 ? 'text-amber-600' : 'text-emerald-600'
              }`}>
                {vendor.avg_risk_score}
              </span>
            </div>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
              vendor.trend === 'improving' ? 'bg-emerald-100 text-emerald-600' :
              vendor.trend === 'worsening' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-600'
            }`}>
              {vendor.trend === 'improving' ? <ArrowUpRight className="w-4 h-4" /> :
               vendor.trend === 'worsening' ? <ArrowDownRight className="w-4 h-4" /> :
               <Minus className="w-4 h-4" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InsightCard({ title, description, icon, type }: {
  title: string;
  description: string;
  icon: React.ReactNode;
  type: 'positive' | 'negative' | 'neutral';
}) {
  const colors = {
    positive: { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: 'text-emerald-600' },
    negative: { bg: 'bg-red-50', border: 'border-red-200', icon: 'text-red-600' },
    neutral: { bg: 'bg-blue-50', border: 'border-blue-200', icon: 'text-blue-600' }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`p-4 rounded-xl border-2 ${colors[type].bg} ${colors[type].border}`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colors[type].bg}`}>
          <div className={colors[type].icon}>{icon}</div>
        </div>
        <div>
          <h4 className="font-semibold text-slate-900">{title}</h4>
          <p className="text-sm text-slate-600 mt-1">{description}</p>
        </div>
      </div>
    </motion.div>
  );
}

export function HistoricalAnalysisPanel({ documents = [], timeRange = '6m' }: HistoricalAnalysisPanelProps) {
  const [selectedRange, setSelectedRange] = useState<'30d' | '90d' | '6m' | '1y' | 'all'>('6m');
  
  // Mock data for demonstration
  const trendData: ContractTrend[] = [
    { month: 'Aug', avg_risk_score: 58, contracts_analyzed: 4, high_risk_count: 1, avg_confidence: 82 },
    { month: 'Sep', avg_risk_score: 52, contracts_analyzed: 5, high_risk_count: 1, avg_confidence: 85 },
    { month: 'Oct', avg_risk_score: 48, contracts_analyzed: 6, high_risk_count: 1, avg_confidence: 87 },
    { month: 'Nov', avg_risk_score: 45, contracts_analyzed: 3, high_risk_count: 0, avg_confidence: 88 },
    { month: 'Dec', avg_risk_score: 42, contracts_analyzed: 4, high_risk_count: 0, avg_confidence: 90 },
    { month: 'Jan', avg_risk_score: 38, contracts_analyzed: 5, high_risk_count: 0, avg_confidence: 91 },
  ];
  
  const riskData: RiskTrend[] = [
    { risk_type: 'Indemnification', count: 12, change: 15, trend: 'up' },
    { risk_type: 'Liability', count: 8, change: -5, trend: 'down' },
    { risk_type: 'Termination', count: 6, change: 0, trend: 'stable' },
    { risk_type: 'Confidentiality', count: 4, change: -10, trend: 'down' },
    { risk_type: 'Payment Terms', count: 3, change: 5, trend: 'up' },
  ];
  
  const vendorData: VendorTrend[] = [
    { vendor_name: 'TechCorp Inc', contracts_count: 3, avg_risk_score: 35, trend: 'improving' },
    { vendor_name: 'DataFlow LLC', contracts_count: 2, avg_risk_score: 55, trend: 'stable' },
    { vendor_name: 'CloudBase Corp', contracts_count: 2, avg_risk_score: 28, trend: 'improving' },
    { vendor_name: 'SecureOps', contracts_count: 1, avg_risk_score: 72, trend: 'worsening' },
  ];
  
  const insights = [
    {
      title: 'Risk Profile Improving',
      description: 'Your average risk score has decreased by 34% over the last 6 months. Contracts are becoming safer.',
      icon: <TrendingDown className="w-5 h-5" />,
      type: 'positive' as const
    },
    {
      title: 'Indemnification Risks Up',
      description: 'Indemnification clauses increased 15%. Consider adding a cap to new contracts.',
      icon: <AlertTriangle className="w-5 h-5" />,
      type: 'negative' as const
    },
    {
      title: 'Vendor Consistency',
      description: 'You\'ve analyzed 15 contracts with consistent negotiation success across vendors.',
      icon: <CheckCircle className="w-5 h-5" />,
      type: 'positive' as const
    },
    {
      title: 'Confidentiality Improvements',
      description: 'Data protection terms have improved in 10% of contracts over the period.',
      icon: <ShieldAlert className="w-5 h-5" />,
      type: 'positive' as const
    }
  ];
  
  const stats = {
    totalContracts: 21,
    avgRiskScore: 44,
    riskChange: -18,
    highRiskCount: 3,
    avgConfidence: 89,
    bestVendor: 'CloudBase Corp',
    contractsThisMonth: 5
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Activity className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Historical Analysis</h2>
              <p className="text-slate-300 text-sm">Track your contract risk trends over time</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {(['30d', '90d', '6m', '1y', 'all'] as const).map(range => (
              <button
                key={range}
                onClick={() => setSelectedRange(range)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  selectedRange === range
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {range === 'all' ? 'All Time' : range === '6m' ? '6 Months' : range === '1y' ? '1 Year' : range}
              </button>
            ))}
          </div>
        </div>

        {/* Key Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 md:gap-4">
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold">{stats.totalContracts}</div>
            <div className="text-xs sm:text-sm text-slate-400">Total Contracts</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold">{stats.avgRiskScore}</div>
            <div className="text-xs sm:text-sm text-slate-400">Avg Risk Score</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className={`text-lg sm:text-2xl font-bold flex items-center justify-center gap-1 ${
              stats.riskChange < 0 ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {stats.riskChange < 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
              {Math.abs(stats.riskChange)}%
            </div>
            <div className="text-xs sm:text-sm text-slate-400">Change</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className={`text-lg sm:text-2xl font-bold ${stats.highRiskCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {stats.highRiskCount}
            </div>
            <div className="text-xs sm:text-sm text-slate-400">High Risk</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold text-emerald-400">{stats.avgConfidence}%</div>
            <div className="text-xs sm:text-sm text-slate-400">Avg Confidence</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold">{stats.contractsThisMonth}</div>
            <div className="text-xs sm:text-sm text-slate-400">This Month</div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <RiskScoreTrendChart data={trendData} />
        <RiskDistributionChart data={riskData} />
      </div>

      {/* Vendor Comparison */}
      <VendorComparisonChart data={vendorData} />

      {/* AI-Generated Insights */}
      <div>
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-500" />
          AI-Generated Insights
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {insights.map((insight, i) => (
            <InsightCard key={i} {...insight} />
          ))}
        </div>
      </div>

      {/* Recommendations */}
      <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 p-6">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Target className="w-5 h-5 text-emerald-600" />
          Recommendations
        </h3>
        
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-4 bg-white rounded-xl">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-medium text-slate-900">Standardize Liability Caps</h4>
              <p className="text-sm text-slate-600 mt-1">
                Add a 12-month fee cap to your MSA template. This would reduce risk in 80% of future contracts.
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-4 bg-white rounded-xl">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-medium text-slate-900">Review SecureOps Contract</h4>
              <p className="text-sm text-slate-600 mt-1">
                This vendor's risk score has increased 15% over the last quarter. Consider renegotiating key terms.
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-4 bg-white rounded-xl">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-medium text-slate-900">Negotiation Success</h4>
              <p className="text-sm text-slate-600 mt-1">
                Your negotiation success rate is 73%. Keep using the negotiation language feature for consistent results.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Export */}
      <div className="flex items-center gap-3">
        <button className="flex-1 py-3 px-6 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
          <Download className="w-4 h-4" />
          Export Full Report
        </button>
        <button className="py-3 px-6 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh Data
        </button>
      </div>
    </div>
  );
}