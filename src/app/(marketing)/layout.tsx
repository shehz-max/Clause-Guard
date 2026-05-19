"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Logo } from "@/components/ui/logo";
import { ArrowRight, Twitter, Linkedin, Github } from "lucide-react";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc]">
      {/* Header - Clean white with subtle shadow on scroll */}
      <motion.nav
        initial={false}
        animate={{
          backgroundColor: scrolled ? "rgba(255,255,255,0.98)" : "rgba(255,255,255,1)",
          backdropFilter: scrolled ? "blur(12px)" : "blur(0px)",
          boxShadow: scrolled ? "0 1px 3px rgba(0,0,0,0.08)" : "0 0px 0px transparent",
        }}
        transition={{ duration: 0.2 }}
        className="sticky top-0 z-50 w-full border-b border-[#e2e8f0] bg-white"
      >
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <Logo variant="full" size="md" />

            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm font-medium text-[#475569] hover:text-[#0d9488] transition-colors">Features</a>
              <a href="#how-it-works" className="text-sm font-medium text-[#475569] hover:text-[#0d9488] transition-colors">How it Works</a>
              <a href="#testimonials" className="text-sm font-medium text-[#475569] hover:text-[#0d9488] transition-colors">Testimonials</a>
              <a href="#pricing" className="text-sm font-medium text-[#475569] hover:text-[#0d9488] transition-colors">Pricing</a>
            </div>

            <div className="flex items-center gap-4">
              <Link href="/auth/login" className="hidden sm:block text-sm font-medium text-[#475569] hover:text-[#0d9488] transition-colors">
                Sign In
              </Link>
              <Link href="/auth/signup">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="bg-[#0d9488] hover:bg-[#0f766e] text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow-md cursor-pointer"
                >
                  Get Started
                </motion.button>
              </Link>
            </div>
          </div>
        </div>
      </motion.nav>

      <main className="flex-1">{children}</main>

      {/* Footer - Professional, readable */}
      <footer className="bg-[#0f172a] text-white py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
            {/* Brand Column */}
            <div className="md:col-span-2">
              <div className="mb-6">
                <div className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 48 48"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-9 h-9"
                  >
                    <path
                      d="M10 6C10 4.89543 10.8954 4 12 4H28C29.1046 4 30 4.89543 30 6V42C30 43.1046 29.1046 44 28 44H12C10.8954 44 10 43.1046 10 42V6Z"
                      fill="#1e293b"
                    />
                    <path
                      d="M28 4L36 12V6C36 4.89543 35.1046 4 34 4H28Z"
                      fill="#0f172a"
                    />
                    <rect x="14" y="18" width="12" height="2" rx="1" fill="white" fillOpacity="0.9"/>
                    <rect x="14" y="24" width="16" height="2" rx="1" fill="white" fillOpacity="0.6"/>
                    <rect x="14" y="30" width="14" height="2" rx="1" fill="white" fillOpacity="0.6"/>
                    <path
                      d="M34 28L42 32V38C42 40.2091 40.2091 42 38 42H34V28Z"
                      fill="#0d9488"
                    />
                    <path
                      d="M35 36L37 38L41 34"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="flex items-center">
                    <span className="font-bold text-lg text-white">Clause</span>
                    <span className="font-bold text-lg text-[#14b8a6]">Guard</span>
                  </div>
                </div>
              </div>
              <p className="text-[#94a3b8] max-w-sm text-base leading-relaxed mb-6">
                Protecting your business through intelligent legal analysis. ClauseGuard benchmarks and secures your contracts in seconds.
              </p>
              <div className="flex items-center gap-4">
                <a href="#" className="w-10 h-10 bg-[#1e293b] hover:bg-[#334155] rounded-lg flex items-center justify-center transition-colors">
                  <Twitter className="w-4 h-4 text-[#94a3b8] hover:text-white" />
                </a>
                <a href="#" className="w-10 h-10 bg-[#1e293b] hover:bg-[#334155] rounded-lg flex items-center justify-center transition-colors">
                  <Linkedin className="w-4 h-4 text-[#94a3b8] hover:text-white" />
                </a>
                <a href="#" className="w-10 h-10 bg-[#1e293b] hover:bg-[#334155] rounded-lg flex items-center justify-center transition-colors">
                  <Github className="w-4 h-4 text-[#94a3b8] hover:text-white" />
                </a>
              </div>
            </div>
            
            {/* Product Links */}
            <div>
              <h4 className="font-semibold mb-6 text-sm uppercase tracking-wider text-[#64748b]">Product</h4>
              <ul className="space-y-4 text-sm">
                <li><a href="#features" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Features</a></li>
                <li><a href="#pricing" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Pricing</a></li>
                <li><a href="#testimonials" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Testimonials</a></li>
                <li><Link href="/dashboard" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Dashboard</Link></li>
              </ul>
            </div>
            
            {/* Legal Links */}
            <div>
              <h4 className="font-semibold mb-6 text-sm uppercase tracking-wider text-[#64748b]">Legal</h4>
              <ul className="space-y-4 text-sm">
                <li><Link href="#" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Privacy Policy</Link></li>
                <li><Link href="#" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Terms of Service</Link></li>
                <li><Link href="#" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Security</Link></li>
                <li><Link href="#" className="text-[#e2e8f0] hover:text-[#14b8a6] transition-colors">Cookie Policy</Link></li>
              </ul>
            </div>
          </div>
          
          {/* Bottom Bar */}
          <div className="pt-8 border-t border-[#1e293b] flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-[#64748b] text-sm">
              © {new Date().getFullYear()} <span className="text-[#94a3b8] font-medium">ClauseGuard</span>. All rights reserved.
            </p>
            <p className="text-[#64748b] text-sm flex items-center gap-2">
              Built with 
              <span className="text-[#14b8a6] font-medium">Next.js</span> & 
              <span className="text-[#14b8a6] font-medium">AI</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}