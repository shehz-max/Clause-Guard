import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isAuthPage = request.nextUrl.pathname.startsWith('/auth')
  // Containment (15 Dec 2026): every app surface requires a session,
  // not only /dashboard. API routes additionally enforce requireUser()
  // + ownership in-handler; the proxy is defence in depth, not the gate.
  const protectedPrefixes = ['/dashboard', '/upload', '/contract', '/templates', '/settings']
  const isProtected = protectedPrefixes.some((prefix) =>
    request.nextUrl.pathname.startsWith(prefix)
  )

  if (!user && isProtected && !isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/login'
    return NextResponse.redirect(url)
  }

  // Recovery/invite links arrive with a session and must reach
  // set-password; bouncing them to the dashboard would strand the
  // user with a password they never chose.
  const isSetPassword = request.nextUrl.pathname.startsWith('/auth/set-password')
  if (user && isAuthPage && !isSetPassword) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  // Marketing routes (/, /privacy, /terms) and SEO files never run the
  // auth proxy: they are static, public and must stay fast and crawlable.
  matcher: [
    '/((?!$|privacy$|terms$|robots\\.txt$|sitemap\\.xml$|_next/static|_next/image|favicon.ico|opengraph-image|twitter-image|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}