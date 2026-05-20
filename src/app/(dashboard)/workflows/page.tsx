"use client";

import { AutomatedWorkflowsPanel } from "@/components/analysis/automated-workflows";

export default function WorkflowsPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Automated Workflows</h1>
          <p className="text-slate-500 mt-2">Set up automated actions based on contract analysis results</p>
        </div>
        <AutomatedWorkflowsPanel />
      </div>
    </div>
  );
}