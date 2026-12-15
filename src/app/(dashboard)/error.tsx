"use client";
import { AlertTriangle, RefreshCw } from "lucide-react";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="cg-card p-12 text-center max-w-xl mx-auto mt-10">
      <div className="w-14 h-14 rounded-2xl bg-[#fdf0f2] flex items-center justify-center mx-auto mb-5 text-[#c8102e]">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h1 className="text-2xl text-[#171b22] mb-2">Something went wrong</h1>
      <p className="text-[#5c6470] mb-6">Your contracts are safe. This page failed to load; please try again.</p>
      <button onClick={reset} className="cg-btn cg-btn-red sm">
        <RefreshCw className="w-4 h-4" /> Try again
      </button>
    </div>
  );
}
