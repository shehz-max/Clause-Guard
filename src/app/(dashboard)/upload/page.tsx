import { FileDropzone } from "@/components/upload/dropzone";
import { FileText, Search, Stamp } from "lucide-react";

export default function UploadPage() {
  const steps = [
    {
      icon: FileText,
      title: "Upload contract",
      body: "PDF or DOCX, text-based, up to 10 MB. Scanned images cannot be read yet.",
    },
    {
      icon: Search,
      title: "We index the clauses",
      body: "The contract is split clause by clause so every answer can point at its source.",
    },
    {
      icon: Stamp,
      title: "Ask, get the citation",
      body: "Answers quote the governing clause, or say plainly that it is not in the document.",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto pb-12">
      <div className="mb-8">
        <h1 className="text-4xl md:text-[42px] leading-[1.08] text-[#171b22]">Upload a contract.</h1>
        <p className="text-[#5c6470] mt-2 max-w-xl">
          Search the contract, not your memory. Your contract stays in your workspace only.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {steps.map((s) => (
          <div key={s.title} className="cg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(23,27,34,.10)]">
            <s.icon className="w-5 h-5 text-[#c8102e] mb-3" />
            <h2 className="text-lg text-[#171b22] mb-1">{s.title}</h2>
            <p className="text-sm text-[#5c6470] leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>

      <FileDropzone />
    </div>
  );
}
