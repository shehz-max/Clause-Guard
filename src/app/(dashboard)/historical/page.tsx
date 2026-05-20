"use client";

import { HistoricalAnalysisPanel } from "@/components/analysis/historical-analysis";

export default function HistoricalPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Historical Analysis</h1>
          <p className="text-slate-500 mt-2">View trends and patterns across your contract history</p>
        </div>
        <HistoricalAnalysisPanel />
      </div>
    </div>
  );
}