"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView, useScroll, useTransform } from 'framer-motion';
import Link from 'next/link';
import {
  Shield, Search, Zap, CheckCircle, FileCheck, ShieldAlert,
  ArrowRight, Sparkles, Lock, FileText, Brain, 
  BarChart3, Clock, Check, Menu, X, Play, Users, Star,
  TrendingUp, Upload, Layers, AlertTriangle, Gauge
} from 'lucide-react';
import { Logo } from '@/components/ui/logo';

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
    <div ref={ref} className="text-5xl md:text-6xl font-extrabold text-[#1E3A5F]">
      {prefix}{count.toLocaleString()}{suffix}
    </div>
  );
}

// Enhanced Hero Document Animation with dramatic animations
function HeroDocumentAnimation() {
  const [phase, setPhase] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"]
  });
  
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 5]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [1, 1.05, 1]);
  
  useEffect(() => {
    // Staged animation sequence
    const timers = [
      setTimeout(() => setPhase(1), 300),
      setTimeout(() => setPhase(2), 700),
      setTimeout(() => setPhase(3), 1100),
      setTimeout(() => setPhase(4), 1500),
      setTimeout(() => setPhase(5), 1900),
    ];
    
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <motion.div 
      ref={containerRef}
      style={{ rotate, scale }}
      className="relative w-full max-w-lg mx-auto py-12"
    >
      {/* Glow Effect Behind */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: phase >= 1 ? 0.5 : 0, scale: 1 }}
        transition={{ duration: 1 }}
        className="absolute inset-0 bg-gradient-to-br from-emerald-400/30 via-teal-400/20 to-cyan-400/10 rounded-full blur-3xl -z-10"
      />
      
      {/* Floating Particles */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ 
            opacity: phase >= 2 ? [0, 0.6, 0] : 0, 
            scale: 1,
            y: [0, -30, -60],
            x: [0, (i % 2 === 0 ? 10 : -10), (i % 2 === 0 ? 20 : -20)]
          }}
          transition={{ 
            duration: 3, 
            delay: i * 0.3,
            repeat: Infinity,
            repeatDelay: 2
          }}
          className={`absolute w-2 h-2 bg-emerald-400 rounded-full ${
            i === 0 ? '-top-4 left-1/4' :
            i === 1 ? 'top-1/4 -right-4' :
            i === 2 ? '-right-8 top-1/2' :
            i === 3 ? '-bottom-4 right-1/4' :
            i === 4 ? '-bottom-8 left-1/2' :
            'bottom-0 -left-4'
          }`}
        />
      ))}

      {/* Main Document Card */}
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.9, rotateX: 20 }}
        animate={{ 
          opacity: phase >= 1 ? 1 : 0, 
          y: 0, 
          scale: phase >= 1 ? 1 : 0.9,
          rotateX: 0
        }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white rounded-3xl shadow-2xl border border-slate-200/50 p-8 relative overflow-hidden"
      >
        {/* Top gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
        
        {/* Document Header */}
        <div className="flex items-center gap-4 mb-6">
          <motion.div 
            className="w-12 h-12 bg-gradient-to-br from-[#1E3A5F] to-[#0F766E] rounded-xl flex items-center justify-center shadow-lg"
            animate={{ 
              boxShadow: [
                "0 4px 20px rgba(30,58,95,0.3)",
                "0 4px 30px rgba(15,118,110,0.5)",
                "0 4px 20px rgba(30,58,95,0.3)"
              ]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <FileText className="w-6 h-6 text-white" />
          </motion.div>
          <div>
            <p className="font-bold text-[#1E293B] text-lg">vendor_contract.pdf</p>
            <p className="text-sm text-[#64748B]">14 pages · Analyzed in 2.3s</p>
          </div>
        </div>
        
        {/* Document Lines */}
        <div className="space-y-3 mb-6">
          {[
            { w: 'w-full', delay: 0 },
            { w: 'w-5/6', delay: 0.1 },
            { w: 'w-4/5', delay: 0.2 },
            { w: 'w-3/4', delay: 0.3 },
          ].map((line, i) => (
            <motion.div
              key={i}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: phase >= 2 ? 1 : 0 }}
              transition={{ duration: 0.4, delay: line.delay }}
              className={`h-3 bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 rounded ${line.w}`}
              style={{ transformOrigin: 'left' }}
            />
          ))}
        </div>
        
        {/* Risk Score Display */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1">Risk Score</p>
            <div className="flex items-baseline gap-1">
              <motion.span 
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: phase >= 3 ? 1 : 0, scale: phase >= 3 ? 1 : 0.5 }}
                transition={{ duration: 0.4 }}
                className="text-4xl font-extrabold text-[#E11D48]"
              >
                34
              </motion.span>
              <span className="text-[#64748B] text-lg">/100</span>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.5, rotate: -10 }}
            animate={{ opacity: phase >= 3 ? 1 : 0, scale: 1, rotate: 0 }}
            transition={{ duration: 0.4, type: "spring" }}
            className="px-4 py-2 bg-gradient-to-r from-red-100 to-rose-100 text-[#E11D48] rounded-full text-sm font-bold shadow-sm"
          >
            MEDIUM RISK
          </motion.div>
        </div>
        
        {/* Animated Risk Bar */}
        <div className="mt-4 h-3 bg-slate-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "34%" }}
            transition={{ duration: 0.8, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="h-full bg-gradient-to-r from-red-500 via-rose-500 to-pink-500 rounded-full relative"
          >
            {/* Shine effect */}
            <motion.div
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 1.5, delay: 1, repeat: Infinity, repeatDelay: 2 }}
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
          </motion.div>
        </div>
        
        {/* Scanning Line Animation */}
        <motion.div
          initial={{ top: 0, opacity: 0 }}
          animate={{ 
            top: '100%', 
            opacity: phase >= 2 ? [0, 0.6, 0.6, 0] : 0 
          }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent -translate-y-1"
        />
      </motion.div>
      
      {/* Floating Risk Badge - Top Right */}
      <motion.div
        initial={{ opacity: 0, x: 30, scale: 0.5 }}
        animate={{ opacity: phase >= 4 ? 1 : 0, x: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0, type: "spring", stiffness: 200 }}
        className="absolute -right-6 top-12"
      >
        <motion.div 
          className="bg-gradient-to-r from-red-100 to-rose-100 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm font-bold shadow-lg flex items-center gap-2"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <AlertTriangle className="w-4 h-4" />
          Unlimited Liability
        </motion.div>
      </motion.div>
      
      {/* Floating Risk Badge - Top Left */}
      <motion.div
        initial={{ opacity: 0, x: -30, scale: 0.5 }}
        animate={{ opacity: phase >= 4 ? 1 : 0, x: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1, type: "spring", stiffness: 200 }}
        className="absolute -left-6 top-1/3"
      >
        <motion.div 
          className="bg-gradient-to-r from-amber-100 to-orange-100 border border-amber-200 text-amber-600 px-4 py-3 rounded-xl text-sm font-bold shadow-lg flex items-center gap-2"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        >
          <Clock className="w-4 h-4" />
          5yr Non-compete
        </motion.div>
      </motion.div>
      
      {/* Floating Check Badge - Bottom Right */}
      <motion.div
        initial={{ opacity: 0, x: 30, scale: 0.5 }}
        animate={{ opacity: phase >= 5 ? 1 : 0, x: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.2, type: "spring", stiffness: 200 }}
        className="absolute -right-6 bottom-20"
      >
        <motion.div 
          className="bg-gradient-to-r from-emerald-100 to-teal-100 border border-emerald-200 text-emerald-600 px-4 py-3 rounded-xl text-sm font-bold shadow-lg flex items-center gap-2"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        >
          <CheckCircle className="w-4 h-4" />
          Auto-renewal clause
        </motion.div>
      </motion.div>
      
      {/* Floating Score Badge - Bottom Left */}
      <motion.div
        initial={{ opacity: 0, x: -30, scale: 0.5 }}
        animate={{ opacity: phase >= 5 ? 1 : 0, x: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.3, type: "spring", stiffness: 200 }}
        className="absolute -left-6 bottom-28"
      >
        <motion.div 
          className="bg-white border border-slate-200 text-slate-700 px-4 py-3 rounded-xl text-sm font-bold shadow-lg flex items-center gap-2"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
        >
          <Gauge className="w-4 h-4 text-emerald-500" />
          98% Compliance
        </motion.div>
      </motion.div>
      
      {/* Connecting Lines (dashed) */}
      <motion.svg
        initial={{ opacity: 0 }}
        animate={{ opacity: phase >= 4 ? 0.3 : 0 }}
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <motion.line
          x1="70%"
          y1="30%"
          x2="85%"
          y2="40%"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeDasharray="4 4"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        />
      </motion.svg>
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
      viewport={{ once: true, margin: "-50px" }}
      whileHover={{ y: -8, boxShadow: "0 20px 40px -15px rgba(15,118,110,0.15)" }}
      className="group bg-white rounded-2xl border border-slate-200 p-8 hover:border-emerald-300 transition-all duration-300"
    >
      <motion.div 
        className="w-14 h-14 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-2xl flex items-center justify-center mb-6 group-hover:from-emerald-500 group-hover:to-teal-500 transition-all duration-300"
        whileHover={{ rotate: [0, -10, 10, 0] }}
      >
        <feature.icon className="w-7 h-7 text-emerald-600 group-hover:text-white transition-colors duration-300" />
      </motion.div>
      <h3 className="text-xl font-bold text-[#1E293B] mb-4">{feature.title}</h3>
      <p className="text-[#64748B] leading-relaxed">{feature.desc}</p>
    </motion.div>
  );
}

