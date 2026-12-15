"use client";

import { TemplateManager } from "@/components/analysis/template-manager";

export default function TemplatesPage() {
  return (
    <div className="max-w-6xl mx-auto pb-12">
      <div className="mb-8">
        <h1 className="text-4xl md:text-[42px] leading-[1.08] text-[#171b22]">Templates.</h1>
        <p className="text-[#5c6470] mt-2 max-w-xl">
          Static reference only. Your signed document always wins over a template.
        </p>
      </div>
      <TemplateManager />
    </div>
  );
}
