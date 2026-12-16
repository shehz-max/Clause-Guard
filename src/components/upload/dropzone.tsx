"use client";
import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, FileType, CheckCircle, AlertCircle, Loader2, ArrowRight, File, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, MAX_PAGES } from "@/lib/upload-limits";

export function FileDropzone() {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "analyzing" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [openDocumentId, setOpenDocumentId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setIsDragging(true);
    else if (e.type === "dragleave") setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFile = (selectedFile: File) => {
    const name = selectedFile.name.toLowerCase();
    const isSupported = name.endsWith(".docx") || name.endsWith(".pdf");

    if (!isSupported) {
      setFile(null);
      setStatus("error");
      setErrorMsg("Only PDF and DOCX files are supported. Older .doc files need saving as .docx first.");
      return;
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setStatus("error");
      setErrorMsg(`This file is over the ${MAX_UPLOAD_LABEL} limit. Please upload a smaller file, or split a long contract into parts.`);
      return;
    }
    setFile(selectedFile);
    setStatus("idle");
    setErrorMsg("");
  };

  const handleClick = () => {
    if (status === "idle" || status === "error") fileInputRef.current?.click();
  };

  const processUpload = async () => {
    if (!file) return;
    setStatus("uploading");
    
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadData = await uploadRes.json().catch(() => ({}));

      // Duplicate is not a dead end: offer to open the existing copy.
      if (uploadRes.status === 409 && uploadData.documentId) {
        setOpenDocumentId(uploadData.documentId);
        setNotice(uploadData.error || "This exact contract is already in your workspace.");
        setWarnings(uploadData.ingestion?.warnings || []);
        setStatus("done");
        return;
      }
      if (!uploadRes.ok) throw new Error(uploadData.error || "Upload failed");

      const docId = uploadData.documentId;
      const ingestionWarnings: string[] = uploadData.ingestion?.warnings || [];

      // Ingestion warnings (scanned pages, skipped parts) must be
      // seen before we whisk the user away; same for a possible
      // new-version notice.
      if (ingestionWarnings.length > 0 || uploadData.possibleVersion) {
        setWarnings(ingestionWarnings);
        setNotice(uploadData.possibleVersion
          ? "Uploaded as a possible new version of an existing filename."
          : "Uploaded. Please note:");
        setOpenDocumentId(docId);
        setStatus("done");
        return;
      }

      // Upload accepted; analysis runs in the background and the
      // contract page polls real status. No fake completion claim.
      setStatus("done");
      setTimeout(() => {
        router.push(`/contract/${docId}`);
      }, 800);
      
    } catch (err: any) {
      console.error(err);
      setStatus("error");
      setErrorMsg(err.message || "An unexpected error occurred");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="w-full">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={(e) => e.target.files && handleFile(e.target.files[0])} 
        accept=".pdf,.docx" 
        className="hidden" 
      />
      
      <motion.div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleClick}
        className={`relative cursor-pointer bg-white border-2 border-dashed rounded-3xl transition-all duration-300 ${
          isDragging 
            ? "border-[#c8102e] bg-[#fdf0f2] scale-[1.01]" 
            : status === "idle" || status === "error"
              ? "border-[#d8d3c6] hover:border-[#c8102e] hover:bg-[#f4f2ec]"
              : "border-transparent cursor-default"
        }`}
      >
        <div className="p-8 md:p-12 text-center min-h-[300px] flex flex-col items-center justify-center">
           <AnimatePresence mode="wait">
             {!file && (status === "idle" || status === "error") && (
               <motion.div 
                 key="idle" 
                 initial={{ opacity: 0, scale: 0.9 }} 
                 animate={{ opacity: 1, scale: 1 }} 
                 exit={{ opacity: 0, scale: 0.9 }}
                 transition={{ duration: 0.3 }}
                 className="flex flex-col items-center"
               >
                  <motion.div 
                    whileHover={{ scale: 1.1, y: -5 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-20 h-20 rounded-2xl bg-[#faf8f2] border border-[#e5b6bd] flex items-center justify-center mb-6 shadow-lg"
                  >
                    <UploadCloud className="w-9 h-9 text-[#c8102e]" strokeWidth={1.5} />
                  </motion.div>
                  <h3 className="text-2xl font-bold text-[#171b22] mb-3">Drop your contract here</h3>
                  <p className="text-[#5c6470] mb-6 max-w-sm">
                    or click to browse files
                  </p>
                  {status === "error" && errorMsg && (
                    <div className="mb-6 px-4 py-3 bg-[#fdf0f2] text-[#c8102e] text-sm font-medium rounded-xl border border-red-100 flex items-center gap-2" role="alert">
                       <AlertCircle className="w-4 h-4 shrink-0" />
                       {errorMsg}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="text-xs px-3 py-1.5 bg-[#f4f2ec] rounded-full text-[#5c6470] font-medium">.PDF</span>
                    <span className="text-xs px-3 py-1.5 bg-[#f4f2ec] rounded-full text-[#5c6470] font-medium">.DOCX</span>
                    <span className="text-xs px-3 py-1.5 bg-[#f4f2ec] rounded-full text-[#5c6470] font-medium">Max {MAX_UPLOAD_LABEL} · about {MAX_PAGES} pages</span>
                  </div>
               </motion.div>
            )}
            
            {file && (status === "idle" || status === "error") && (
               <motion.div 
                 key="file" 
                 initial={{ opacity: 0, scale: 0.9 }} 
                 animate={{ opacity: 1, scale: 1 }} 
                 exit={{ opacity: 0, scale: 0.9 }}
                 transition={{ duration: 0.3 }}
                 className="flex flex-col items-center w-full"
               >
                  <div className="w-16 h-16 rounded-2xl bg-[#faf8f2] border border-[#e5b6bd] flex items-center justify-center mb-6">
                    <File className="w-7 h-7 text-[#1e7a44]" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#171b22] mb-1 truncate max-w-[300px]">{file.name}</h3>
                  <p className="text-sm text-[#5c6470] mb-8">{formatFileSize(file.size)}</p>
                  
                  {status === "error" && (
                    <div className="mb-6 px-4 py-3 bg-[#fdf0f2] text-[#c8102e] text-sm font-medium rounded-xl border border-red-100 flex items-center gap-2">
                       <AlertCircle className="w-4 h-4" />
                       {errorMsg}
                    </div>
                  )}
                  
                  <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto justify-center">
                    <button 
                      onClick={(e) => { e.stopPropagation(); setFile(null); setErrorMsg(""); setStatus("idle"); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                      className="px-5 py-2.5 text-sm font-medium text-[#3d4450] hover:text-[#171b22] transition-colors flex items-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      Remove
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); processUpload(); }}
                      className="bg-[#c8102e] text-white font-semibold px-6 py-3 rounded-xl transition-all shadow-lg shadow-[#c8102e]/25 flex items-center gap-2"
                    >
                      <span>Start Analysis</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
               </motion.div>
            )}

            {status === "uploading" && (
               <motion.div key="uploading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center">
                  <div className="w-16 h-16 mb-6 relative">
                    <div className="absolute inset-0 border-4 border-[#e7f2ea] rounded-full" />
                    <motion.div 
                      className="absolute inset-0 border-4 border-[#1e7a44] rounded-full border-t-transparent"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    />
                  </div>
                  <h3 className="text-xl font-semibold text-[#171b22] mb-2">Uploading document...</h3>
                  <p className="text-[#5c6470] text-sm">Preparing for analysis</p>
               </motion.div>
            )}

            {status === "analyzing" && (
               <motion.div key="analyzing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center">
                  <div className="w-16 h-16 mb-6 relative">
                    <div className="absolute inset-0 bg-[#faf8f2] rounded-full" />
                    <div className="absolute inset-0 border-4 border-[#e7f2ea] rounded-full" />
                    <motion.div 
                      className="absolute inset-0 border-4 border-t-[#c8102e] border-r-transparent border-b-transparent border-l-transparent rounded-full"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                    />
                  </div>
                  <h3 className="text-xl font-semibold text-[#171b22] mb-2">AI Analysis in Progress</h3>
                  <p className="text-[#5c6470] text-sm">Scanning clauses and identifying risks...</p>
               </motion.div>
            )}

            {status === "done" && (
               <motion.div key="done" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center max-w-md">
                  <div className="w-16 h-16 bg-[#e7f2ea] rounded-full flex items-center justify-center mb-6 border-2 border-[#e7f2ea]">
                    <CheckCircle className="w-8 h-8 text-[#1e7a44]" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#171b22] mb-2">Uploaded</h3>
                  {openDocumentId ? (
                    <>
                      {notice && <p className="text-[#5c6470] text-sm mb-3">{notice}</p>}
                      {warnings.length > 0 && (
                        <div className="mb-5 px-4 py-3 bg-[#fdf6e3] text-[#7a5b00] text-sm rounded-xl border border-amber-200 text-left" role="alert">
                          <ul className="list-disc pl-5 space-y-1">
                            {warnings.map((warning) => <li key={warning}>{warning}</li>)}
                          </ul>
                        </div>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); router.push(`/contract/${openDocumentId}`); }}
                        className="bg-[#c8102e] text-white font-semibold px-6 py-3 rounded-xl shadow-lg shadow-[#c8102e]/25 flex items-center gap-2"
                      >
                        <span>Open contract</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <p className="text-[#5c6470] text-sm">Analysis is running. Opening your contract...</p>
                  )}
               </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}