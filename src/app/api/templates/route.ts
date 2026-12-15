import { goneResponse } from '@/lib/auth/require-user'

// Containment (15 Dec 2026): Templates are cut from v1 (SEO flow decision).
export async function GET() { return goneResponse('Templates') }
export async function POST() { return goneResponse('Templates') }
