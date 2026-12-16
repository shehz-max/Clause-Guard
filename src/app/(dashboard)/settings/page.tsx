"use client";

import Link from "next/link";
import { LogOut, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

// Approved settings (15 Dec 2026 mockups + SEO flows): only controls that
// are real. No API-key or white-label theatre.
export default function SettingsPage() {
  const { user, signOut } = useAuth();
  const userName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";

  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="mb-6">
        <h1 className="text-3xl leading-[1.1] text-[#171b22]">Settings</h1>
        <p className="text-sm text-[#5c6470] mt-1.5">Your account and workspace.</p>
      </div>

      <div className="space-y-4">
        <section className="cg-card p-6">
          <h2 className="text-xl text-[#171b22] mb-4">Account</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#5c6470]">Name</dt>
              <dd className="font-medium text-[#171b22]">{userName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5c6470]">Email</dt>
              <dd className="font-medium text-[#171b22]">{user?.email || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5c6470]">Access</dt>
              <dd className="font-medium text-[#171b22]">Invite-only workspace</dd>
            </div>
          </dl>
          <p className="text-sm text-[#5c6470] mt-5">
            <ShieldCheck className="inline w-4 h-4 text-[#1e7a44] mr-1.5 -mt-0.5" />
            Contracts are visible only to your account. Limits and retention are agreed per client setup.
          </p>
          <div className="flex flex-wrap gap-3 mt-5">
            <Link href="/auth/set-password" className="cg-btn cg-btn-ghost sm">
              <KeyRound className="w-4 h-4" /> Change password
            </Link>
            <button onClick={() => signOut()} className="cg-btn cg-btn-ink sm">
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </section>


        <section className="cg-card p-6 border-[#e5b6bd]">
          <h2 className="text-xl text-[#171b22] mb-2">Delete account</h2>
          <p className="text-sm text-[#5c6470] leading-relaxed mb-5">
            Deleting your account removes your contracts with it. This is handled
            personally so nothing is deleted by accident.
          </p>
          <a
            href="mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20account%20deletion"
            className="cg-btn cg-btn-ghost sm text-[#a30d26]"
          >
            <Trash2 className="w-4 h-4" /> Request deletion by email
          </a>
        </section>
      </div>
    </div>
  );
}
