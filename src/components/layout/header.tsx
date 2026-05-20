"use client";
import { useState } from "react";
import { Search, User, Menu, X, LayoutDashboard, Upload, Settings, Bell, LogOut, FileText, Workflow, Users, History, Brain } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Logo } from "@/components/ui/logo";
import { useAuth } from "@/components/providers/auth-provider";

const navLinks = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Upload", href: "/upload", icon: Upload },
  { name: "Templates", href: "/templates", icon: FileText },
  { name: "Workflows", href: "/workflows", icon: Workflow },
  { name: "Team", href: "/team", icon: Users },
  { name: "Historical", href: "/historical", icon: History },
  { name: "Custom KB", href: "/custom-kb", icon: Brain },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const userEmail = user?.email || '';

  return (
    <>
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center md:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative w-full max-w-md hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search contracts..." 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors placeholder:text-slate-400 text-slate-900"
            />
          </div>
        </div>
        
        <div className="flex items-center gap-2 md:gap-4">
          <button className="relative p-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center">
            <Bell className="w-5 h-5" />
            <span className="absolute top-3 right-3 w-2 h-2 bg-teal-600 rounded-full" />
          </button>
          
          <div className="h-6 w-px bg-slate-200 hidden sm:block" />
          
          <div 
            className="flex items-center gap-2 md:gap-3 cursor-pointer hover:bg-slate-100 p-2 rounded-lg transition-colors"
            onClick={handleSignOut}
          >
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-slate-900">{userName}</p>
              <p className="text-xs text-slate-500">{userEmail}</p>
            </div>
            <div className="w-9 h-9 bg-gradient-to-br from-slate-800 to-teal-600 rounded-lg flex items-center justify-center text-white">
              <User className="w-4 h-4" />
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/50 z-50 md:hidden"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-72 bg-white z-50 md:hidden shadow-2xl"
            >
              <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
                <Logo variant="full" size="sm" />
                <button 
                  onClick={() => setIsMobileMenuOpen(false)} 
                  className="w-10 h-10 rounded-lg hover:bg-slate-100 flex items-center justify-center min-w-[44px] min-h-[44px]"
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4 px-3">Menu</p>
                {navLinks.map((link) => {
                  const active = pathname === link.href || pathname.startsWith(link.href + '/');
                  return (
                    <Link 
                      key={link.name} 
                      href={link.href} 
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="block relative"
                    >
                      {active && (
                        <motion.div
                          layoutId="header-nav-active"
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

              <div className="p-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-slate-800 to-teal-600 rounded-lg flex items-center justify-center text-white">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{userName}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[140px]">{userEmail}</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleSignOut}
                    className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
                    title="Sign out"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}