"use client";
import { Search, LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";

const crumbs: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/upload": "Upload",
  "/templates": "Templates",
  "/settings": "Settings",
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [q, setQ] = useState("");

  const page =
    crumbs[pathname] ||
    (pathname.startsWith("/contract") ? "Contract" : "Workspace");
  const userName =
    user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const initials = userName
    .split(/\s+/)
    .map((w: string) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="flex items-center justify-between gap-3 pr-4 pl-16 md:px-8 pt-5 pb-2">
      <p className="text-sm text-[#5c6470] whitespace-nowrap">
        Workspace <span className="mx-1 text-[#d8d3c6]">/</span>{" "}
        <span className="text-[#171b22] font-medium">{page}</span>
      </p>

      <form
        className="relative hidden sm:block w-full max-w-sm"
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
          placeholder="Search contracts and clauses"
          aria-label="Search contracts"
          className="w-full bg-white border border-[#d8d3c6] rounded-full pl-11 pr-4 py-2.5 text-sm text-[#171b22] placeholder:text-[#8a919d] focus:outline-none focus:border-[#c8102e] focus:ring-2 focus:ring-[#c8102e]/15 transition"
        />
      </form>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden lg:block text-right">
          <p className="text-sm font-semibold text-[#171b22] leading-tight">{userName}</p>
          <p className="text-xs text-[#5c6470] leading-tight">{user?.email || ""}</p>
        </div>
        <div
          className="w-10 h-10 rounded-full bg-[#c8102e] text-white flex items-center justify-center text-sm font-bold"
          aria-hidden
        >
          {initials}
        </div>
        <button
          onClick={() => signOut()}
          title="Sign out"
          aria-label="Sign out"
          className="p-2.5 text-[#5c6470] hover:text-[#c8102e] hover:bg-white rounded-full transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}
