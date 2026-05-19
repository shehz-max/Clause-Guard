"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import Link from 'next/link';
import {
  Shield, Search, Zap, CheckCircle, FileCheck, ShieldAlert,
  ArrowRight, Sparkles, Lock, FileText, Brain, 
  BarChart3, Clock, Check, Star, Upload, Layers, AlertTriangle, Gauge
} from 'lucide-react';

// Animation variants
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

// Data
const FEATURES = [
  { icon: Shield, title: "AI Risk Detection", desc: "Advanced neural networks analyze every clause for potential risks and vulnerabilities." },
  { icon: Search, title: "Deep Clause Analysis", desc: "Break down complex legal language into clear, understandable insights." },
  { icon: Zap, title: "Instant Processing", desc: "Get comprehensive analysis in under 3 seconds with our optimized AI pipeline." },
  { icon: Lock, title: "Bank-Grade Security", desc: "End-to-end encryption ensures your sensitive documents remain protected." },
  { icon: BarChart3, title: "Risk Scoring", desc: "0-100 risk scores based on clause severity and industry benchmarks." },
  { icon: Layers, title: "Clause Benchmarking", desc: "Compare against thousands of standard templates and best practices." }
];

const HOW_IT_WORKS = [
  { step: "01", icon: Upload, title: "Upload Contract", desc: "Drag and drop PDF or DOCX files with automatic format detection." },
  { step: "02", icon: Brain, title: "AI Analysis", desc: "Our neural engine reads every clause, identifies risks, and benchmarks." },
  { step: "03", icon: ShieldAlert, title: "Get Report", desc: "Receive comprehensive risk report with actionable recommendations." }
];

const TESTIMONIALS = [
  { name: "Sarah Chen", role: "General Counsel", company: "TechVentures Inc.", text: "ClauseGuard saved our legal team 20+ hours per week on contract reviews. The AI precision is remarkable.", avatar: "SC" },
  { name: "Michael Ross", role: "Partner", company: "Ross & Associates", text: "The risk scoring is incredibly accurate. It's like having an extra associate who never sleeps.", avatar: "MR" },
  { name: "Emily Watson", role: "CEO", company: "StartupFlow", text: "We now review every vendor contract in minutes, not days. This is a game changer.", avatar: "EW" }
];

const PRICING = [
  {
    name: "Starter", price: "0", period: "forever",
    desc: "Perfect for individuals exploring AI contract analysis.",
    features: ["5 analyses/month", "Basic risk scoring", "PDF support", "Email support"],
    cta: "Get Started Free", highlight: false
  },
  {
    name: "Professional", price: "29", period: "per month",
    desc: "For legal professionals who need deeper insights.",
    features: ["Unlimited analyses", "Advanced benchmarking", "AI copilot chat", "Priority processing", "Export reports"],
    cta: "Start 14-day Trial", highlight: true
  },
  {
    name: "Enterprise", price: "Custom", period: "contact us",
    desc: "For teams and firms with advanced requirements.",
    features: ["Everything in Pro", "Custom integrations", "Team management", "SLA guarantee", "Dedicated support"],
    cta: "Contact Sales", highlight: false
  }
];

// Animated Counter Component
function AnimatedCounter({ target, suffix = "", prefix = "" }: { target: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    if (!isInView) return;
    let start = 0;
    const duration = 2000;
    const increment = target / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [isInView, target]);

  return (
    <div ref={ref} className="text-5xl md:text-6xl font-extrabold text-[#1e293b]">
      {prefix}{count.toLocaleString()}{suffix}
    </div>
  );
}

