'use client'

import { Suspense, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'

function CallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const processedRef = useRef(false)

  useEffect(() => {
    if (processedRef.current) return
    processedRef.current = true

    const handleCallback = async () => {
      const errorCode = searchParams.get('error_code')
      const errorDescription = searchParams.get('error_description')

      if (errorCode || errorDescription) {
        const params = new URLSearchParams()
        if (errorCode) params.set('error_code', errorCode)
        if (errorDescription) params.set('error_description', errorDescription)
        router.replace(`/login?${params.toString()}`)
        return
      }

      const code = searchParams.get('code')

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
        } else {
          const { error } = await supabase.auth.getSession()
          if (error) throw error
        }

        // セッションが確立されれば AuthContext 側が自動でユーザー同期を行うため、そのままホームへ移動
        router.replace('/')
      } catch (err) {
        console.error('OAuth callback error:', err)
        router.replace('/login?error_description=auth_callback_failed')
      }
    }

    handleCallback()
  }, [router, searchParams])

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
      <p>ログイン処理中です。そのままお待ちください...</p>
    </div>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackContent />
    </Suspense>
  )
}
