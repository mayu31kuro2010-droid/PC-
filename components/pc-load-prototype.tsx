'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, Bookmark, Check,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Cpu,
  Gauge, HardDrive, History, House, Laptop, LoaderCircle,
  LogIn, LogOut, Menu, Monitor, Plus, Search, Settings2,
  ShieldCheck, Sparkles, Trash2, TrendingDown, X, Zap
} from 'lucide-react'
import {
  loginOrRegisterUser,
  createDiagnosis,
  getDiagnosesByUser,
  deleteDiagnosis,
} from '@/lib/diagnosisService'

type View = 'home' | 'diagnose' | 'result' | 'actions' | 'history' | 'login'

type DiagnosisRecord = {
  id: string
  user_id: string
  cpu_usage: number
  memory_usage: number
  browser: string
  work_status: string
  load_score: number
  causes: string[]
  actions: string[]
  created_at: string
}

export default function PcLoadPrototype() {
  const [view, setView] = useState<View>('home')
  const [menuOpen, setMenuOpen] = useState(false)
  const [cpu, setCpu] = useState(88)
  const [memory, setMemory] = useState(76)
  const [browser, setBrowser] = useState('Google Chrome')
  const [work, setWork] = useState('Web会議（Google Meetなど）')
  const [expanded, setExpanded] = useState<number | null>(0)
  const [saved, setSaved] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login')
  const [notice, setNotice] = useState('')

  // Supabase連携ステート
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string } | null>(null)
  const [historyList, setHistoryList] = useState<DiagnosisRecord[]>([])
  const [selectedHistory, setSelectedHistory] = useState<DiagnosisRecord | null>(null)
  const [loading, setLoading] = useState(false)

  // 表示用のスコア・判定（履歴詳細表示中はその値、新規診断時は入力値を表示）
  const displayCpu = selectedHistory ? selectedHistory.cpu_usage : cpu
  const displayMemory = selectedHistory ? selectedHistory.memory_usage : memory
  const displayBrowser = selectedHistory ? selectedHistory.browser : browser
  const displayWork = selectedHistory ? selectedHistory.work_status : work

  const score = useMemo(() => {
    if (selectedHistory) return selectedHistory.load_score
    return Math.min(100, Math.round(cpu * 0.55 + memory * 0.35 + (work.includes('会議') ? 12 : 4)))
  }, [cpu, memory, work, selectedHistory])

  const level = score >= 70 ? '高負荷' : score >= 40 ? '注意' : '低負荷'
  const tone = score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low'

  const go = (next: View) => {
    if (next === 'diagnose') setSelectedHistory(null)
    setView(next)
    setMenuOpen(false)
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 初回読み込み時にログイン状態を復元
  useEffect(() => {
    const savedUser = localStorage.getItem('pc_load_user')
    if (savedUser) {
      const parsed = JSON.parse(savedUser)
      setCurrentUser(parsed)
      loadHistory(parsed.id)
    }
  }, [])

  // 履歴画面を開いたときに最新データを取得（Read）
  useEffect(() => {
    if (view === 'history' && currentUser) {
      loadHistory(currentUser.id)
    }
  }, [view, currentUser])

  async function loadHistory(userId: string) {
    try {
      setLoading(true)
      const data = await getDiagnosesByUser(userId)
      setHistoryList(data || [])
    } catch (err) {
      console.error(err)
      setNotice('履歴の読み込みに失敗しました。')
    } finally {
      setLoading(false)
    }
  }

  const actions = [
    {
      title: 'Meetの視覚効果をオフにする',
      priority: '優先度 高',
      effect: 'CPU使用率を 10〜20% 抑えられる可能性があります',
      steps: [
        'Google Meet画面下部の「その他のオプション」を開きます。',
        '「視覚効果」を選び、背景ぼかしやエフェクトをオフにします。',
        '映像の画質を「標準画質」に変更して負荷の変化を確認します。',
      ],
    },
    {
      title: '使っていないタブを閉じる',
      priority: '優先度 高',
      effect: 'メモリとブラウザの処理負荷を軽減できます',
      steps: [
        '作業中のタブだけを残し、動画や使っていないページを閉じます。',
        '必要なページはブックマークして、あとから開けるようにします。',
      ],
    },
    {
      title: 'バックグラウンドアプリを整理する',
      priority: '優先度 中',
      effect: 'CPUとメモリに余裕をつくれます',
      steps: [
        'Windowsのタスクマネージャーを開きます（Ctrl + Shift + Esc）。',
        '「プロセス」タブで使用率の高いアプリを確認します。',
        '作業に不要なアプリだけを選んで終了します。',
      ],
    },
  ]

  function handleAnalyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSelectedHistory(null)
    setSaved(false)
    go('result')
  }

  // 1. ログイン / 新規登録（Create / Read）
  async function handleAuthSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim()) return
    try {
      setLoading(true)
      const user = await loginOrRegisterUser(email.trim())
      setCurrentUser(user)
      localStorage.setItem('pc_load_user', JSON.stringify(user))
      await loadHistory(user.id)
      go('home')
      setNotice(`${user.email} としてログインしました。`)
    } catch (err: any) {
      console.error(err)
      setNotice(`認証エラー: ${err.message || '接続に失敗しました'}`)
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    setCurrentUser(null)
    setHistoryList([])
    setSelectedHistory(null)
    localStorage.removeItem('pc_load_user')
    go('home')
    setNotice('ログアウトしました。')
  }

  // 2. 診断結果の保存（Create）
  async function handleSave() {
    if (!currentUser) {
      go('login')
      setNotice('診断結果を保存するにはログインしてください。')
      return
    }
    try {
      setLoading(true)
      await createDiagnosis({
        user_id: currentUser.id,
        cpu_usage: displayCpu,
        memory_usage: displayMemory,
        browser: displayBrowser,
        work_status: displayWork,
        load_score: score,
        causes: ['ビデオ会議の映像処理', 'ブラウザの複数タブ・拡張機能', '複数アプリによるメモリ圧迫'],
        actions: actions.map((a) => a.title),
      })
      setSaved(true)
      setNotice('Supabaseのデータベースに診断結果を保存しました。')
      await loadHistory(currentUser.id)
    } catch (err: any) {
      console.error(err)
      setNotice(`保存エラー: ${err.message || '保存に失敗しました'}`)
    } finally {
      setLoading(false)
    }
  }

  // 3. 診断履歴の削除（Delete）
  async function handleDelete(id: string) {
    try {
      setLoading(true)
      await deleteDiagnosis(id)
      setHistoryList((prev) => prev.filter((item) => item.id !== id))
      setNotice('診断履歴を削除しました。')
    } catch (err: any) {
      console.error(err)
      setNotice(`削除エラー: ${err.message || '削除に失敗しました'}`)
    } finally {
      setLoading(false)
    }
  }

  // 履歴サマリー集計
  const avgScore = useMemo(() => {
    if (historyList.length === 0) return 0
    return Math.round(historyList.reduce((acc, cur) => acc + cur.load_score, 0) / historyList.length)
  }, [historyList])

  const scoreDiff = useMemo(() => {
    if (historyList.length < 2) return 0
    return historyList[1].load_score - historyList[0].load_score
  }, [historyList])

  const recentChartData = useMemo(() => {
    return [...historyList].slice(0, 7).reverse()
  }, [historyList])

  const latestItem = historyList[0] || null

  const navItems: { label: string; icon: typeof House; view: View }[] = [
    { label: 'ホーム', icon: House, view: 'home' },
    { label: 'PC負荷診断', icon: Activity, view: 'diagnose' },
    { label: '診断履歴', icon: History, view: 'history' },
  ]

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <button className="brand" onClick={() => go('home')} aria-label="PC負荷診断 ホーム">
          <span className="brand-mark"><Activity size={20} strokeWidth={2.5} /></span>
          <span className="brand-copy"><strong>PC負荷診断</strong><small>PERFORMANCE CARE</small></span>
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="メインナビゲーション">
          {navItems.map(({ label, icon: Icon, view: target }) => (
            <button
              key={label}
              onClick={() => go(target)}
              className={`nav-link ${view === target || (target === 'diagnose' && (view === 'result' || view === 'actions')) ? 'active' : ''}`}
            >
              <Icon size={18} />
              {label}
              {target === 'diagnose' && <span className="nav-hot">NEW</span>}
            </button>
          ))}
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
          {currentUser ? (
            <button className="profile-row" onClick={handleLogout}>
              <div className="avatar">{currentUser.email.charAt(0).toUpperCase()}</div>
              <span className="profile-copy">
                <strong>{currentUser.email}</strong>
                <small>クリックしてログアウト</small>
              </span>
              <LogOut size={16} />
            </button>
          ) : (
            <button className="profile-row" onClick={() => go('login')}>
              <div className="avatar">N</div>
              <span className="profile-copy">
                <strong>ゲストユーザー</strong>
                <small>アカウントにログイン</small>
              </span>
              <ChevronDown size={16} />
            </button>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="メニューを開く">
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            <span>ワークスペース</span>
            <ChevronRight size={14} />
            <strong>
              {view === 'home' ? 'ホーム'
                : view === 'diagnose' ? 'PC負荷診断'
                : view === 'result' ? '診断結果'
                : view === 'actions' ? '改善方法'
                : view === 'history' ? '診断履歴'
                : 'ログイン'}
            </strong>
          </div>
                    <div className="top-actions">
            <span className="demo-pill"><span /> SUPABASE CONNECTED</span>
            {currentUser ? (
              <button className="top-login" onClick={handleLogout}>
                <LogOut size={15} /> ログアウト
              </button>
            ) : (
              <button className="top-login" onClick={() => go('login')}>
                <LogIn size={15} /> ログイン
              </button>
            )}
          </div>
        </header>

        {notice && view !== 'actions' && view !== 'history' && view !== 'login' && (
          <div className="page-content" style={{ paddingBottom: 0 }}>
            <div className="notice-bar">
              <CircleHelp size={16} />
              {notice}
              <button onClick={() => setNotice('')} aria-label="閉じる"><X size={15} /></button>
            </div>
          </div>
        )}

        {/* ホーム画面 */}
        {view === 'home' && (
          <div className="page-content home-content">
            <section className="hero-panel">
              <div className="hero-copy">
                <div className="eyebrow"><span className="eyebrow-line" /> PC PERFORMANCE CHECK</div>
                <h1>PCが重い原因を見つけて、<br /><span>快適な環境へ。</span></h1>
                <p>CPUやメモリの状態から、パフォーマンス低下の原因と<br className="desktop-break" />今日からできる改善方法をわかりやすくご案内します。</p>
                <div className="hero-buttons">
                  <button className="button-primary" onClick={() => go('diagnose')}>診断をはじめる <ArrowRight size={17} /></button>
                  <button className="button-quiet" onClick={() => go('history')}><History size={16} /> 診断履歴を見る</button>
                </div>
                <div className="hero-trust"><ShieldCheck size={15} /> PCの情報は自動取得されません。数値は手動で入力します。</div>
              </div>
              <div className="hero-visual" aria-label="PCパフォーマンスのサンプル表示">
                <div className="visual-orbit orbit-one" />
                <div className="visual-orbit orbit-two" />
                <div className="monitor-frame">
                  <div className="monitor-top"><span className="monitor-dot" /><span>PERFORMANCE OVERVIEW</span><span className="monitor-live">LIVE</span></div>
                  <div className="monitor-main">
                    <div className="mini-score"><div className="mini-ring"><span>82</span><small>/100</small></div><div><b>高負荷</b><small>診断スコア</small></div></div>
                    <div className="mini-bars">
                      <div><span>CPU</span><div className="bar-track"><i style={{ width: '88%' }} /></div><b>88%</b></div>
                      <div><span>MEMORY</span><div className="bar-track memory"><i style={{ width: '76%' }} /></div><b>76%</b></div>
                    </div>
                    <div className="monitor-bottom"><span><span className="status-dot" /> 最終チェック</span><b>たった 30 秒</b></div>
                  </div>
                </div>
                <div className="floating-chip"><span className="chip-icon"><TrendingDown size={16} /></span><span><b>改善ポイント</b><small>あなたに合わせて提案</small></span></div>
                <div className="visual-caption">状況がわかれば、次の一手が見えてくる。</div>
              </div>
            </section>
            <section className="steps-section">
              <div className="section-heading"><div><div className="eyebrow">HOW IT WORKS</div><h2>診断は、かんたん3ステップ。</h2></div><span className="section-note">はじめての方も安心してご利用いただけます</span></div>
              <div className="steps-grid">
                <Step number="01" icon={<Gauge size={19} />} title="PCの状態を入力" body="CPU・メモリの使用率と、今の作業内容を入力します。" />
                <Step number="02" icon={<Sparkles size={19} />} title="負荷の原因を分析" body="入力情報をもとに、負荷の原因候補をわかりやすく整理。" />
                <Step number="03" icon={<Zap size={19} />} title="改善方法を確認" body="優先度の高いものから、具体的な手順をご案内します。" />
              </div>
            </section>
            <section className="bottom-banner">
              <div className="banner-icon"><Monitor size={21} /></div>
              <div><strong>会議中のフリーズ、もう悩まない。</strong><p>まずは今のPCの状態をチェックしてみましょう。</p></div>
              <button onClick={() => go('diagnose')}>無料で診断する <ArrowRight size={16} /></button>
            </section>
          </div>
        )}

        {/* PC負荷診断画面 */}
        {view === 'diagnose' && (
          <div className="page-content subpage">
            <div className="page-intro">
              <div><div className="eyebrow">DIAGNOSTIC / 01</div><h1>PC負荷診断</h1><p>現在のPCの状態を入力してください。数値はタスクマネージャーで確認できます。</p></div>
              <div className="time-badge"><span className="time-dot" /> 所要時間 約30秒</div>
            </div>
            <div className="diagnose-layout">
              <form className="form-panel" onSubmit={handleAnalyze}>
                <div className="panel-title"><div className="panel-icon"><Settings2 size={18} /></div><div><h2>現在のPCの状態</h2><p>すべての項目を入力してください</p></div></div>
                <div className="range-field">
                  <div className="field-label"><label htmlFor="cpu">CPU使用率</label><span className="field-hint">0〜100%</span></div>
                  <div className="range-value"><strong>{cpu}</strong><span>%</span><span className="range-state">{cpu >= 80 ? '高め' : cpu >= 50 ? 'やや高め' : '正常範囲'}</span></div>
                  <input id="cpu" aria-label="CPU使用率" type="range" min="0" max="100" value={cpu} onChange={e => setCpu(Number(e.target.value))} className="range-input" style={{ '--range-progress': `${cpu}%` } as React.CSSProperties} />
                  <div className="range-labels"><span>低い</span><span>高い</span></div>
                </div>
                <div className="range-field">
                  <div className="field-label"><label htmlFor="memory">メモリ使用率</label><span className="field-hint">0〜100%</span></div>
                  <div className="range-value"><strong>{memory}</strong><span>%</span><span className="range-state">{memory >= 80 ? '高め' : memory >= 60 ? 'やや高め' : '正常範囲'}</span></div>
                  <input id="memory" aria-label="メモリ使用率" type="range" min="0" max="100" value={memory} onChange={e => setMemory(Number(e.target.value))} className="range-input memory-range" style={{ '--range-progress': `${memory}%` } as React.CSSProperties} />
                  <div className="range-labels"><span>低い</span><span>高い</span></div>
                </div>
                <div className="field-row">
                  <label htmlFor="browser">ブラウザ</label>
                  <select id="browser" value={browser} onChange={e => setBrowser(e.target.value)}>
                    <option>Google Chrome</option>
                    <option>Microsoft Edge</option>
                    <option>その他</option>
                  </select>
                </div>
                <div className="field-row">
                  <label htmlFor="work">現在の作業状況</label>
                  <select id="work" value={work} onChange={e => setWork(e.target.value)}>
                    <option>Web会議（Google Meetなど）</option>
                    <option>プログラミング・開発作業</option>
                    <option>複数アプリケーションの同時使用</option>
                    <option>ブラウザでの通常作業</option>
                    <option>その他</option>
                  </select>
                </div>
                <div className="privacy-note"><ShieldCheck size={16} /><span>入力した情報は診断のためだけに使用されます。</span></div>
                <button type="submit" className="button-primary submit-button">診断する <ArrowRight size={17} /></button>
              </form>
              <aside className="diagnose-aside">
                <div className="aside-callout"><span className="aside-symbol"><Laptop size={20} /></span><h3>数値の確認方法</h3><p>Windowsのタスクマネージャーを開き、「パフォーマンス」タブでCPUとメモリの使用率を確認できます。</p><div className="shortcut"><kbd>Ctrl</kbd><span>+</span><kbd>Shift</kbd><span>+</span><kbd>Esc</kbd></div><small>ショートカットキーで開く</small></div>
                <div className="aside-tip"><div className="tip-label"><Sparkles size={14} /> POINT</div><p>Web会議中に動作が重い場合は、会議中の数値を入力すると、より状況に合った提案ができます。</p></div>
                <div className="estimate-card"><div className="estimate-title"><Activity size={15} /> 現在の入力値</div><div className="estimate-row"><span>CPU</span><b>{cpu}%</b></div><div className="estimate-row"><span>メモリ</span><b>{memory}%</b></div></div>
              </aside>
            </div>
          </div>
        )}

        {/* 診断結果画面 */}
        {view === 'result' && (
          <div className="page-content subpage">
            <div className="page-intro">
              <div><div className="eyebrow">YOUR PERFORMANCE REPORT</div><h1>診断結果</h1><p>入力いただいたPCの状態をもとに、負荷の傾向を分析しました。</p></div>
              <button className="button-outline" onClick={() => go('diagnose')}><Plus size={15} /> 新しい診断</button>
            </div>
            <div className="result-overview">
              <div className={`score-card ${tone}`}>
                <div className="score-card-head"><span className="score-label">総合負荷スコア</span><span className="score-icon"><Activity size={17} /></span></div>
                <div className="score-main">
                  <div className="score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}><div><strong>{score}</strong><small>/100</small></div></div>
                  <div className="score-verdict"><span className={`level-badge ${tone}`}><i />{level}</span><p>{score >= 70 ? 'パフォーマンスに影響が出やすい状態です。まずは負荷の高い設定を見直しましょう。' : score >= 40 ? '少し負荷がかかっています。いくつか設定を見直すと快適になりそうです。' : '大きな問題は見られません。現在の状態を維持しましょう。'}</p></div>
                </div>
                <div className="score-foot">
                  <span>診断日時</span>
                  <b>{selectedHistory ? new Date(selectedHistory.created_at).toLocaleString('ja-JP') : '現在'}</b>
                  <span className="score-foot-sep" />
                  <span className="estimate-label">入力内容からの推定です</span>
                </div>
              </div>
              <div className="metrics-column">
                <Metric icon={<Cpu size={17} />} label="CPU使用率" value={displayCpu} unit="%" color="blue" />
                                <Metric icon={<HardDrive size={17} />} label="メモリ使用率" value={displayMemory} unit="%" color="indigo" />
                <div className="metric-small">
                  <span>ブラウザ</span>
                  <b>{displayBrowser}</b>
                  <span>作業状況</span>
                  <b>{displayWork}</b>
                </div>
              </div>
            </div>
            <section className="causes-panel">
              <div className="section-heading compact">
                <div><div className="eyebrow">POSSIBLE CAUSES</div><h2>考えられる原因</h2></div>
                <span className="estimate-label">※ 入力内容からの推定です</span>
              </div>
              <div className="causes-grid">
                <Cause number="01" title="ビデオ会議の映像処理" probability="可能性 高" text={`${displayWork}中は、映像や背景効果の処理でCPUに負荷がかかることがあります。CPU使用率 ${displayCpu}% が続く場合、会議の映像処理が影響している可能性があります。`} />
                <Cause number="02" title="ブラウザの複数タブ・拡張機能" probability="可能性 中" text={`${displayBrowser}で複数のタブや拡張機能を同時に動かすと、CPUとメモリを消費します。特に動画再生タブは負荷が高くなりがちです。`} />
                <Cause number="03" title="複数アプリによるメモリ圧迫" probability="可能性 中" text={`メモリ使用率が ${displayMemory}% です。開発ツールや動画などを同時に使用している場合、アプリ間でメモリを取り合っている可能性があります。`} />
              </div>
              <button className="button-primary action-cta" onClick={() => go('actions')}>改善方法を見る <ArrowRight size={17} /></button>
            </section>
          </div>
        )}

        {/* 改善方法画面 */}
        {view === 'actions' && (
          <div className="page-content subpage">
            <div className="page-intro">
              <div><div className="eyebrow">PERSONALIZED ACTION PLAN</div><h1>改善方法</h1><p>効果が期待できるものから、できる範囲で試してみましょう。</p></div>
              <span className={`level-badge ${tone}`}><i />{level} ・ スコア {score}</span>
            </div>
            <div className="action-summary">
              <div className="summary-score"><Gauge size={19} /><span>今回の負荷スコア</span><b>{score}<small>/100</small></b></div>
              <p><Sparkles size={16} /> あなたの利用状況に合わせて、3つの改善方法をピックアップしました。</p>
            </div>
            <div className="action-list">
              {actions.map((action, index) => (
                <article className={`action-card ${expanded === index ? 'expanded' : ''}`} key={action.title}>
                  <button className="action-head" onClick={() => setExpanded(expanded === index ? null : index)} aria-expanded={expanded === index}>
                    <div className={`action-number n-${index + 1}`}>0{index + 1}</div>
                    <div className="action-title">
                      <h2>{action.title}</h2>
                      <div className="action-meta"><span className={index === 0 ? 'priority-high' : 'priority-mid'}>{action.priority}</span><span>{action.effect}</span></div>
                    </div>
                    <ChevronDown className="action-chevron" size={18} />
                  </button>
                  {expanded === index && (
                    <div className="action-details">
                      <div className="detail-label">具体的な手順</div>
                      <ol>{action.steps.map((step, stepIndex) => <li key={step}><span>{stepIndex + 1}</span>{step}</li>)}</ol>
                    </div>
                  )}
                </article>
              ))}
            </div>
            <div className="action-footer">
              <button className="button-outline" onClick={() => go('result')}><ChevronLeft size={16} /> 診断結果へ戻る</button>
              <div>
                {!selectedHistory && (
                  <button className={`button-save ${saved ? 'saved' : ''}`} onClick={handleSave} disabled={saved || loading}>
                    {saved ? <Check size={16} /> : <Bookmark size={16} />}
                    {loading ? '保存中...' : saved ? '保存しました' : '診断結果を保存'}
                  </button>
                )}
                <button className="button-primary" onClick={() => go('diagnose')}>もう一度診断 <ArrowRight size={16} /></button>
              </div>
            </div>
            {notice && <div className="notice-bar"><CircleHelp size={16} />{notice}<button onClick={() => setNotice('')} aria-label="閉じる"><X size={15} /></button></div>}
          </div>
        )}
                {/* 診断履歴画面（Read / Delete） */}
        {view === 'history' && (
          <div className="page-content subpage">
            <div className="page-intro">
              <div><div className="eyebrow">YOUR CHECKUP LOG</div><h1>診断履歴</h1><p>これまでの診断結果を振り返り、改善の変化を確認できます。</p></div>
              <button className="button-primary" onClick={() => go('diagnose')}>診断する <ArrowRight size={16} /></button>
            </div>

            {!currentUser ? (
              <div className="form-panel" style={{ textAlign: 'center', padding: '48px 24px' }}>
                <p style={{ marginBottom: '16px', color: '#475569' }}>Supabaseに保存された診断履歴を確認・管理するにはログインしてください。</p>
                <button className="button-primary" onClick={() => go('login')} style={{ margin: '0 auto' }}>
                  <LogIn size={16} /> ログイン画面へ進む
                </button>
              </div>
            ) : (
              <>
                <div className="history-stats">
                  <Stat label="総診断回数" value={String(historyList.length)} unit="回" icon={<Activity size={17} />} />
                  <Stat label="平均負荷スコア" value={String(avgScore)} unit="/100" icon={<Gauge size={17} />} />
                  <div className="stat-card">
                    <span className="stat-label">前回からの変化</span>
                    <div className="stat-value trend-good">
                      <ArrowDownRight size={21} />
                      <strong>{Math.abs(scoreDiff)}</strong>
                      <small>{scoreDiff >= 0 ? 'ポイント改善' : 'ポイント上昇'}</small>
                    </div>
                    <span className="stat-foot">直近2回の診断を比較</span>
                  </div>
                </div>

                <div className="history-layout">
                  <section className="history-panel">
                    <div className="history-panel-head">
                      <div><h2>負荷スコアの推移</h2><p>過去7回の診断結果</p></div>
                      <button className="period-select">過去7回 <ChevronDown size={14} /></button>
                    </div>
                    <div className="chart-area">
                      <div className="chart-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
                      <div className="chart-plot">
                        <div className="chart-grid"><i /><i /><i /><i /><i /></div>
                        <div className="chart-bars">
                          {recentChartData.length > 0 ? recentChartData.map((item) => {
                            const v = item.load_score
                            const d = new Date(item.created_at)
                            const labelDate = `${d.getMonth() + 1}/${d.getDate()}`
                            return (
                              <div className="chart-bar-wrap" key={item.id}>
                                <div className={`chart-bar ${v >= 70 ? 'bar-high' : v >= 40 ? 'bar-mid' : 'bar-low'}`} style={{ height: `${v}%` }}><span>{v}</span></div>
                                <small>{labelDate}</small>
                              </div>
                            )
                          }) : (
                            <p style={{ color: '#94A3B8', fontSize: '13px', margin: 'auto' }}>データがまだありません</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="chart-legend"><span><i className="legend-high" />高負荷</span><span><i className="legend-mid" />注意</span><span><i className="legend-low" />低負荷</span></div>
                  </section>

                  <section className="history-panel recent-panel">
                    <div className="history-panel-head">
                      <div><h2>最近の診断</h2><p>最新の診断結果</p></div>
                      <button className="text-link" onClick={() => setNotice('すべての履歴を一覧に表示しています。')}>すべて見る <ArrowRight size={14} /></button>
                    </div>
                    {latestItem ? (
                      <>
                        <div className="recent-score">
                          <div className="recent-score-ring"><strong>{latestItem.load_score}</strong><small>/100</small></div>
                          <div>
                            <span className={`level-badge ${latestItem.load_score >= 70 ? 'high' : latestItem.load_score >= 40 ? 'mid' : 'low'}`}>
                              <i />{latestItem.load_score >= 70 ? '高負荷' : latestItem.load_score >= 40 ? '注意' : '低負荷'}
                            </span>
                            <p>{new Date(latestItem.created_at).toLocaleString('ja-JP')}</p>
                          </div>
                        </div>
                        <div className="recent-metrics"><span>CPU <b>{latestItem.cpu_usage}%</b></span><span>メモリ <b>{latestItem.memory_usage}%</b></span></div>
                        <button className="recent-link" onClick={() => { setSelectedHistory(latestItem); go('result') }}>この診断の詳細を見る <ArrowRight size={15} /></button>
                      </>
                    ) : (
                      <p style={{ color: '#64748B', fontSize: '14px', padding: '24px 0' }}>まだ診断結果が保存されていません。</p>
                    )}
                  </section>
                </div>

                <section className="history-table-panel">
                  <div className="table-heading">
                    <div><h2>診断一覧</h2><p>Supabaseに保存されたすべての診断結果</p></div>
                    <button className="search-button" onClick={() => loadHistory(currentUser.id)}><Search size={15} /> 更新</button>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr><th>診断日時</th><th>CPU使用率</th><th>メモリ使用率</th><th>負荷スコア</th><th>判定</th><th>操作</th></tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr><td colSpan={6} style={{ textAlign: 'center', padding: '24px' }}>読み込み中...</td></tr>
                        ) : historyList.length === 0 ? (
                          <tr><td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>履歴がありません。「診断する」から結果を保存してください。</td></tr>
                        ) : (
                          historyList.map((row) => {
                            const rowTone = row.load_score >= 70 ? 'high' : row.load_score >= 40 ? 'mid' : 'low'
                            const rowLabel = row.load_score >= 70 ? '高負荷' : row.load_score >= 40 ? '注意' : '低負荷'
                            return (
                              <tr key={row.id}>
                                <td className="date-cell">{new Date(row.created_at).toLocaleString('ja-JP')}</td>
                                <td>{row.cpu_usage}%</td>
                                <td>{row.memory_usage}%</td>
                                <td className="score-cell">{row.load_score}<small>/100</small></td>
                                <td><span className={`level-badge ${rowTone}`}><i />{rowLabel}</span></td>
                                <td style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                  <button className="details-link" onClick={() => { setSelectedHistory(row); go('result') }}>詳細を見る <ArrowRight size={14} /></button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(row.id)}
                                    style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600 }}
                                  >
                                    <Trash2 size={14} /> 削除
                                  </button>
                                </td>
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="pagination"><span>全{historyList.length}件を表示</span></div>
                </section>
              </>
            )}
            {notice && <div className="notice-bar"><CircleHelp size={16} />{notice}<button onClick={() => setNotice('')} aria-label="閉じる"><X size={15} /></button></div>}
          </div>
        )}

        {/* ログイン・新規登録画面（Create / Read） */}
        {view === 'login' && (
          <div className="page-content auth-wrap">
            <div className="auth-card">
              <div className="auth-mark"><Activity size={22} /></div>
              <div className="eyebrow">WELCOME BACK</div>
              <h1>診断履歴を保存する</h1>
              <p className="auth-desc">ログインすると、過去の診断結果をいつでも確認できます。</p>
              <div className="auth-tabs">
                <button type="button" className={authTab === 'login' ? 'selected' : ''} onClick={() => setAuthTab('login')}>ログイン</button>
                <button type="button" className={authTab === 'signup' ? 'selected' : ''} onClick={() => setAuthTab('signup')}>新規登録</button>
              </div>
              <form onSubmit={handleAuthSubmit}>
                <label htmlFor="email">メールアドレス</label>
                <input id="email" type="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                <label htmlFor="password">パスワード</label>
                <input id="password" type="password" placeholder="8文字以上" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} />
                <button type="submit" className="button-primary auth-submit" disabled={loading}>
                  {loading ? '通信中...' : authTab === 'login' ? 'ログイン' : '新規登録してログイン'} <ArrowRight size={16} />
                </button>
              </form>
              <div className="auth-divider"><span />または<span /></div>
                            <button className="guest-button" onClick={() => go('diagnose')}>ログインせずに診断する</button>
              <button className="auth-back" onClick={() => go('home')}><ChevronLeft size={15} /> ホームへ戻る</button>
            </div>
            {notice && <div className="notice-bar"><CircleHelp size={16} />{notice}<button onClick={() => setNotice('')} aria-label="閉じる"><X size={15} /></button></div>}
          </div>
        )}

        {view !== 'home' && <footer className="page-footer"><span>PC負荷診断 <i>·</i> PCの状態を、わかりやすく。</span><span>診断結果は入力情報からの推定です</span></footer>}
      </main>
    </div>
  )
}

function Step({ number, icon, title, body }: { number: string; icon: React.ReactNode; title: string; body: string }) {
  return <article className="step-card"><div className="step-top"><span className="step-icon">{icon}</span><span className="step-number">{number}</span></div><h3>{title}</h3><p>{body}</p></article>
}

function Metric({ icon, label, value, unit, color }: { icon: React.ReactNode; label: string; value: number; unit: string; color: string }) {
  return <div className="metric-card"><div className={`metric-icon ${color}`}>{icon}</div><span>{label}</span><strong>{value}<small>{unit}</small></strong><div className="metric-progress"><i style={{ width: `${value}%` }} /></div></div>
}

function Cause({ number, title, probability, text }: { number: string; title: string; probability: string; text: string }) {
  return <article className="cause-card"><div className="cause-top"><span>{number}</span><span className="probability"><i /> {probability}</span></div><h3>{title}</h3><p>{text}</p><div className="cause-note"><CircleHelp size={13} /> 状況により異なる場合があります</div></article>
}

function Stat({ label, value, unit, icon }: { label: string; value: string; unit: string; icon: React.ReactNode }) {
  return <div className="stat-card"><div className="stat-top"><span className="stat-label">{label}</span><span className="stat-icon">{icon}</span></div><div className="stat-value"><strong>{value}</strong><small>{unit}</small></div><span className="stat-foot">直近30日間</span></div>
}





