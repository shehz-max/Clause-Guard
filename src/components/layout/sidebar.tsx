"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutDashboard, Upload, Settings, LogOut, FileText, X, Menu } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

// Approved workspace only (15 Dec 2026 dashboard mockups). Cut-list routes
// (Historical, Team, Workflows, Custom KB) stay unlinked.
const links = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Upload", href: "/upload", icon: Upload },
  { name: "Templates", href: "/templates", icon: FileText },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-50 md:hidden w-11 h-11 bg-[#0a0d12] text-[#f4f2ec] rounded-full shadow-lg flex items-center justify-center"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50 z-50 md:hidden"
          />
        )}
      </AnimatePresence>

      <aside className="w-[248px] h-screen sticky top-0 bg-[#0a0d12] text-[#f4f2ec] flex-col shrink-0 hidden md:flex px-[18px] py-7">
        <SidebarContent pathname={pathname} user={user} signOut={signOut} />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed left-0 top-0 h-screen w-[272px] bg-[#0a0d12] text-[#f4f2ec] z-50 md:hidden flex flex-col shadow-2xl px-[18px] py-7"
          >
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-5 right-4 w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center"
              aria-label="Close menu"
            >
              <X className="w-5 h-5 text-[#9aa3b2]" />
            </button>
            <SidebarContent pathname={pathname} user={user} signOut={signOut} onClose={() => setMobileOpen(false)} />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

function SidebarContent({
  pathname,
  user,
  signOut,
  onClose,
}: {
  pathname: string;
  user: any;
  signOut: () => Promise<void>;
  onClose?: () => void;
}) {
  const userName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const initials = userName.split(/\s+/).map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <div className="px-2.5">
        <span className="cg-logo text-[25px]"><b>§</b> ClauseGuard.</span>
        <p className="mt-2 text-[13px] leading-snug text-[#9aa3b2]">
          Contract search with citations.
        </p>
      </div>

      <nav className="mt-9 space-y-1">
        <p className="px-3 mb-2 text-[13px] font-medium text-[#9aa3b2]">Workspace</p>
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(link.href + "/");
          return (
            <Link key={link.name} href={link.href} onClick={onClose} className="block relative">
              {active && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 bg-[#f4f2ec] rounded-full"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <div
                className={`relative flex items-center px-4 py-[11px] rounded-full text-[14.5px] transition-all hover:translate-x-[3px] ${
                  active ? "text-[#171b22] font-semibold" : "text-[#e8e6df] hover:text-white hover:bg-white/10"
                }`}
              >
                <link.icon className={`w-[18px] h-[18px] mr-3 ${active ? "text-[#c8102e]" : "text-[#9aa3b2]"}`} />
                {link.name}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-6">
        <div className="flex items-center gap-3 px-2.5">
          <div className="w-10 h-10 rounded-full bg-[#c8102e] text-white flex items-center justify-center text-sm font-bold shrink-0" aria-hidden>
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight truncate">{userName}</p>
            <p className="text-xs text-[#9aa3b2] leading-tight truncate">{user?.email || ""}</p>
          </div>
        </div>
        <button
          onClick={() => signOut()}
          className="mt-4 w-full flex items-center px-4 py-[11px] text-[14.5px] rounded-full text-[#e8e6df] hover:text-white hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-[18px] h-[18px] mr-3 text-[#9aa3b2]" />
          Sign out
        </button>
        <p className="mt-4 px-2.5 text-xs leading-relaxed text-[#9aa3b2]">
          ClauseGuard finds and cites clauses. It is not legal advice.
        </p>
      </div>
    </>
  );
}