// Testimonial Card Component
function TestimonialCard({ testimonial }: { testimonial: typeof TESTIMONIALS[0] }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 h-full">
      <div className="flex items-center gap-1 mb-6">
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
          >
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
          </motion.div>
        ))}
      </div>
      <p className="text-[#475569] leading-relaxed mb-8 text-lg">"{testimonial.text}"</p>
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 bg-gradient-to-br from-[#1E3A5F] to-[#0F766E] rounded-full flex items-center justify-center text-white font-bold text-xl">
          {testimonial.avatar}
        </div>
        <div>
          <p className="font-bold text-[#1E293B] text-lg">{testimonial.name}</p>
          <p className="text-[#64748B]">{testimonial.role}, {testimonial.company}</p>
        </div>
      </div>
    </div>
  );
}

// Stats Section
function StatsSection() {
  return (
    <section className="py-20 bg-gradient-to-b from-white to-slate-50 border-y border-slate-200">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-12 md:gap-16">
          <div className="text-center">
            <AnimatedCounter target={500} suffix="+" />
            <p className="text-[#64748B] mt-3 font-medium">Legal Teams</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={98} suffix="%" />
            <p className="text-[#64748B] mt-3 font-medium">Accuracy Rate</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={3} suffix="s" />
            <p className="text-[#64748B] mt-3 font-medium">Avg. Analysis Time</p>
          </div>
          <div className="text-center">
            <AnimatedCounter target={12000} suffix="+" />
            <p className="text-[#64748B] mt-3 font-medium">Contracts Analyzed</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Export all components and data
export { FEATURES, HOW_IT_WORKS, TESTIMONIALS, PRICING, AnimatedCounter, HeroDocumentAnimation, FeatureCard, TestimonialCard, StatsSection, fadeInUp, staggerContainer };