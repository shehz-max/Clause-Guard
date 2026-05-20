"use client";

import { TemplateManager } from "@/components/analysis/template-manager";

export default function TemplatesPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Contract Templates</h1>
          <p className="text-slate-500 mt-2">Browse, customize, and export professional contract templates</p>
        </div>
        <TemplateManager />
      </div>
    </div>
  );
}