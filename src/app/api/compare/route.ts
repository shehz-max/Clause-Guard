import { NextResponse } from "next/server";

// Cut surface (SEO flow decision, 15 Dec 2026): contract comparison is
// not part of v1. Gone, like precedents/templates/v1.
export async function POST() {
  return NextResponse.json({ error: "This feature is not available." }, { status: 410 });
}
export async function GET() {
  return NextResponse.json({ error: "This feature is not available." }, { status: 410 });
}
