import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/supabase/server';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET(req: Request) {
  // Rate limiting for health endpoint
  const ip = getClientIP(req)
  const { allowed, resetIn } = checkRateLimit(`${ip}:health`, { windowMs: 10000, maxRequests: 60 })
  if (!allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded', retryAfter: Math.ceil(resetIn / 1000) },
      { status: 429 }
    )
  }

  const start = Date.now()
  
  const dbHealth = await checkDatabaseHealth()
  
  const response = {
    status: dbHealth.healthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealth,
      // Presence only, never values: catches missing/renamed env vars
      // (the failure mode behind silent analysis/Ask outages).
      env: {
        supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
        supabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
        supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        groqKey: Boolean(process.env.GROQ_API_KEY),
        googleKey: Boolean(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY),
      }
    },
    responseTime: Date.now() - start
  }
  
  return NextResponse.json(response, {
    status: dbHealth.healthy ? 200 : 503
  })
}