// Hero Document Animation - Clean and Professional
function HeroDocumentAnimation() {
  const [phase, setPhase] = useState(0);
  
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 300),
      setTimeout(() => setPhase(2), 600),
      setTimeout(() => setPhase(3), 900),
      setTimeout(() => setPhase(4), 1200),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <motion.div 
      className="relative w-full max-w-md"
    >
      {/* Main Document Card */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: phase >= 1 ? 1 : 0, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white rounded-2xl shadow-xl border border-[#e2e8f0] p-6 relative overflow-hidden"
      >
        {/* Top accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0d9488] to-[#14b8a6]" />
        
        {/* Document Header */}
        <div className="flex items-center gap-4 mb-5">
          <motion.div 
            className="w-11 h-11 bg-gradient-to-br from-[#1e293b] to-[#334155] rounded-xl flex items-center justify-center"
            animate={{ boxShadow: ["0 4px 12px rgba(30,41,59,0.2)", "0 4px 20px rgba(30,41,59,0.3)", "0 4px 12px rgba(30,41,59,0.2)"] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <FileText className="w-5 h-5 text-white" />
          </motion.div>
          <div>
            <p className="font-bold text-[#1e293b]">vendor_contract.pdf</p>
            <p className="text-xs text-[#64748b]">14 pages · Analyzed in 2.3s</p>
          </div>
        </div>
        
        {/* Document preview lines */}
        <div className="space-y-2.5 mb-5">
          {['w-full', 'w-5/6', 'w-4/5', 'w-3/4'].map((w, i) => (
            <motion.div
              key={i}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: phase >= 2 ? 1 : 0 }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className={`h-2.5 bg-gradient-to-r from-slate-100 to-slate-50 rounded ${w}`}
              style={{ transformOrigin: 'left' }}
            />
          ))}
        </div>
        
        {/* Risk Score Display */}
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider mb-0.5">Risk Score</p>
            <div className="flex items-baseline gap-1">
              <motion.span 
                initial={{ opacity: 0 }}
                animate={{ opacity: phase >= 3 ? 1 : 0 }}
                className="text-3xl font-extrabold text-[#dc2626]"
              >
                34
              </motion.span>
              <span className="text-[#64748b] text-base">/100</span>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: phase >= 3 ? 1 : 0, scale: 1 }}
            className="px-3 py-1.5 bg-[#fee2e2] text-[#dc2626] rounded-full text-xs font-bold"
          >
            MEDIUM RISK
          </motion.div>
        </div>
        
        {/* Animated Risk Bar */}
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "34%" }}
            transition={{ duration: 0.8, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="h-full bg-gradient-to-r from-[#dc2626] to-[#f87171] rounded-full relative overflow-hidden"
          >
            <motion.div
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 1.5, delay: 1, repeat: Infinity, repeatDelay: 3 }}
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent"
            />
          </motion.div>
        </div>
      </motion.div>
      
      {/* Floating Badge - Top Right */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: phase >= 4 ? 1 : 0, x: 0 }}
        transition={{ duration: 0.3 }}
        className="absolute -right-2 top-8"
      >
        <div className="bg-white border border-[#e2e8f0] shadow-md px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2">
          <div className="w-8 h-8 bg-[#fee2e2] rounded-lg flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-[#dc2626]" />
          </div>
          <div>
            <p className="text-[#1e293b]">Unlimited Liability</p>
            <p className="text-xs text-[#64748b]">High risk flag</p>
          </div>
        </div>
      </motion.div>
      
      {/* Floating Badge - Bottom Left */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: phase >= 4 ? 1 : 0, x: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="absolute -left-2 bottom-16"
      >
        <div className="bg-white border border-[#e2e8f0] shadow-md px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2">
          <div className="w-8 h-8 bg-[#d1fae5] rounded-lg flex items-center justify-center">
            <CheckCircle className="w-4 h-4 text-[#059669]" />
          </div>
          <div>
            <p className="text-[#1e293b]">Auto-renewal</p>
            <p className="text-xs text-[#64748b]">Standard clause</p>
          </div>
        </div>
      </motion.div>
      
      {/* Analysis Progress Indicator */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: phase >= 2 ? 1 : 0, y: 0 }}
        transition={{ duration: 0.3 }}
        className="absolute -bottom-4 right-4"
      >
        <div className="bg-[#0d9488] text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg flex items-center gap-2">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Zap className="w-3 h-3" />
          </motion.div>
          Analysis Complete
        </div>
      </motion.div>
    </motion.div>
  );
}

// Feature Card Component
function FeatureCard({ feature, index }: { feature: typeof FEATURES[0]; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      viewport={{ once: true }}
      whileHover={{ y: -6, boxShadow: "0 16px 32px -8px rgba(13,148,136,0.15)" }}
      className="bg-white rounded-2xl border border-[#e2e8f0] p-8 hover:border-[#0d9488] transition-all duration-300 cursor-pointer group"
    >
      <div className="w-14 h-14 bg-[#ccfbf1] rounded-xl flex items-center justify-center mb-6 group-hover:bg-[#0d9488] transition-colors duration-300">
        <feature.icon className="w-7 h-7 text-[#0d9488] group-hover:text-white transition-colors duration-300" />
      </div>
      <h3 className="text-xl font-bold text-[#1e293b] mb-4">{feature.title}</h3>
      <p className="text-[#64748b] leading-relaxed">{feature.desc}</p>
    </motion.div>
  );
}

// Testimonial Card Component
function TestimonialCard({ testimonial }: { testimonial: typeof TESTIMONIALS[0] }) {
  return (
    <div className="bg-white rounded-2xl border border-[#e2e8f0] p-8 h-full">
      <div className="flex items-center gap-1 mb-6">
        {[...Array(5)].map((_, i) => (
          <Star key={i} className="w-5 h-5 fill-amber-400 text-amber-400" />
        ))}
      </div>
      <p className="text-[#475569] leading-relaxed mb-8 text-lg">"{testimonial.text}"</p>
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 bg-gradient-to-br from-[#0d9488] to-[#0f766e] rounded-full flex items-center justify-center text-white font-bold text-xl">
          {testimonial.avatar}
        </div>
        <div>
          <p className="font-bold text-[#1e293b] text-lg">{testimonial.name}</p>
          <p className="text-[#64748b]">{testimonial.role}, {testimonial.company}</p>
        </div>
      </div>
    </div>
  );
}

// Stats Section
function StatsSection() {
  return (
    <section className="py-20 bg-white border-y border-[#e2e8f0]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-12 md:gap-16">
          <div className="text-center">
            <AnimatedCounter target={500} suffix="+" />
            <p className="text-[#64748b] mt-3 font-medium">Legal Teams</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={98} suffix="%" />
            <p className="text-[#64748b] mt-3 font-medium">Accuracy Rate</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={3} suffix="s" />
            <p className="text-[#64748b] mt-3 font-medium">Avg. Analysis Time</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={12000} suffix="+" />
            <p className="text-[#64748b] mt-3 font-medium">Contracts Analyzed</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Export all components and data
export { FEATURES, HOW_IT_WORKS, TESTIMONIALS, PRICING, AnimatedCounter, HeroDocumentAnimation, FeatureCard, TestimonialCard, StatsSection, fadeInUp, staggerContainer };