'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Activity, ArrowRight, ChevronDown, ChevronRight, CircleHelp, History, House, LogIn, LogOut, Menu, User, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { getUserProfile } from '@/lib/diagnosisService'

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  useEffect(() => {
    function syncAvatar() {
      const raw = localStorage.getItem('pc_load_user')
      if (raw) {
        const parsed = JSON.parse(raw)
        setAvatarUrl(parsed.avatar_url || null)
        if (parsed.id && !parsed.avatar_url) {
          getUserProfile(parsed.id)
            .then((profile) => {
              if (profile?.avatar_url) {
                setAvatarUrl(profile.avatar_url)
                localStorage.setItem('pc_load_user', JSON.stringify({ ...parsed, avatar_url: profile.avatar_url }))
              }
            })
            .catch(() => {})
        }
      } else {
        setAvatarUrl(null)
      }
    }

    syncAvatar()
    window.addEventListener('profile-updated', syncAvatar)
    return () => window.removeEventListener('profile-updated', syncAvatar)
  }, [user, pathname])

  async function handleLogout() {
    try {
      await signOut()
      localStorage.removeItem('pc_load_user')
      setAvatarUrl(null)
      setNotice('ログアウトしました。')
      router.push('/login') 
    } catch (e) {
      console.error(e)
    }
  }

  const pageTitle =
    pathname === '/' ? 'ホーム'
    : pathname === '/diagnose' ? 'PC負荷診断'
    : pathname === '/diagnose/result' ? '診断結果'
    : pathname === '/diagnose/actions' ? '改善方法'
    : pathname === '/history' ? '診断履歴'
    : pathname === '/profile' ? 'マイページ'
    : pathname === '/login' ? 'ログイン'
    : 'ページ'

  const navItems = [
    { label: 'ホーム', icon: House, href: '/' },
    { label: 'PC負荷診断', icon: Activity, href: '/diagnose' },
    { label: '診断履歴', icon: History, href: '/history' },
    ...(user ? [{ label: 'マイページ', icon: User, href: '/profile' }] : []),
  ]

  const userEmail = user?.email ?? ''

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <Link href="/" className="brand" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Activity size={20} strokeWidth={2.5} /></span>
          <span className="brand-copy"><strong>PC負荷診断</strong><small>PERFORMANCE CARE</small></span>
        </Link>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(({ label, icon: Icon, href }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link key={label} href={href} onClick={() => setMenuOpen(false)} className={`nav-link ${isActive ? 'active' : ''}`}>
                <Icon size={18} />
                {label}
                {href === '/diagnose' && <span className="nav-hot">NEW</span>}
              </Link>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17} /></div>
            <strong>数値の見方がわからない？</strong>
            <p>タスクマネージャーで確認する方法をご案内します。</p>
            <button onClick={() => setNotice('Ctrl + Shift + Esc でタスクマネージャーを開き、「パフォーマンス」から使用率を確認できます。')}>
              確認方法を見る <ArrowRight size={13} />
            </button>
          </div>
          {user ? (
            <Link href="/profile" className="profile-row" onClick={() => setMenuOpen(false)}>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="アイコン"
                  className="avatar"
                  style={{ objectFit: 'cover' }}
                />
              ) : (
                <div className="avatar">{userEmail.charAt(0).toUpperCase()}</div>
              )}
              <span className="profile-copy"><strong>{userEmail}</strong><small>マイページでアイコン変更</small></span>
              <ChevronRight size={16} />
            </Link>
          ) : (
            <Link href="/login" className="profile-row" onClick={() => setMenuOpen(false)}>
              <div className="avatar">N</div>
              <span className="profile-copy"><strong>ゲストユーザー</strong><small>アカウントにログイン</small></span>
              <ChevronDown size={16} />
            </Link>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="メニューを開く"><Menu size={20} /></button>
          <div className="breadcrumb">
            <span>ワークスペース</span><ChevronRight size={14} /><strong>{pageTitle}</strong>
          </div>
          <div className="top-actions">
            <span className="demo-pill"><span /> EMAIL &amp; GOOGLE AUTH</span>
            {user ? (
              <button className="top-login" onClick={handleLogout}><LogOut size={15} /> ログアウト</button>
            ) : (
              <Link href="/login" className="top-login"><LogIn size={15} /> ログイン</Link>
            )}
          </div>
        </header>

        {notice && (
          <div className="page-content" style={{ paddingBottom: 0 }}>
            <div className="notice-bar">
              <CircleHelp size={16} />{notice}
              <button onClick={() => setNotice('')} aria-label="閉じる"><X size={15} /></button>
            </div>
          </div>
        )}

        {children}

        {pathname !== '/' && (
          <footer className="page-footer">
            <span>PC負荷診断 <i>·</i> PCの状態を、わかりやすく。</span>
            <span>診断結果は入力情報からの推定です</span>
          </footer>
        )}
      </main>
    </div>
  )
}
