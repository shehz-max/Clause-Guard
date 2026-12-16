"use client";
import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const crumbs: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/upload": "Upload",
  "/templates": "Templates",
  "/settings": "Settings",
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");

  const page =
    crumbs[pathname] ||
    (pathname.startsWith("/contract") ? "Contract" : "Workspace");

  return (
    <header className="flex items-center justify-between gap-3 pr-4 pl-16 md:px-8 pt-5 pb-2">
      <p className="text-sm text-[#5c6470] whitespace-nowrap hidden sm:block">
        Workspace <span className="mx-1 text-[#d8d3c6]">/</span>{" "}
        <span className="text-[#171b22] font-medium">{page}</span>
      </p>

      <form
        className="relative w-full max-w-sm"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(q.trim() ? `/dashboard?q=${encodeURIComponent(q.trim())}` : "/dashboard");
        }}
      >
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8a919d]" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search contracts by name"
          aria-label="Search contracts"
          className="w-full bg-white border border-[#d8d3c6] rounded-full pl-11 pr-4 py-2.5 text-sm text-[#171b22] placeholder:text-[#8a919d] focus:outline-none focus:border-[#c8102e] focus:ring-2 focus:ring-[#c8102e]/15 transition"
        />
      </form>

    </header>
  );
}
