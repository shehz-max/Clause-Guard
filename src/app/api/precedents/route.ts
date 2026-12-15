import { goneResponse } from '@/lib/auth/require-user'

// Containment (15 Dec 2026): Precedents mock data is cut from v1.
export async function GET() { return goneResponse('Precedents') }
export async function POST() { return goneResponse('Precedents') }
