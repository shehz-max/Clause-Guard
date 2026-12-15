import { redirect } from "next/navigation";

// Templates were cut from v1 by the SEO flow decision (15 Dec 2026):
// the surface had dead Use buttons and invented popularity data.
// Route redirects until templates pass their own gate.
export default function TemplatesPage() {
  redirect("/dashboard");
}
