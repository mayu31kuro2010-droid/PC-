'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { syncUserRecord } from '@/lib/diagnosisService'

type AuthContextType = {
  user: User | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const handleSession = async (sessionUser: User | null) => {
      if (sessionUser) {
        setUser(sessionUser)
        try {
          const syncedUser = await syncUserRecord(
            sessionUser.id,
            sessionUser.email || ''
          )
          localStorage.setItem('pc_load_user', JSON.stringify(syncedUser))
        } catch (error) {
          console.error('ユーザー同期エラー:', error)
          // 同期処理が失敗してもセッション自体は有効なため最低限の情報を保持
          localStorage.setItem(
            'pc_load_user',
            JSON.stringify({ id: sessionUser.id, email: sessionUser.email || '' })
          )
        }
      } else {
        setUser(null)
        localStorage.removeItem('pc_load_user')
      }
      setLoading(false)
    }

    // 初回読み込み時に現在のセッションを取得し、usersテーブルと同期
    const getInitialSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      await handleSession(session?.user ?? null)
    }
    getInitialSession()

    // ログイン・ログアウト（メール認証・Google OAuth両方）の変化を監視
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        await handleSession(session?.user ?? null)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    localStorage.removeItem('pc_load_user')
  }

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
