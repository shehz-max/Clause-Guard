"use client";

import React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { AuthProvider } from "@/components/providers/auth-provider";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
    <div className="min-h-screen bg-[#f4f2ec] flex">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
    </AuthProvider>
  );
}
