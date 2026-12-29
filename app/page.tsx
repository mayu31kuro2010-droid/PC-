'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, CircleHelp, Gauge, History, Monitor, ShieldCheck, Sparkles, TrendingDown, X, Zap } from 'lucide-react'
import styles from './page.module.css'

function HomeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const errorCode = searchParams.get('error_code')
    const errorDescription = searchParams.get('error_description')

    if (errorCode === 'bad_oauth_state' || errorDescription?.includes('expired')) {
      setNotice('認証の有効期限が切れました。右上の「ログイン」からもう一度お試しください。')
    } else if (errorDescription) {
      setNotice('ログイン処理中にエラーが発生しました。もう一度お試しください。')
    }

    if (errorCode || errorDescription) {
      router.replace('/', { scroll: false })
    }
  }, [searchParams, router])

  return (
    <div className="page-content">
      <section className={styles.heroPanel}>
        <div className={styles.heroCopy}>
          <div className="eyebrow">
            <span className={styles.eyebrowLine} /> PC PERFORMANCE CHECK
          </div>
          <h1>
            PCが重い原因を見つけて、<br />
            <span>快適な環境へ。</span>
          </h1>
          <p>
            CPUやメモリの状態から、パフォーマンス低下の原因と<br className={styles.desktopBreak} />
            今日からできる改善方法をわかりやすくご案内します。
          </p>
          <div className={styles.heroButtons}>
            <Link href="/diagnose" className="button-primary">
              診断をはじめる <ArrowRight size={17} />
            </Link>
            <Link href="/history" className="button-quiet">
              <History size={16} /> 診断履歴を見る
            </Link>
          </div>
          <div className={styles.heroTrust}>
            <ShieldCheck size={15} /> PCの情報は自動取得されません。数値は手動で入力します。
          </div>
        </div>

        <div className={styles.heroVisual}>
          <div className={`${styles.visualOrbit} ${styles.orbitOne}`} />
          <div className={`${styles.visualOrbit} ${styles.orbitTwo}`} />
          <div className={styles.monitorFrame}>
            <div className={styles.monitorTop}>
              <span className={styles.monitorDot} />
              <span>PERFORMANCE OVERVIEW</span>
              <span className={styles.monitorLive}>LIVE</span>
            </div>
            <div className={styles.monitorMain}>
              <div className={styles.miniScore}>
                <div className={styles.miniRing}>
                  <span>82</span>
                  <small>/100</small>
                </div>
                <div>
                  <b>高負荷</b>
                  <small>診断スコア</small>
                </div>
              </div>
              <div className={styles.miniBars}>
                <div>
                  <span>CPU</span>
                  <div className={styles.barTrack}>
                    <i style={{ width: '88%' }} />
                  </div>
                  <b>88%</b>
                </div>
                <div>
                  <span>MEMORY</span>
                  <div className={`${styles.barTrack} ${styles.barTrackMemory}`}>
                    <i style={{ width: '76%' }} />
                  </div>
                  <b>76%</b>
                </div>
              </div>
              <div className={styles.monitorBottom}>
                <span>
                  <span className={styles.statusDot} /> 最終チェック
                </span>
              </div>
            </div>
          </div>
          <div className={styles.floatingChip}>
            <span className={styles.chipIcon}>
              <TrendingDown size={16} />
            </span>
            <span>
              <b>改善ポイント</b>
              <small>あなたに合わせて提案</small>
            </span>
          </div>
          <div className={styles.visualCaption}>状況がわかれば、次の一手が見えてくる。</div>
        </div>
      </section>

      <section className={styles.stepsSection}>
        <div className={styles.sectionHeading}>
          <div>
            <div className="eyebrow">HOW IT WORKS</div>
            <h2>診断は、かんたん3ステップ。</h2>
          </div>
          <span className={styles.sectionNote}>はじめての方も安心してご利用いただけます</span>
        </div>

        <div className={styles.stepsGrid}>
          <article className={styles.stepCard}>
            <div className={styles.stepTop}>
              <span className={styles.stepIcon}>
                <Gauge size={19} />
              </span>
              <span className={styles.stepNumber}>01</span>
            </div>
            <h3>PCの状態を入力</h3>
            <p>CPU・メモリの使用率と、現在の作業内容を入力します。</p>
          </article>

          <article className={styles.stepCard}>
            <div className={styles.stepTop}>
              <span className={styles.stepIcon}>
                <Sparkles size={19} />
              </span>
              <span className={styles.stepNumber}>02</span>
            </div>
            <h3>負荷の原因を分析</h3>
            <p>入力情報をもとに、負荷の原因候補をわかりやすく整理。</p>
          </article>

          <article className={styles.stepCard}>
            <div className={styles.stepTop}>
              <span className={styles.stepIcon}>
                <Zap size={19} />
              </span>
              <span className={styles.stepNumber}>03</span>
            </div>
            <h3>改善方法を確認</h3>
            <p>優先度の高いものから、具体的な手順をご案内します。</p>
          </article>
        </div>
      </section>

      <section className={styles.bottomBanner}>
        <div className={styles.bannerIcon}>
          <Monitor size={21} />
        </div>
        <div>
          <strong>作業中のPCの高負荷、もう悩まない。</strong>
          <p>まずは今のPCの状態をチェックしてみましょう。</p>
        </div>
      </section>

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

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  )
}
