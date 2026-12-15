"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

// Real delete wired to the ownership-scoped DELETE API, with an inline
// two-step confirm (no alert/confirm dialogs).
export function DeleteContractButton({ id, filename }: { id: string; filename: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onDelete() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/contracts/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Delete failed");
      }
      router.refresh();
    } catch (e: any) {
      setError(e.message || "Delete failed");
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1 text-sm font-medium text-[#8a919d] hover:text-[#c8102e] transition-colors"
        aria-label={`Delete ${filename}`}
      >
        <Trash2 className="w-4 h-4" /> Delete
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span className="text-[#5c6470]">Delete for good?</span>
      <button onClick={onDelete} disabled={busy} className="font-semibold text-[#c8102e] disabled:opacity-50">
        {busy ? "Deleting…" : "Yes, delete"}
      </button>
      <button onClick={() => setConfirming(false)} disabled={busy} className="font-medium text-[#5c6470]">
        Keep
      </button>
      {error && <span className="text-[#c8102e]" role="alert">{error}</span>}
    </span>
  );
}
