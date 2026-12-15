"use client";

import { useEffect } from "react";

/**
 * Scroll-reveal that can never hide content: sections are visible by
 * default (no-JS, reduced motion, observer unsupported). Only after JS
 * mounts do we opt into the hidden-until-seen state, and anything
 * already in view is revealed immediately.
 */
export function RevealObserver() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".cg");
    if (!root || !("IntersectionObserver" in window)) return;
    const els = Array.from(root.querySelectorAll(".reveal"));
    if (!els.length) return;
    root.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("js-reveal");
    };
  }, []);
  return null;
}
