"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutDashboard, Upload, Settings, LogOut, FileText, Workflow, Users, History, Brain, X, Menu } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useAuth } from "@/components/providers/auth-provider";

// Approved workspace only. Cut-list routes (Historical, Team, Workflows,
// Custom KB) stay unlinked and noindex per SEO spec.
const links = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Upload", href: "/upload", icon: Upload },
  { name: "Templates", href: "/templates", icon: FileText },
];

export function Sidebar() {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile Header Button */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-50 md:hidden w-12 h-12 bg-white rounded-xl shadow-lg flex items-center justify-center border border-slate-200"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5 text-slate-600" />
      </button>

      {/* Mobile Overlay */}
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

      {/* Desktop Sidebar */}
      <div className="w-64 h-screen bg-[#0a0d12] text-[#f4f2ec] border-r border-white/10 flex-col shrink-0 hidden md:flex">
        <SidebarContent pathname={pathname} signOut={signOut} />
      </div>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed left-0 top-0 h-screen w-72 bg-[#0a0d12] text-[#f4f2ec] z-50 md:hidden flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <span className="font-serif text-xl font-semibold"><span className="text-[#e02344]">§</span> ClauseGuard.</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="w-10 h-10 rounded-lg hover:bg-slate-100 flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <SidebarContent pathname={pathname} signOut={signOut} mobile onClose={() => setMobileOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function SidebarContent({ 
  pathname, 
  signOut, 
  mobile,
  onClose 
}: { 
  pathname: string; 
  signOut: () => Promise<void>; 
  mobile?: boolean;
  onClose?: () => void;
}) {
  return (
    <>
      {!mobile && (
        <div className="p-6 border-b border-white/10">
          <span className="font-serif text-2xl font-semibold"><span className="text-[#e02344]">§</span> ClauseGuard.</span><p className="mt-2 text-xs text-[#9aa3b2]">Contract search with citations.</p>
        </div>
      )}

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <p className="text-[11px] font-bold text-[#9aa3b2] uppercase tracking-wider mb-4 px-3">Menu</p>
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(link.href + '/');
          return (
            <Link 
              key={link.name} 
              href={link.href} 
              onClick={onClose}
              className="block relative"
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 bg-[#f4f2ec] rounded-full"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <div className={`relative flex items-center px-3 py-3 rounded-full text-sm transition-all hover:translate-x-[3px] ${active ? "text-[#171b22] font-semibold" : "text-[#e8e6df] hover:text-white hover:bg-white/10"}`}>
                <link.icon className={`w-5 h-5 mr-3 ${active ? "text-[#c8102e]" : "text-[#9aa3b2]"}`} />
                {link.name}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-1">
        <Link 
          href="/settings"
          onClick={onClose}
          className={`flex items-center px-3 py-3 text-sm rounded-xl transition-colors ${
            pathname === "/settings" ? "bg-[#f4f2ec] text-[#171b22] font-semibold" : "text-[#e8e6df] hover:text-white hover:bg-white/10"
          }`}
        >
          <Settings className={`w-5 h-5 mr-3 ${pathname === "/settings" ? "text-[#c8102e]" : "text-[#9aa3b2]"}`} />
          Settings
        </Link>
        <button 
          onClick={() => signOut()}
          className="w-full flex items-center px-3 py-3 text-sm rounded-xl transition-colors text-slate-600 hover:text-red-600 hover:bg-red-50"
        >
          <LogOut className="w-5 h-5 mr-3 text-slate-400" />
          Sign Out
        </button>
      </div>
    </>
  );
}