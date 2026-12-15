import { Loader2 } from "lucide-react";
export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-[#5c6470]">
      <Loader2 className="w-8 h-8 animate-spin text-[#c8102e] mb-4" />
      <p className="text-sm">Loading your workspace…</p>
    </div>
  );
}
