'use client'

import { formatJSTDate } from '@/lib/diagnosisService'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, ArrowRight, ChevronLeft, CircleHelp, Cpu, HardDrive, Image as ImageIcon, Plus } from 'lucide-react'
import styles from './page.module.css'

export default function ResultPage() {
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem('current_diagnosis')
    if (raw) {
      setData(JSON.parse(raw))
    }
  }, [])

  if (!data) return null
  const score = data.load_score ?? 50
  const level = score >= 70 ? '高負荷' : score >= 40 ? '注意' : '低負荷'
  const toneCardClass = score >= 70 ? '' : score >= 40 ? styles.scoreCardMid : styles.scoreCardLow
  const toneBadgeClass = score >= 70 ? styles.badgeHigh : score >= 40 ? styles.badgeMid : styles.badgeLow

  const getBarColorClass = (val: number) => {
    if (val >= 80) return styles.barHigh
    if (val >= 50) return styles.barMid
    return styles.barLow
  }

  const getProbColorClass = (probText: string) => {
    if (probText.includes('高')) return styles.probHigh
    if (probText.includes('低')) return styles.probLow
    return styles.probMid
  }

  const getProbRank = (probText?: string) => {
    if (!probText) return 2
    if (probText.includes('高')) return 1
    if (probText.includes('中')) return 2
    if (probText.includes('低')) return 3
    return 2
  }

  const rawCauses = Array.isArray(data.causes) && data.causes.length > 0
    ? data.causes.map((c: any, i: number) =>
        typeof c === 'string'
          ? { title: c, probability: i === 0 ? '可能性 高' : '可能性 中', description: `${data.work_status}および${data.browser}の使用状況から推定された要因です。` }
          : c
      )
    : [
        { title: 'ビデオ会議の映像処理', probability: '可能性 高', description: `${data.work_status}中は映像処理でCPU負荷が高まる傾向があります。` },
        { title: 'ブラウザの複数タブ・拡張機能', probability: '可能性 中', description: `${data.browser}の複数タブや拡張機能がメモリを消費しています。` },
        { title: 'バックグラウンドアプリの常駐', probability: '可能性 中', description: `メモリ使用率 ${data.memory_usage}% により複数アプリ間でリソースが競合しています。` },
      ]

  const causesList = [...rawCauses].sort(
    (a, b) => getProbRank(a.probability) - getProbRank(b.probability)
  )

  return (
    <div className={`page-content ${styles.subpage}`}>
      <div className={styles.pageIntro}>
        <div>
          <div className="eyebrow">{data.isFromHistory ? 'PAST DIAGNOSTIC LOG' : 'AI PERFORMANCE REPORT'}</div>
          <h1>診断結果</h1>
          <p>{data.isFromHistory ? '過去に保存した診断データの詳細です。' : 'Gemini AIが入力いただいたPCの状態をもとに、負荷の原因を分析しました。'}</p>
        </div>
        <div className={styles.introActions}>
          {data.isFromHistory && (
            <Link href="/history" className="button-outline">
              <ChevronLeft size={15} /> 診断履歴へ戻る
            </Link>
          )}
          <Link href="/diagnose" className={styles.newDiagnoseBtn}>
            <Plus size={15} /> 新しい診断
          </Link>
        </div>
      </div>

      <div className={styles.resultOverview}>
        <div className={`${styles.scoreCard} ${toneCardClass}`}>
          <div className={styles.scoreCardHead}>
            <span>総合負荷スコア</span>
            <span className={styles.scoreIcon}><Activity size={17} /></span>
          </div>
          <div className={styles.scoreMain}>
            <div className={styles.scoreRing} style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}>
              <div><strong>{score}</strong><small>/100</small></div>
            </div>
            <div className={styles.scoreVerdict}>
              <span className={`${styles.levelBadge} ${toneBadgeClass}`}><i />{level}</span>
              <p>
                {score >= 70
                  ? 'パフォーマンスに影響が出やすい状態です。まずは負荷の高い設定を見直しましょう。'
                  : score >= 40
                    ? '少し負荷がかかっています。いくつか設定を見直すと快適になりそうです。'
                    : '大きな問題は見られません。現在の状態を維持しましょう。'}
              </p>
            </div>
          </div>
          <div className={styles.scoreFoot}>
            <span>診断日時</span>
            <b>{formatJSTDate(data.created_at)}</b>
            <span className={styles.scoreFootSep} />
            <span className={styles.estimateLabel}>Gemini AIによる分析結果</span>
          </div>
        </div>

        <div className={styles.metricsColumn}>
          <div className={styles.metricCard}>
            <div className={`${styles.metricIcon} ${styles.metricIconBlue}`}><Cpu size={17} /></div>
            <span>CPU使用率</span>
            <strong>{data.cpu_usage}<small>%</small></strong>
            <div className={styles.metricProgress}>
              <i className={getBarColorClass(data.cpu_usage)} style={{ width: `${data.cpu_usage}%` }} />
            </div>
          </div>
          <div className={styles.metricCard}>
            <div className={`${styles.metricIcon} ${styles.metricIconIndigo}`}><HardDrive size={17} /></div>
            <span>メモリ使用率</span>
            <strong>{data.memory_usage}<small>%</small></strong>
            <div className={styles.metricProgress}>
              <i className={getBarColorClass(data.memory_usage)} style={{ width: `${data.memory_usage}%` }} />
            </div>
          </div>
          <div className={styles.metricSmall}>
            <span>ブラウザ</span>
            <b className={styles.browserInline}>
              {data.browser === 'Google Chrome' && (
                <img src="/images/chrome-logo.svg" alt="Google Chrome" width={16} height={16} />
              )}
              {data.browser === 'Microsoft Edge' && (
                <img src="/images/edge-logo.svg" alt="Microsoft Edge" width={16} height={16} />
              )}
              <span>{data.browser}</span>
            </b>
            <span>作業状況</span>
            <b>{data.work_status}</b>
          </div>
        </div>
      </div>

      {data.screenshot_url && (
        <section className={`${styles.causesPanel} ${styles.screenshotPanel}`}>
          <div className={styles.sectionHeadingCompact}>
            <div>
              <div className="eyebrow">ATTACHED SCREENSHOT</div>
              <h2 className={styles.screenshotTitle}>
                <ImageIcon size={18} color="#2563EB" /> 診断時のスクリーンショット
              </h2>
            </div>
            <a
              href={data.screenshot_url}
              target="_blank"
              rel="noopener noreferrer"
              className={`button-outline ${styles.zoomBtn}`}
            >
              別タブで拡大表示
            </a>
          </div>
          <div className={styles.screenshotBox}>
            <img
              src={data.screenshot_url}
              alt="診断時に添付されたスクリーンショット"
              className={styles.screenshotImg}
            />
          </div>
        </section>
      )}

      <section className={styles.causesPanel}>
        <div className={styles.sectionHeadingCompact}>
          <div>
            <div className="eyebrow">POSSIBLE CAUSES</div>
            <h2>AIが特定した考えられる原因</h2>
          </div>
          <span className={styles.estimateLabel}>※ 入力内容からのAI推定です</span>
        </div>
        <div className={styles.causesGrid}>
          {causesList.map((cause: any, idx: number) => {
            const probLabel = cause.probability || '可能性 中'
            return (
              <article className={styles.causeCard} key={idx}>
                <div className={styles.causeTop}>
                  <span>0{idx + 1}</span>
                  <span className={`${styles.probability} ${getProbColorClass(probLabel)}`}>
                    <i /> {probLabel}
                  </span>
                </div>
                <h3>{cause.title}</h3>
                <p>{cause.description}</p>
                <div className={styles.causeNote}><CircleHelp size={13} /> 状況により異なる場合があります</div>
              </article>
            )
          })}
        </div>
        <Link href="/diagnose/actions" className={`button-primary ${styles.actionCta}`}>
          AIの改善方法を見る <ArrowRight size={17} />
        </Link>
      </section>
    </div>
  )
}
