import Link from "next/link";
export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#f4f2ec] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <p className="cg-serif text-5xl text-[#171b22] mb-3">§ ClauseGuard.</p>
        <h1 className="text-2xl text-[#171b22] mb-2">Not in this document.</h1>
        <p className="text-[#5c6470] mb-7">That page does not exist, or it belongs to another workspace.</p>
        <Link href="/dashboard" className="cg-btn cg-btn-red">Back to your contracts</Link>
      </div>
    </main>
  );
}
