"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { useRef } from 'react';
import Link from 'next/link';
import { 
  ArrowRight, ChevronDown, Check, FileText, Upload, Shield, Zap, Search, Lock
} from 'lucide-react';
import { 
  FEATURES, HOW_IT_WORKS, TESTIMONIALS, PRICING, 
  HeroDocumentAnimation, FeatureCard, TestimonialCard, StatsSection,
  fadeInUp, staggerContainer
} from './components';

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

      {/* Stats Section */}
      <StatsSection />

      {/* Features Section */}
      <section id="features" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <motion.span variants={fadeInUp} className="text-[#0d9488] font-bold uppercase tracking-widest text-sm mb-4 block">
              Features
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1e293b] tracking-tight mb-6">
              Everything You Need for Contract Analysis
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748b] max-w-2xl mx-auto">
              Our AI-powered platform handles the heavy lifting so you can focus on what matters.
            </motion.p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {FEATURES.map((feature, i) => (
              <FeatureCard key={i} feature={feature} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 md:py-32 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-20"
          >
            <motion.span variants={fadeInUp} className="text-[#0d9488] font-bold uppercase tracking-widest text-sm mb-4 block">
              Process
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1e293b] tracking-tight mb-6">
              How It Works
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748b] max-w-xl mx-auto">
              Three simple steps to transform your contract review process.
            </motion.p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-12 max-w-4xl mx-auto">
            {HOW_IT_WORKS.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.15 }}
                viewport={{ once: true }}
                className="relative text-center"
              >
                <div className="w-20 h-20 bg-gradient-to-br from-[#0d9488] to-[#0f766e] rounded-2xl flex items-center justify-center text-white text-3xl font-bold mx-auto mb-8 shadow-lg shadow-[#0d9488]/20">
                  {step.step}
                </div>
                <div className="w-16 h-16 bg-[#ccfbf1] rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <step.icon className="w-7 h-7 text-[#0d9488]" />
                </div>
                <h3 className="text-xl font-bold text-[#1e293b] mb-4">{step.title}</h3>
                <p className="text-[#64748b] leading-relaxed">{step.desc}</p>
                
                {i < 2 && (
                  <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-[#e2e8f0] to-transparent" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-24 md:py-32 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <motion.span variants={fadeInUp} className="text-[#0d9488] font-bold uppercase tracking-widest text-sm mb-4 block">
              Testimonials
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1e293b] tracking-tight">
              Trusted by Legal Professionals
            </motion.h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {TESTIMONIALS.map((testimonial, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                viewport={{ once: true }}
              >
                <TestimonialCard testimonial={testimonial} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 md:py-32 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <motion.span variants={fadeInUp} className="text-[#0d9488] font-bold uppercase tracking-widest text-sm mb-4 block">
              Pricing
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1e293b] tracking-tight mb-6">
              Simple, Transparent Pricing
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748b]">
              Start free. Scale when you&apos;re ready.
            </motion.p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {PRICING.map((plan, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                viewport={{ once: true }}
                className={`relative p-8 rounded-2xl ${
                  plan.highlight 
                    ? 'bg-gradient-to-br from-[#0d9488] to-[#0f766e] text-white shadow-xl shadow-[#0d9488]/20' 
                    : 'bg-white border-2 border-[#e2e8f0]'
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-white text-[#0d9488] text-sm font-bold px-6 py-2 rounded-full shadow-lg">
                    Most Popular
                  </div>
                )}
                
                <h3 className={`text-2xl font-bold mb-2 ${plan.highlight ? 'text-white' : 'text-[#1e293b]'}`}>
                  {plan.name}
                </h3>
                
                <div className="flex items-baseline gap-1 mb-4">
                  {plan.price === "Custom" ? (
                    <span className="text-4xl font-bold text-white">Custom</span>
                  ) : (
                    <>
                      <span className={`text-sm font-semibold ${plan.highlight ? 'text-white/80' : 'text-[#64748b]'}`}>$</span>
                      <span className="text-5xl font-bold text-white">{plan.price}</span>
                      <span className={`text-sm ${plan.highlight ? 'text-white/60' : 'text-[#64748b]'}`}>/{plan.period}</span>
                    </>
                  )}
                </div>
                
                <p className={`text-sm mb-8 ${plan.highlight ? 'text-white/80' : 'text-[#64748b]'}`}>
                  {plan.desc}
                </p>
                
                <ul className="space-y-4 mb-10">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex items-center gap-3 text-sm">
                      <Check className={`w-5 h-5 shrink-0 ${plan.highlight ? 'text-white/90' : 'text-[#0d9488]'}`} />
                      <span className={plan.highlight ? 'text-white/90' : 'text-[#475569]'}>{feature}</span>
                    </li>
                  ))}
                </ul>
                
                <Link href="/dashboard" className="block">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                      plan.highlight 
                        ? 'bg-white text-[#0d9488] hover:bg-slate-50' 
                        : 'bg-[#1e293b] text-white hover:bg-[#152c4a]'
                    }`}
                  >
                    {plan.cta}
                  </motion.button>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 md:py-32 bg-gradient-to-br from-[#1e293b] to-[#0f172a] relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-[#0d9488] rounded-full blur-3xl" />
        </div>
        
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
              Ready to Secure Your Contracts?
            </h2>
            <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-12">
              Join 500+ legal teams using ClauseGuard to automate contract analysis and protect their business.
            </p>
            <Link href="/dashboard">
              <motion.button
                whileHover={{ scale: 1.03, boxShadow: "0 20px 40px -10px rgba(13,148,136,0.4)" }}
                whileTap={{ scale: 0.97 }}
                className="bg-[#0d9488] hover:bg-[#0f766e] text-white px-12 py-5 rounded-xl font-bold text-lg inline-flex items-center gap-3 transition-all shadow-xl shadow-[#0d9488]/30"
              >
                Get Started for Free
                <ArrowRight className="w-6 h-6" />
              </motion.button>
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
  );
}