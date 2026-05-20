"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { LayoutDashboard, Upload, Settings, LogOut, FileText, Workflow, Users, History, Brain, Palette } from "lucide-react";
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

  return (
    <div className="w-64 h-screen bg-white border-r border-[#e2e8f0] flex flex-col shrink-0 hidden md:flex">
      <div className="p-6 border-b border-[#f1f5f9]">
        <Logo variant="full" size="md" />
      </div>

      <nav className="flex-1 p-4 space-y-1">
        <p className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider mb-4 px-3">Menu</p>
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(link.href + '/');
          return (
            <Link key={link.name} href={link.href} className="block relative">
              {active && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 bg-[#ccfbf1] rounded-xl"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <div className={`relative flex items-center px-3 py-3 rounded-xl text-sm transition-colors ${active ? "text-[#0d9488] font-semibold" : "text-[#64748b] hover:text-[#1e293b] hover:bg-[#f8fafc]"}`}>
                <link.icon className={`w-5 h-5 mr-3 ${active ? "text-[#0d9488]" : "text-[#94a3b8]"}`} />
                {link.name}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#f1f5f9] space-y-1">
        <Link 
          href="/settings"
          className={`flex items-center px-3 py-3 text-sm rounded-xl transition-colors ${
            pathname === "/settings" 
              ? "bg-[#ccfbf1] text-[#0d9488] font-semibold" 
              : "text-[#64748b] hover:text-[#1e293b] hover:bg-[#f8fafc]"
          }`}
        >
          <Settings className={`w-5 h-5 mr-3 ${pathname === "/settings" ? "text-[#0d9488]" : "text-[#94a3b8]"}`} />
          Settings
        </Link>
        <button 
          onClick={() => signOut()}
          className="w-full flex items-center px-3 py-3 text-sm rounded-xl transition-colors text-[#64748b] hover:text-[#dc2626] hover:bg-red-50"
        >
          <LogOut className="w-5 h-5 mr-3 text-[#94a3b8]" />
          Sign Out
        </button>
      </div>
    </div>
  );
}