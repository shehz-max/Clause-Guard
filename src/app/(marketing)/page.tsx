"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowRight, ChevronDown, Check, FileText, Upload, Shield, Zap, Search, Lock
} from 'lucide-react';
import {
  HeroDocumentAnimation,
  fadeInUp, staggerContainer
} from './components';

// Below-the-fold sections are code-split so the hero paints and
// hydrates without waiting for the full landing page bundle.
const BelowFold = dynamic(() => import('./below-fold'));

export default function LandingPage() {
  const heroRef = useRef<HTMLDivElement>(null);

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Hero Section - Clean, Professional, Readable */}
      <section 
        ref={heroRef}
        className="relative min-h-[90vh] flex items-center overflow-hidden bg-gradient-to-b from-white to-slate-50"
      >
        {/* Subtle Background Pattern */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-gradient-to-br from-[#ccfbf1] to-transparent rounded-full blur-3xl -translate-y-1/2" />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 py-20 w-full">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Column - Content */}
            <motion.div 
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="max-w-xl"
            >
              {/* Badge */}
              <motion.div 
                variants={fadeInUp} 
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#ccfbf1] rounded-full text-[#0f766e] text-sm font-semibold mb-8 border border-[#99f6e4]"
              >
                <FileText className="w-4 h-4" />
                AI-Powered Contract Analysis
              </motion.div>

              {/* Headline */}
              <motion.h1 variants={fadeInUp} className="text-5xl md:text-6xl lg:text-7xl font-bold text-[#1e293b] tracking-tight leading-[1.1] mb-8">
                Secure Your Contracts with
                <span className="block bg-gradient-to-r from-[#0d9488] to-[#14b8a6] bg-clip-text text-transparent">
                  AI Intelligence
                </span>
              </motion.h1>

              {/* Subheadline */}
              <motion.p variants={fadeInUp} className="text-xl text-[#64748b] leading-relaxed mb-12 max-w-lg">
                Upload any legal agreement and get instant risk scores, plain-English summaries, and clause benchmarking — all in under 3 seconds.
              </motion.p>

              {/* CTAs */}
              <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-4 mb-16">
                <Link href="/dashboard">
                  <motion.button
                    whileHover={{ scale: 1.02, boxShadow: "0 20px 40px -10px rgba(13,148,136,0.3)" }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-[#0d9488] hover:bg-[#0f766e] text-white px-8 py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#0d9488]/20"
                  >
                    Start Analyzing Free
                    <ArrowRight className="w-5 h-5" />
                  </motion.button>
                </Link>
                <a href="#how-it-works">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-white text-[#1e293b] border-2 border-[#e2e8f0] hover:border-[#0d9488] hover:text-[#0d9488] px-8 py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-2 transition-all"
                  >
                    <Upload className="w-5 h-5" />
                    See How It Works
                  </motion.button>
                </a>
              </motion.div>

              {/* Social Proof */}
              <motion.div variants={fadeInUp} className="flex items-center gap-5">
                <div className="flex -space-x-3">
                  {["S", "M", "E", "A", "J"].map((l, i) => (
                    <motion.div 
                      key={i} 
                      className="w-11 h-11 rounded-full bg-gradient-to-br from-[#1e293b] to-[#0d9488] flex items-center justify-center text-white font-bold text-sm border-2 border-white"
                      whileHover={{ y: -5 }}
                    >
                      {l}
                    </motion.div>
                  ))}
                </div>
                <p className="text-[#64748b]">
                  <span className="font-bold text-[#1e293b]">500+</span> legal teams trust ClauseGuard
                </p>
              </motion.div>
            </motion.div>

            {/* Right Column - Animation */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="hidden lg:flex justify-center items-center"
            >
              <HeroDocumentAnimation />
            </motion.div>
          </div>
        </div>

        {/* Scroll indicator */}
        <motion.div 
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-[#94a3b8]"
        >
          <span className="text-xs font-medium uppercase tracking-wider">Scroll</span>
          <ChevronDown className="w-5 h-5" />
        </motion.div>
      </section>
      <BelowFold />
    </div>
  );
}
