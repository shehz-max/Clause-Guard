import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

export type RequireUserResult =
  | { user: { id: string; email?: string }; errorResponse: null }
  | { user: null; errorResponse: NextResponse }

/**
 * Fail-closed authentication for API routes.
 * Every non-public route must call this before touching data.
 */
export async function requireUser(): Promise<RequireUserResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' },
          { status: 401 }
        ),
      }
    }
    return { user: { id: user.id, email: user.email }, errorResponse: null }
  } catch {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401 }
      ),
    }
  }
}

/**
 * Ownership gate: returns the document only when it belongs to userId.
 * Uses the admin client AFTER authentication, with an explicit owner
 * filter, so a second account gets the same 404 as a missing document.
 */
export async function getOwnedDocument(userId: string, documentId: string) {
  const supabase = createAdminClient()
  const { data, error } = await (supabase.from('documents') as any)
    .select('id, user_id, filename, status')
    .eq('id', documentId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error || !data) return null
  return data
}

export function notFoundResponse() {
  return NextResponse.json(
    { success: false, error: 'Contract not found', code: 'NOT_FOUND' },
    { status: 404 }
  )
}

export function goneResponse(feature: string) {
  return NextResponse.json(
    {
      success: false,
      error: `${feature} is not available.`,
      code: 'GONE',
    },
    { status: 410 }
  )
}

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
