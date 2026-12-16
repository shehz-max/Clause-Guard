import type { Metadata } from "next";
import "./landing.css";

// Marketing group opts back in to indexing. Page-specific metadata
// (canonical, Open Graph, Twitter, JSON-LD) lives on each page so the
// homepage FAQ schema and descriptions never leak onto /privacy or /terms.
export const metadata: Metadata = {
  robots: { index: true, follow: true },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="cg" id="top">
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <a className="logoA" href="/" aria-label="ClauseGuard home"><b aria-hidden="true">§</b>ClauseGuard.</a>
        <nav aria-label="Primary">
          <a href="/#how">How it works</a>
          <a href="/#product">Product</a>
          <a href="/trust">Trust</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <div className="head-right">
          <a className="signin" href="/auth/login">Sign in</a>
          <a className="btnSplit" href="/#demo"><span>Request a demo</span><b aria-hidden="true">→</b></a>
        </div>
      </header>
      {children}
    </div>
  );
}
