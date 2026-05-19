"use client";

import React from 'react';
import { motion, useScroll, useTransform, useInView } from 'framer-motion';
import { useRef } from 'react';
import Link from 'next/link';
import { 
  ArrowRight, ChevronDown, Check, FileText, Upload
} from 'lucide-react';
import { 
  FEATURES, HOW_IT_WORKS, TESTIMONIALS, PRICING, 
  HeroDocumentAnimation, FeatureCard, TestimonialCard, StatsSection,
  fadeInUp, staggerContainer
} from './components';

export default function LandingPage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"]
  });
  
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 0.5], [0, 100]);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      
      {/* Hero Section */}
      <section 
        ref={heroRef}
        className="relative min-h-screen flex items-center overflow-hidden"
      >
        {/* Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-gradient-to-br from-emerald-200/30 to-teal-200/20 rounded-full blur-3xl -translate-y-1/2" />
          <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-blue-200/20 rounded-full blur-3xl translate-y-1/2" />
          
          {/* Grid Pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(226,232,240,0.3)_1px,transparent_1px),linear-gradient(90deg,rgba(226,232,240,0.3)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_0%,black,transparent)]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 py-32 w-full">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Column - Content */}
            <motion.div 
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              style={{ y, opacity }}
              className="max-w-xl"
            >
              <motion.div 
                variants={fadeInUp} 
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#CCFBF1] rounded-full text-[#0F766E] text-sm font-semibold mb-8 border border-[#99F6E4]"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                >
                  <FileText className="w-4 h-4" />
                </motion.div>
                AI-Powered Contract Analysis
              </motion.div>

              <motion.h1 variants={fadeInUp} className="text-5xl md:text-6xl lg:text-7xl font-bold text-[#1E293B] tracking-tight leading-[1.1] mb-8">
                Secure Your Contracts with
                <motion.span 
                  variants={fadeInUp}
                  className="block bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 bg-clip-text text-transparent"
                >
                  AI Intelligence
                </motion.span>
              </motion.h1>

              <motion.p variants={fadeInUp} className="text-xl text-[#64748B] leading-relaxed mb-12 max-w-lg">
                Upload any legal agreement and get instant risk scores, plain-English summaries, and clause benchmarking — all in under 3 seconds.
              </motion.p>

              <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-4 mb-16">
                <Link href="/dashboard">
                  <motion.button
                    whileHover={{ scale: 1.02, boxShadow: "0 20px 40px -10px rgba(5,150,105,0.3)" }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white px-8 py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20"
                  >
                    Start Analyzing Free
                    <ArrowRight className="w-5 h-5" />
                  </motion.button>
                </Link>
                <a href="#how-it-works">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-white text-[#1E3A5F] border-2 border-[#E2E8F0] hover:border-emerald-300 px-8 py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-2 transition-all"
                  >
                    <Upload className="w-5 h-5" />
                    See How It Works
                  </motion.button>
                </a>
              </motion.div>

              <motion.div variants={fadeInUp} className="flex items-center gap-5">
                <div className="flex -space-x-3">
                  {["S", "M", "E", "A", "J"].map((l, i) => (
                    <motion.div 
                      key={i} 
                      className="w-11 h-11 rounded-full bg-gradient-to-br from-[#1E3A5F] to-[#0F766E] flex items-center justify-center text-white font-bold text-sm border-2 border-white"
                      whileHover={{ y: -5, scale: 1.1 }}
                    >
                      {l}
                    </motion.div>
                  ))}
                </div>
                <p className="text-[#64748B]">
                  <span className="font-bold text-[#1E293B]">500+</span> legal teams trust ClauseGuard
                </p>
              </motion.div>
            </motion.div>

            {/* Right Column - Animation */}
            <motion.div
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="hidden lg:flex justify-center items-center relative"
            >
              <HeroDocumentAnimation />
            </motion.div>
          </div>
        </div>

        {/* Scroll indicator */}
        <motion.div 
          animate={{ y: [0, 12, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-[#94A3B8]"
        >
          <span className="text-xs font-medium uppercase tracking-wider">Scroll to explore</span>
          <motion.div
            animate={{ y: [0, 8, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            <ChevronDown className="w-6 h-6" />
          </motion.div>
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
            <motion.span variants={fadeInUp} className="text-[#0F766E] font-bold uppercase tracking-widest text-sm mb-4 block">
              Features
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1E293B] tracking-tight mb-6">
              Everything You Need for Contract Analysis
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748B] max-w-2xl mx-auto">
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
            <motion.span variants={fadeInUp} className="text-[#0F766E] font-bold uppercase tracking-widest text-sm mb-4 block">
              Process
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1E293B] tracking-tight mb-6">
              How It Works
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748B] max-w-xl mx-auto">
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
                <div className="w-20 h-20 bg-gradient-to-br from-[#1E3A5F] to-[#0F766E] rounded-2xl flex items-center justify-center text-white text-3xl font-bold mx-auto mb-8 shadow-lg">
                  {step.step}
                </div>
                <div className="w-16 h-16 bg-[#CCFBF1] rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <step.icon className="w-7 h-7 text-[#0F766E]" />
                </div>
                <h3 className="text-xl font-bold text-[#1E293B] mb-4">{step.title}</h3>
                <p className="text-[#64748B] leading-relaxed">{step.desc}</p>
                
                {i < 2 && (
                  <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-[#E2E8F0] to-transparent" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <motion.span variants={fadeInUp} className="text-[#0F766E] font-bold uppercase tracking-widest text-sm mb-4 block">
              Testimonials
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1E293B] tracking-tight">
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
            <motion.span variants={fadeInUp} className="text-[#0F766E] font-bold uppercase tracking-widest text-sm mb-4 block">
              Pricing
            </motion.span>
            <motion.h2 variants={fadeInUp} className="text-4xl md:text-5xl font-bold text-[#1E293B] tracking-tight mb-6">
              Simple, Transparent Pricing
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-xl text-[#64748B]">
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
                    ? 'bg-gradient-to-br from-[#1E3A5F] to-[#0F4C5C] text-white shadow-2xl' 
                    : 'bg-white border-2 border-[#E2E8F0]'
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-bold px-6 py-2 rounded-full shadow-lg">
                    Most Popular
                  </div>
                )}
                
                <h3 className={`text-2xl font-bold mb-2 ${plan.highlight ? 'text-white' : 'text-[#1E293B]'}`}>
                  {plan.name}
                </h3>
                
                <div className="flex items-baseline gap-1 mb-4">
                  {plan.price === "Custom" ? (
                    <span className="text-4xl font-bold text-white">Custom</span>
                  ) : (
                    <>
                      <span className={`text-sm font-semibold ${plan.highlight ? 'text-emerald-300' : 'text-[#64748B]'}`}>$</span>
                      <span className="text-5xl font-bold text-white">{plan.price}</span>
                      <span className={`text-sm ${plan.highlight ? 'text-slate-300' : 'text-[#64748B]'}`}>/{plan.period}</span>
                    </>
                  )}
                </div>
                
                <p className={`text-sm mb-8 ${plan.highlight ? 'text-slate-200' : 'text-[#64748B]'}`}>
                  {plan.desc}
                </p>
                
                <ul className="space-y-4 mb-10">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex items-center gap-3 text-sm">
                      <Check className={`w-5 h-5 shrink-0 ${plan.highlight ? 'text-emerald-400' : 'text-[#059669]'}`} />
                      <span className={plan.highlight ? 'text-slate-100' : 'text-[#475569]'}>{feature}</span>
                    </li>
                  ))}
                </ul>
                
                <Link href="/dashboard" className="block">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                      plan.highlight 
                        ? 'bg-white text-[#1E3A5F] hover:bg-emerald-50' 
                        : 'bg-[#1E3A5F] text-white hover:bg-[#152C4A]'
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
      <section className="py-24 md:py-32 bg-gradient-to-br from-[#1E3A5F] to-[#0F4C5C] relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDI2di0yaDEwdjJ6bTEwIDB2MiBoLTEwdjItMTB2LTIgem0xMCAwVjI2aC0xMHYyIDEwdjJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-50" />
        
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
                whileHover={{ scale: 1.03, boxShadow: "0 20px 40px -10px rgba(15,118,110,0.4)" }}
                whileTap={{ scale: 0.97 }}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-12 py-5 rounded-xl font-bold text-lg inline-flex items-center gap-3 transition-all shadow-xl"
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