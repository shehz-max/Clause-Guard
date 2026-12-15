'use client'

import { useEffect, useState } from 'react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Logo } from '@/components/ui/logo'
import { Eye, EyeOff, Loader2, Check } from 'lucide-react'

// Landing page for password-recovery and invite email links.
// Recovery arrives via /auth/callback?next=/auth/set-password with a
// session already set. Dashboard invites arrive with hash tokens
// (#access_token=...&type=invite), which are exchanged here.
export default function SetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createSupabaseClient()

  useEffect(() => {
    const init = async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const accessToken = hash.get('access_token')
      const refreshToken = hash.get('refresh_token')
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        })
        window.history.replaceState(null, '', window.location.pathname)
        if (error) {
          setError('That email link is invalid or has expired. Request a new one from the sign-in page.')
          return
        }
      }
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setError('That email link is invalid or has expired. Request a new one from the sign-in page.')
        return
      }
      setReady(true)
    }
    init()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 10) {
      setError('Password must be at least 10 characters')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) {
        setError(error.message)
      } else {
        router.push('/dashboard')
        router.refresh()
      }
    } catch {
      setError('An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  const passwordRequirements = [
    { met: password.length >= 10, text: 'At least 10 characters' },
    { met: password === confirmPassword && password.length > 0, text: 'Passwords match' },
  ]

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <Logo variant="full" size="lg" />
          </Link>
          <h1 className="text-2xl font-bold text-[#1E293B] mt-6 mb-2">Set your password</h1>
          <p className="text-[#64748B]">Choose a password for your ClauseGuard account</p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-8">
          {error && (
            <div className="bg-[#FEE2E2] border border-[#FECACA] text-[#E11D48] rounded-lg p-4 text-sm mb-5">
              {error}
            </div>
          )}
          {ready ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#475569] mb-2">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={10}
                    className="w-full px-4 py-3 pr-12 bg-white border border-[#E2E8F0] rounded-lg text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#CCFBF1] transition-colors"
                    placeholder="Min. 10 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] transition-colors p-1"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-[#475569] mb-2">
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-white border border-[#E2E8F0] rounded-lg text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#CCFBF1] transition-colors"
                  placeholder="••••••••"
                />
              </div>
              {password.length > 0 && (
                <div className="space-y-2">
                  {passwordRequirements.map((req, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center ${req.met ? 'bg-[#059669]' : 'bg-[#E2E8F0]'}`}>
                        {req.met && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className={req.met ? 'text-[#059669]' : 'text-[#94A3B8]'}>{req.text}</span>
                    </div>
                  ))}
                </div>
              )}
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="w-full bg-[#1E3A5F] hover:bg-[#152C4A] disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Saving password...
                  </>
                ) : (
                  'Set password and open dashboard'
                )}
              </motion.button>
            </form>
          ) : (
            !error && (
              <div className="flex items-center justify-center gap-2 text-[#64748B] text-sm py-4">
                <Loader2 className="w-5 h-5 animate-spin" />
                Checking your email link...
              </div>
            )
          )}
          <div className="mt-6 text-center">
            <Link href="/auth/login" className="text-[#64748B] text-sm hover:text-[#1E3A5F] transition-colors">
              Back to sign in
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
