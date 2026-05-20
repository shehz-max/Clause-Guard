"use client";

import { CustomKBPanel } from "@/components/analysis/custom-kb-panel";

export default function CustomKBPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Custom Knowledge Base</h1>
          <p className="text-slate-500 mt-2">Train the AI on your company&apos;s contract history and standards</p>
        </div>
        <CustomKBPanel />
      </div>
    </div>
  );
}