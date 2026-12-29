'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Camera, Check, CircleHelp, LogIn, Mail, Shield, User, X } from 'lucide-react'
import { getUserProfile, uploadUserAvatar } from '@/lib/diagnosisService'
import styles from './page.module.css'

export default function ProfilePage() {
  const [user, setUser] = useState<{ id: string; email: string; avatar_url?: string } | null>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const raw = localStorage.getItem('pc_load_user')
    if (raw) {
      const parsed = JSON.parse(raw)
      setUser(parsed)
      setAvatarUrl(parsed.avatar_url || null)
      fetchLatestProfile(parsed.id)
    } else {
      setLoading(false)
    }
  }, [])

  async function fetchLatestProfile(userId: string) {
    try {
      const profile = await getUserProfile(userId)
      if (profile) {
        setAvatarUrl(profile.avatar_url || null)
        const raw = localStorage.getItem('pc_load_user')
        if (raw) {
          const updated = { ...JSON.parse(raw), avatar_url: profile.avatar_url }
          localStorage.setItem('pc_load_user', JSON.stringify(updated))
          window.dispatchEvent(new Event('profile-updated'))
        }
      }
    } catch (err) {
      console.error('プロフィール取得エラー:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setErrorMsg('')
    setNotice('')

    if (!file.type.startsWith('image/')) {
      setErrorMsg('画像ファイル（PNG、JPG、WebPなど）を選択してください。')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('プロフィール画像は3MB以内にしてください。')
      return
    }

    try {
      setUploading(true)
      const publicUrl = await uploadUserAvatar(user.id, file)
      setAvatarUrl(publicUrl)

                  const updatedUser = { ...user, avatar_url: publicUrl }
      setUser(updatedUser)
      localStorage.setItem('pc_load_user', JSON.stringify(updatedUser))
      window.dispatchEvent(new CustomEvent('profile-updated', { detail: { avatar_url: publicUrl } }))

      setNotice('プロフィールアイコンを更新しました。')
    } catch (err: any) {
      console.error(err)
      setErrorMsg(`アップロードエラー: ${err.message || '画像の保存に失敗しました'}`)
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <div className={`page-content ${styles.subpage}`}>
        <p className={styles.loadingText}>読み込み中...</p>
      </div>
    )
  }

  return (
    <div className={`page-content ${styles.subpage}`}>
      <div className={styles.pageIntro}>
        <div>
          <div className="eyebrow">ACCOUNT SETTINGS</div>
          <h1>マイページ</h1>
          <p>アカウント情報の確認とプロフィールアイコンの変更ができます。</p>
        </div>
      </div>

      {errorMsg && (
        <div className={`notice-bar ${styles.errorNotice}`}>
          <CircleHelp size={16} />
          {errorMsg}
          <button type="button" onClick={() => setErrorMsg('')} aria-label="閉じる">
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className={`notice-bar ${styles.successNotice}`}>
          <Check size={16} />
          {notice}
          <button type="button" onClick={() => setNotice('')} aria-label="閉じる">
            <X size={15} />
          </button>
        </div>
      )}

      {!user ? (
        <div className={styles.loginPromptPanel}>
          <p>マイページを表示するにはログインしてください。</p>
          <Link href="/login" className="button-primary">
            <LogIn size={16} /> ログイン画面へ進む
          </Link>
        </div>
      ) : (
        <div className={styles.profilePanel}>
          <div className={styles.panelTitle}>
            <div className={styles.panelIcon}>
              <User size={18} />
            </div>
            <div>
              <h2>プロフィール設定</h2>
              <p>設定したアイコンは左側のメニューバーに表示されます</p>
            </div>
          </div>

          <div className={styles.avatarSection}>
            <div className={styles.avatarWrapper}>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="プロフィールアイコン"
                  className={styles.avatarImage}
                />
              ) : (
                <div className={styles.avatarFallback}>
                  {user.email.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className={styles.avatarActions}>
              <label
                htmlFor="avatar-upload"
                className={`button-primary ${styles.uploadLabel} ${uploading ? styles.uploadDisabled : ''}`}
              >
                <Camera size={16} />
                <span>{uploading ? 'アップロード中...' : 'アイコン画像を変更する'}</span>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  disabled={uploading}
                  className={styles.hiddenInput}
                />
              </label>
              <span className={styles.avatarHint}>
                PNG / JPG / WebP 対応（3MB以内・正方形の画像推奨）
              </span>
            </div>
          </div>

          <div className={styles.infoList}>
            <div className={styles.infoRow}>
              <div className={styles.infoLabel}>
                <Mail size={16} color="#2563EB" />
                <span>登録メールアドレス</span>
              </div>
              <strong className={styles.infoEmail}>{user.email}</strong>
            </div>

            <div className={styles.infoRow}>
              <div className={styles.infoLabel}>
                <Shield size={16} color="#2563EB" />
                <span>認証ステータス</span>
              </div>
              <span className={styles.statusBadge}>ログイン済み</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
