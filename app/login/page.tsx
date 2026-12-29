'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ChevronLeft, CircleHelp, X } from 'lucide-react'
import {
  signInWithEmail,
  signInWithGitHub,
  signInWithGoogle,
  signUpWithEmail,
} from '@/lib/diagnosisService'
import styles from './page.module.css'

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const errorCode = searchParams.get('error_code')
    const errorDescription = searchParams.get('error_description')

    if (errorCode === 'bad_oauth_state' || errorDescription?.includes('expired')) {
      setNotice('認証の有効期限が切れました。もう一度お試しください。')
    } else if (errorDescription) {
      setNotice('ログイン処理中にエラーが発生しました。もう一度お試しください。')
    }

    if (errorCode || errorDescription) {
      router.replace('/login', { scroll: false })
    }
  }, [searchParams, router])

  function validateEmail(value: string): boolean {
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > 255) return false
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(trimmed)
  }

  function validatePassword(pw: string): boolean {
    const passwordRegex = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/
    return passwordRegex.test(pw)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice('')

    if (!validateEmail(email)) {
      setNotice('正しいメールアドレス形式で入力してください（255文字以内）。')
      return
    }

    if (authTab === 'signup' && !validatePassword(password)) {
      setNotice('パスワードは英大文字・英小文字・数字・記号をすべて含め、8文字以上で入力してください。')
      return
    }

    try {
      setLoading(true)
      const user = authTab === 'signup'
        ? await signUpWithEmail(email.trim(), password)
        : await signInWithEmail(email.trim(), password)
      localStorage.setItem('pc_load_user', JSON.stringify(user))
      router.push('/')
    } catch (err: any) {
      setNotice(`認証エラー: ${err.message || 'メールアドレスまたはパスワードを確認してください'}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleOAuth(providerName: string, fn: () => Promise<any>) {
    try {
      setLoading(true)
      await fn()
    } catch (err: any) {
      setNotice(`${providerName}ログインエラー: ${err.message || '接続に失敗しました'}`)
      setLoading(false)
    }
  }

  return (
    <div className={`page-content ${styles.authWrap}`}>
      <div className={styles.authCard}>
        <div className={`eyebrow ${styles.eyebrowCenter}`}>PC PERFORMANCE CHECK</div>
        <h1 className={styles.title}>ログイン / 新規登録</h1>
        <p className={styles.authDesc}>アカウントにログインして、PCの負荷状態やパフォーマンスを診断しましょう。</p>
        <div className={styles.authTabs}>
          <button
            type="button"
            className={authTab === 'login' ? styles.selected : ''}
            onClick={() => { setAuthTab('login'); setNotice('') }}
          >
            ログイン
          </button>
          <button
            type="button"
            className={authTab === 'signup' ? styles.selected : ''}
            onClick={() => { setAuthTab('signup'); setNotice('') }}
          >
            新規登録
          </button>
        </div>
        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.label} htmlFor="email">メールアドレス</label>
          <input
            id="email"
            className={styles.input}
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            maxLength={255}
            required
          />
          <label className={styles.label} htmlFor="password">パスワード</label>
          <input
            id="password"
            className={styles.input}
            type="password"
            placeholder="英大文字・小文字・数字・記号を含む8文字以上"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
          />
          {authTab === 'signup' && (
            <p className={styles.passwordHint}>
              ※英大文字・英小文字・数字・記号をすべて含め8文字以上（例: Pass123!）
            </p>
          )}
          <button type="submit" className={`button-primary ${styles.authSubmit}`} disabled={loading}>
            {loading ? '通信中...' : authTab === 'login' ? 'ログイン' : '新規登録してログイン'} <ArrowRight size={16} />
          </button>
        </form>
        <div className={styles.authDivider}><span />または<span /></div>
        <div className={styles.oauthGroup}>
          <button
            type="button"
            className={styles.oauthButton}
            onClick={() => handleOAuth('Google', signInWithGoogle)}
            disabled={loading}
          >
            <img src="/images/google-logo.svg" alt="Google" width={18} height={18} />
            <span>Googleアカウントでログイン</span>
          </button>
          <button
            type="button"
            className={styles.oauthButton}
            onClick={() => handleOAuth('GitHub', signInWithGitHub)}
            disabled={loading}
          >
            <img src="/images/github-logo.svg" alt="GitHub" width={18} height={18} />
            <span>GitHubアカウントでログイン</span>
          </button>
        </div>

        <Link href="/diagnose" className={styles.guestButton}>ログインせずに診断する</Link>
        <Link href="/" className={styles.authBack}><ChevronLeft size={15} /> ホームへ戻る</Link>
      </div>
      {notice && (
        <div className="notice-bar">
          <CircleHelp size={16} />
          {notice}
          <button type="button" onClick={() => setNotice('')}><X size={15} /></button>
        </div>
      )}
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  )
}
