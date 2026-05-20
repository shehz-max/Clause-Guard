"use client";

import { TeamManagementPanel } from "@/components/analysis/team-management";

export default function TeamPage() {
  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Team Management</h1>
          <p className="text-slate-500 mt-2">Manage team members, roles, and permissions</p>
        </div>
        <TeamManagementPanel />
      </div>
    </div>
  );
}