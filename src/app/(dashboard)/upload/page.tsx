import { FileDropzone } from "@/components/upload/dropzone";

export default function UploadPage() {
  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="mb-6">
        <h1 className="text-3xl leading-[1.1] text-[#171b22]">Upload a contract</h1>
        <p className="text-sm text-[#5c6470] mt-1.5">
          PDF or DOCX, text-based, up to 4 MB (about 200 pages). Longer contracts: split into parts for now. It stays in your workspace only.
        </p>
      </div>
      <FileDropzone />
      <p className="text-sm text-[#5c6470] mt-4">
        We index it clause by clause, so every answer cites its source, or refuses.
        Scanned images cannot be read yet.
      </p>
    </div>
  );
}
