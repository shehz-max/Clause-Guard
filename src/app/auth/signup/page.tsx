import Link from 'next/link'
import { Logo } from '@/components/ui/logo'

// Invite-only (SEO flow decision, 15 Dec 2026): there is no public
// signup form. Accounts are created by invite; the invite email link
// lands on /auth/set-password. Public signups are also disabled in
// Supabase Auth config (disable_signup), so this page is not the gate,
// it is the honest explanation instead of a dead-end form.
export default function SignupPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <Logo variant="full" size="lg" />
          </Link>
          <h1 className="text-2xl font-bold text-[#1E293B] mt-6 mb-2">ClauseGuard is invite-only</h1>
          <p className="text-[#64748B]">Accounts are set up per client, there is no public signup</p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-8 space-y-5 text-center">
          <p className="text-[#334155] text-sm">
            If you have been invited, open the invite email and follow its link
            to set your password. If you would like access, request a demo and
            we will set your account up for you.
          </p>
          <a
            href="mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20demo%20request"
            className="block w-full bg-[#1E3A5F] hover:bg-[#152C4A] text-white font-semibold py-3 px-4 rounded-lg transition-colors"
          >
            Request a demo
          </a>
          <p className="text-[#64748B] text-sm">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-[#0F766E] hover:text-[#0D9488] font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </div>

        <p className="text-center text-[#94A3B8] text-xs mt-8">
          By signing in, you agree to our{' '}
          <a href="/terms" className="text-[#64748B] hover:text-[#1E3A5F] transition-colors">Terms of Service</a>
          {' '}and{' '}
          <a href="/privacy" className="text-[#64748B] hover:text-[#1E3A5F] transition-colors">Privacy Policy</a>
        </p>
      </div>
    </div>
  )
}
