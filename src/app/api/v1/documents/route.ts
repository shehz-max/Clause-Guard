import { goneResponse } from '@/lib/auth/require-user'

// Containment (15 Dec 2026): /api/v1 is disabled. The api_keys table does
// not exist, so this surface could only ever fail or be abused. It returns
// 410 until a real hashed-key API is built behind its own gate.
export async function GET() { return goneResponse('The public API') }
export async function POST() { return goneResponse('The public API') }
export async function DELETE() { return goneResponse('The public API') }
