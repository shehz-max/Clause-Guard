import { createClient } from "@/lib/supabase/server";
import { ContractCard, Contract } from "@/components/dashboard/contract-card";
import Link from "next/link";
import { Plus, FileText, Shield, Activity, AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { Suspense } from "react";

export const dynamic = 'force-dynamic';

async function ContractList({ retryKey }: { retryKey: number }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: documents, error } = await (supabase
    .from('documents') as any)
    .select(`
      id, filename, status, created_at,
      analyses ( overall_risk_score, risk_level )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const contracts = (documents as Contract[]) || [];

  if (error) {
    throw error;
  }

  if (contracts.length === 0) {
    return (
      <div className="text-center py-12 sm:py-20 bg-white rounded-2xl border border-slate-200 px-4">
        <div className="w-16 sm:w-20 h-16 sm:h-20 bg-slate-100 rounded-xl flex items-center justify-center mx-auto mb-6">
          <FileText className="w-8 sm:w-10 h-8 sm:h-10 text-slate-400" />
        </div>
        <h3 className="text-xl sm:text-2xl font-semibold text-slate-900 mb-3">No contracts yet</h3>
        <p className="text-slate-500 mb-8 max-w-md mx-auto px-4">Upload your first legal document to get started with AI-powered analysis.</p>
        <Link 
          href="/upload" 
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-5 py-3 rounded-xl transition-all shadow-md hover:shadow-lg min-h-[48px]"
        >
          <Plus className="w-4 h-4" />
          Upload Contract
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
      {contracts.map((contract) => (
        <ContractCard key={contract.id} contract={contract} />
      ))}
    </div>
  );
}

function LoadingContractList() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white rounded-xl border border-[#e2e8f0] p-6 animate-pulse">
          <div className="flex items-center justify-between mb-5">
            <div className="w-12 h-12 bg-[#f1f5f9] rounded-lg" />
            <div className="w-16 h-6 bg-[#f1f5f9] rounded-lg" />
          </div>
          <div className="h-5 bg-[#f1f5f9] rounded-lg w-3/4 mb-3" />
          <div className="h-4 bg-[#f1f5f9] rounded-lg w-1/2" />
        </div>
      ))}
    </div>
  );
}

function ErrorFallback({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div className="bg-white rounded-xl border border-[#dc2626] p-8 text-center">
      <div className="w-14 h-14 bg-[#fee2e2] rounded-full flex items-center justify-center mx-auto mb-5">
        <AlertCircle className="w-7 h-7 text-[#dc2626]" />
      </div>
      <h3 className="text-lg font-semibold text-[#1e293b] mb-2">Unable to Load Contracts</h3>
      <p className="text-[#64748b] mb-6 max-w-sm mx-auto">
        {error.message?.includes('fetch') || error.message?.includes('network')
          ? 'Unable to connect to the database. Please check your internet connection.'
          : error.message || 'An unexpected error occurred.'}
      </p>
      <button
        onClick={retry}
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0d9488] text-white font-medium rounded-xl hover:bg-[#0f766e] transition-all shadow-md hover:shadow-lg"
      >
        <RefreshCw className="w-4 h-4" />
        Try Again
      </button>
    </div>
  );
}

export default async function DashboardPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 sm:mb-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">Contract Dashboard</h1>
              <p className="text-slate-500 mt-1">Manage and analyze your legal documents</p>
            </div>
            <Link 
              href="/upload" 
              className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl transition-all shadow-md hover:shadow-lg w-fit min-h-[48px]"
            >
              <Sparkles className="w-4 h-4" />
              New Analysis
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="col-span-2 lg:col-span-1 bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div className="w-9 sm:w-10 h-9 sm:h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                <FileText className="w-4 sm:w-5 h-4 sm:h-5 text-slate-500" />
              </div>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Total</span>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">-</div>
            <div className="text-xs sm:text-sm text-slate-500 mt-1">Contracts uploaded</div>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div className="w-9 sm:w-10 h-9 sm:h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                <Shield className="w-4 sm:w-5 h-4 sm:h-5 text-emerald-600" />
              </div>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Analyzed</span>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">-</div>
            <div className="text-xs sm:text-sm text-slate-500 mt-1">Completed analysis</div>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div className="w-9 sm:w-10 h-9 sm:h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                <Activity className="w-4 sm:w-5 h-4 sm:h-5 text-amber-600" />
              </div>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Processing</span>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">-</div>
            <div className="text-xs sm:text-sm text-slate-500 mt-1">In progress</div>
          </div>

          <Link href="/upload" className="col-span-2 lg:col-span-1 bg-gradient-to-br from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-600 rounded-xl p-4 sm:p-5 text-white transition-all shadow-md hover:shadow-lg group">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div className="w-9 sm:w-10 h-9 sm:h-10 bg-white/20 rounded-lg flex items-center justify-center group-hover:bg-white/30 transition-colors">
                <Plus className="w-4 sm:w-5 h-4 sm:h-5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-bold">New Analysis</div>
            <div className="text-sm text-white/70 mt-1">Upload a contract</div>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 sm:mb-6">
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900">Recent Contracts</h2>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            All systems operational
          </div>
        </div>

        <Suspense fallback={<LoadingContractList />}>
          <ContractList retryKey={0} />
        </Suspense>
      </div>
    </div>
  );
}