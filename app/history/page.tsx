'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Activity, ArrowDownRight, ArrowRight, ChevronDown, CircleHelp, Gauge, Globe, LogIn, Search, Trash2, X } from 'lucide-react'
import { deleteDiagnosis, formatJSTDate, getDiagnosesByUser } from '@/lib/diagnosisService'
import styles from './page.module.css'

function getBrowserLogo(browserName?: string): string | null {
  if (!browserName) return null
  const lower = browserName.toLowerCase()
  if (lower.includes('chrome')) return '/images/chrome-logo.svg'
  if (lower.includes('edge')) return '/images/edge-logo.svg'
  if (lower.includes('firefox')) return '/images/firefox-logo.svg'
  if (lower.includes('safari')) return '/images/safari-logo.svg'
  return null
}

export default function HistoryPage() {
  const router = useRouter()
  const [user, setUser] = useState<{ id: string; email: string } | null>(null)
  const [historyList, setHistoryList] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const raw = localStorage.getItem('pc_load_user')
    if (raw) {
      const parsed = JSON.parse(raw)
      setUser(parsed)
      loadData(parsed.id)
    } else {
      setLoading(false)
    }
  }, [])

  async function loadData(userId: string) {
    try {
      setLoading(true)
      const data = await getDiagnosesByUser(userId)
      setHistoryList(data || [])
    } catch (e) {
      setNotice('履歴の読み込みに失敗しました。')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteDiagnosis(id)
      setHistoryList((prev) => prev.filter((item) => item.id !== id))
      setNotice('診断履歴を削除しました。')
    } catch (e) {
      setNotice('削除に失敗しました。')
    }
  }

  function viewDetail(item: any) {
    sessionStorage.setItem('current_diagnosis', JSON.stringify({ ...item, isFromHistory: true }))
    router.push('/diagnose/result')
  }

  const avgScore = useMemo(() => historyList.length === 0 ? 0 : Math.round(historyList.reduce((a, b) => a + b.load_score, 0) / historyList.length), [historyList])
  const scoreDiff = useMemo(() => historyList.length < 2 ? 0 : historyList[1].load_score - historyList[0].load_score, [historyList])
  const chartData = useMemo(() => [...historyList].slice(0, 7).reverse(), [historyList])
  const latest = historyList[0] || null

  return (
    <div className={`page-content ${styles.subpage}`}>
      <div className={styles.pageIntro}>
        <div>
          <div className="eyebrow">YOUR CHECKUP LOG</div>
          <h1>診断履歴</h1>
          <p>これまでの診断結果を振り返り、改善の変化を確認できます。</p>
        </div>
        <Link href="/diagnose" className="button-primary">診断する <ArrowRight size={16} /></Link>
      </div>

      {!user ? (
        <div className={styles.loginPromptPanel}>
          <p>Supabaseに保存された診断履歴を確認・管理するにはログインしてください。</p>
          <Link href="/login" className="button-primary"><LogIn size={16} /> ログイン画面へ進む</Link>
        </div>
      ) : (
        <>
          <div className={styles.historyStats}>
            <div className={styles.statCard}>
              <div className={styles.statTop}><span className={styles.statLabel}>総診断回数</span><span className={styles.statIcon}><Activity size={17} /></span></div>
              <div className={styles.statValue}><strong>{historyList.length}</strong><small>回</small></div>
              <span className={styles.statFoot}>直近30日間</span>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statTop}><span className={styles.statLabel}>平均負荷スコア</span><span className={styles.statIcon}><Gauge size={17} /></span></div>
              <div className={styles.statValue}><strong>{avgScore}</strong><small>/100</small></div>
              <span className={styles.statFoot}>直近30日間</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>前回からの変化</span>
              <div className={`${styles.statValue} ${styles.trendGood}`}>
                <ArrowDownRight size={21} /><strong>{Math.abs(scoreDiff)}</strong><small>{scoreDiff >= 0 ? 'ポイント改善' : 'ポイント上昇'}</small>
              </div>
              <span className={styles.statFoot}>直近2回の診断を比較</span>
            </div>
          </div>

          <div className={styles.historyLayout}>
            <section className={styles.historyPanel}>
              <div className={styles.historyPanelHead}>
                <div><h2>負荷スコアの推移</h2>
                <p>過去7回の診断結果</p></div>
              </div>
              <div className={styles.chartArea}>
                <div className={styles.chartYLabels}><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
                <div className={styles.chartPlot}>
                  <div className={styles.chartGrid}><i /><i /><i /><i /><i /></div>
                  <div className={styles.chartBars}>
                    {chartData.length > 0 ? chartData.map((item) => {
                      const v = item.load_score
                      const normalized = /Z|[+-]\d{2}:?\d{2}$/.test(item.created_at) ? item.created_at : `${item.created_at}Z`
                      const d = new Date(new Date(normalized).toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }))

                      const barToneClass = v >= 70 ? styles.barHigh : v >= 40 ? styles.barMid : styles.barLow
                      return (
                        <div className={styles.chartBarWrap} key={item.id}>
                          <div className={`${styles.chartBar} ${barToneClass}`} style={{ height: `${v}%` }}><span>{v}</span></div>
                          <small>{`${d.getMonth() + 1}/${d.getDate()}`}</small>
                        </div>
                      )
                    }) : <p className={styles.chartEmpty}>データがまだありません</p>}
                  </div>
                </div>
              </div>
              <div className={styles.chartLegend}>
                <span><i className={styles.legendHigh} />高負荷</span>
                <span><i className={styles.legendMid} />注意</span>
                <span><i className={styles.legendLow} />低負荷</span>
              </div>
            </section>

            <section className={styles.historyPanel}>
              <div className={styles.historyPanelHead}>
                <div><h2>最近の診断</h2><p>最新の診断結果</p></div>
              </div>
              {latest ? (
                <>
                  <div className={styles.recentScore}>
                    <div className={`${styles.recentScoreRing} ${latest.load_score >= 70 ? styles.ringHigh : latest.load_score >= 40 ? styles.ringMid : styles.ringLow}`}>
                      <strong>{latest.load_score}</strong><small>/100</small>
                    </div>
                    <div>
                      <span className={`${styles.levelBadge} ${latest.load_score >= 70 ? styles.badgeHigh : latest.load_score >= 40 ? styles.badgeMid : styles.badgeLow}`}>
                        <i />{latest.load_score >= 70 ? '高負荷' : latest.load_score >= 40 ? '注意' : '低負荷'}
                      </span>
                      <p>{formatJSTDate(latest.created_at)}</p>
                    </div>
                  </div>
                  <div className={styles.recentMetrics}>
                    <span>CPU <b>{latest.cpu_usage}%</b></span>
                    <span>メモリ <b>{latest.memory_usage}%</b></span>
                  </div>
                  <button type="button" className={styles.recentLink} onClick={() => viewDetail(latest)}>
                    この診断の詳細を見る <ArrowRight size={15} />
                  </button>
                </>
              ) : <p className={styles.recentEmpty}>まだ診断結果が保存されていません。</p>}
            </section>
          </div>

          <section className={styles.historyTablePanel}>
            <div className={styles.tableHeading}>
              <div><h2>診断一覧</h2><p>Supabaseに保存されたすべての診断結果</p></div>
              <button type="button" className={styles.searchButton} onClick={() => loadData(user.id)}>
                <Search size={15} /> 更新
              </button>
            </div>
            <div className={styles.tableScroll}>
              <table className={styles.historyTable}>
                <thead>
                  <tr><th>診断日時</th><th>ブラウザ</th><th>CPU使用率</th><th>メモリ使用率</th><th>負荷スコア</th><th>判定</th><th>操作</th></tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className={styles.tableEmpty}>読み込み中...</td></tr>
                  ) : historyList.length === 0 ? (
                    <tr><td colSpan={7} className={styles.tableEmpty}>履歴がありません。</td></tr>
                  ) : historyList.map((row) => {
                    const badgeClass = row.load_score >= 70 ? styles.badgeHigh : row.load_score >= 40 ? styles.badgeMid : styles.badgeLow
                    const label = row.load_score >= 70 ? '高負荷' : row.load_score >= 40 ? '注意' : '低負荷'
                    const logoSrc = getBrowserLogo(row.browser)
                    return (
                      <tr key={row.id}>
                        <td className={styles.dateCell}>{formatJSTDate(row.created_at)}</td>
                        <td>
                          <span className={styles.browserCell}>
                            {logoSrc ? <img src={logoSrc} alt={row.browser} width={16} height={16} /> : (row.browser && <Globe size={15} color="#64748B" />)}
                            <span>{row.browser || '-'}</span>
                          </span>
                        </td>
                        <td>{row.cpu_usage}%</td>
                        <td>{row.memory_usage}%</td>
                        <td className={styles.scoreCell}>{row.load_score}<small>/100</small></td>
                        <td><span className={`${styles.levelBadge} ${badgeClass}`}><i />{label}</span></td>
                                                <td className={styles.actionsCell}>
                          <button type="button" className={styles.detailsLink} onClick={() => viewDetail(row)}>
                            詳細を見る <ArrowRight size={14} />
                          </button>
                          <button type="button" className={styles.deleteBtn} onClick={() => handleDelete(row.id)}>
                            <Trash2 size={14} /> 削除
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className={styles.pagination}>
              <span>全{historyList.length}件を表示</span>
            </div>
          </section>
        </>
      )}

      {notice && (
        <div className="notice-bar">
          <CircleHelp size={16} />
          {notice}
          <button type="button" onClick={() => setNotice('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}

