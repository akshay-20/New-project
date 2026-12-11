import { auth } from './auth'
import { NextResponse } from 'next/server'
import type { NextMiddleware } from 'next/server'

/**
 * Protect authenticated routes.
 * Public: /, /login, /demo, /api/auth/*, /api/review (demo mode)
 * Protected: /dashboard, /review/new, /review/[id] (non-public)
 */
const middleware = auth((req) => {
  const { nextUrl, auth: session } = req
  const isLoggedIn = !!session

  const isPublicPath =
    nextUrl.pathname === '/' ||
    nextUrl.pathname.startsWith('/login') ||
    nextUrl.pathname.startsWith('/demo') ||
    nextUrl.pathname.startsWith('/api/auth') ||
    nextUrl.pathname.startsWith('/api/inngest')

  const isPublicReviewApi =
    (nextUrl.pathname === '/api/review' &&
      req.method === 'POST' &&
      nextUrl.searchParams.get('demo') === '1') ||
    (nextUrl.pathname === '/api/review/approve' && req.method === 'POST') ||
    (nextUrl.pathname === '/api/export' && req.method === 'POST') ||
    /^\/api\/review\/[^/]+(?:\/section)?$/.test(nextUrl.pathname)

  if (!isPublicPath && !isPublicReviewApi && !isLoggedIn) {
    const loginUrl = new URL('/login', nextUrl.origin)
    loginUrl.searchParams.set('callbackUrl', nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
})

export default middleware as unknown as NextMiddleware

export const config = {
  // Match all routes except static files, _next, favicon
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)'],
}
