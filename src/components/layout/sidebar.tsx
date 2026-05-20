"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutDashboard, Upload, Settings, LogOut, FileText, Workflow, Users, History, Brain, X, Menu } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useAuth } from "@/components/providers/auth-provider";

const links = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Upload", href: "/upload", icon: Upload },
  { name: "Templates", href: "/templates", icon: FileText },
  { name: "Workflows", href: "/workflows", icon: Workflow },
  { name: "Team", href: "/team", icon: Users },
  { name: "Historical", href: "/historical", icon: History },
  { name: "Custom KB", href: "/custom-kb", icon: Brain },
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
      <div className="w-64 h-screen bg-white border-r border-slate-200 flex-col shrink-0 hidden md:flex">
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
            className="fixed left-0 top-0 h-screen w-72 bg-white z-50 md:hidden flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <Logo variant="full" size="sm" />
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
        <div className="p-6 border-b border-slate-100">
          <Logo variant="full" size="md" />
        </div>
      )}

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4 px-3">Menu</p>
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
                  className="absolute inset-0 bg-teal-50 rounded-xl"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <div className={`relative flex items-center px-3 py-3 rounded-xl text-sm transition-colors ${active ? "text-teal-600 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"}`}>
                <link.icon className={`w-5 h-5 mr-3 ${active ? "text-teal-600" : "text-slate-400"}`} />
                {link.name}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 space-y-1">
        <Link 
          href="/settings"
          onClick={onClose}
          className={`flex items-center px-3 py-3 text-sm rounded-xl transition-colors ${
            pathname === "/settings" 
              ? "bg-teal-50 text-teal-600 font-semibold" 
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          }`}
        >
          <Settings className={`w-5 h-5 mr-3 ${pathname === "/settings" ? "text-teal-600" : "text-slate-400"}`} />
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