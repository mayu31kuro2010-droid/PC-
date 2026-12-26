'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Bookmark, Check, ChevronDown, ChevronLeft, CircleHelp, Gauge, Sparkles, X } from 'lucide-react'
import { createDiagnosis } from '@/lib/diagnosisService'
import styles from './page.module.css'

const fallbackActions = [
  { title: '視覚効果や高負荷機能をオフにする', priority: '優先度 高', effect: 'CPU使用率を抑えられる可能性があります', steps: ['使用中のアプリの設定画面を開きます。', '背景ぼかしやアニメーション効果をオフにします。', '負荷の変化を確認します。'] },
  { title: '使っていないタブを閉じる', priority: '優先度 高', effect: 'メモリとブラウザの処理負荷を軽減できます', steps: ['作業中のタブだけを残し、不要なタブを閉じます。', '必要なページはブックマークして整理します。'] },
  { title: 'バックグラウンドアプリを整理する', priority: '優先度 中', effect: 'CPUとメモリに余裕をつくれます', steps: ['タスクマネージャーを開きます（Ctrl + Shift + Esc）。', '使用率の高い不要なアプリを終了します。'] },
]

export default function ActionsPage() {
  const router = useRouter()
  const [data, setData] = useState<any>(null)
  const [expanded, setExpanded] = useState<number | null>(0)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const raw = sessionStorage.getItem('current_diagnosis')
    if (raw) setData(JSON.parse(raw))
  }, [])

  const actionList = Array.isArray(data?.actions) && data.actions.length > 0
    ? data.actions.map((a: any, i: number) =>
        typeof a === 'string'
          ? { title: a, priority: i === 0 ? '優先度 高' : '優先度 中', effect: 'パフォーマンス改善が期待できます', steps: ['設定画面を開いて該当項目を見直します。', '変更後にタスクマネージャーで負荷の変化を確認します。'] }
          : a
      )
    : fallbackActions

  async function handleSave() {
    const userRaw = localStorage.getItem('pc_load_user')
    if (!userRaw) {
      router.push('/login')
      return
    }
    const user = JSON.parse(userRaw)
    try {
      setLoading(true)
      await createDiagnosis({
        user_id: user.id,
        cpu_usage: data.cpu_usage,
        memory_usage: data.memory_usage,
        browser: data.browser,
        work_status: data.work_status,
        load_score: data.load_score,
        causes: Array.isArray(data.causes) ? data.causes.map((c: any) => (typeof c === 'string' ? c : c.title)) : [],
        actions: actionList.map((a: any) => a.title),
        screenshot_url: data.screenshot_url || null,
      })
      setSaved(true)
      setNotice('SupabaseのデータベースにAI診断結果を保存しました。')
    } catch (err: any) {
      setNotice(`保存エラー: ${err.message || '保存に失敗しました'}`)
    } finally {
      setLoading(false)
    }
  }

  const getPriorityClass = (priorityText?: string) => {
    if (!priorityText) return styles.priorityMid
    if (priorityText.includes('高')) return styles.priorityHigh
    if (priorityText.includes('低')) return styles.priorityLow
    return styles.priorityMid
  }

  const score = data?.load_score ?? 82
  const level = score >= 70 ? '高負荷' : score >= 40 ? '注意' : '低負荷'
  const badgeToneClass = score >= 70 ? styles.badgeHigh : score >= 40 ? styles.badgeMid : styles.badgeLow

  return (
    <div className={`page-content ${styles.subpage}`}>
      <div className={styles.pageIntro}>
        <div>
          <div className="eyebrow">PERSONALIZED ACTION PLAN</div>
          <h1>AI改善提案</h1>
          <p>Gemini AIがあなたの利用状況に合わせて提案した改善プランです。</p>
        </div>
        <span className={`${styles.levelBadge} ${badgeToneClass}`}><i />{level} ・ スコア {score}</span>
      </div>

      <div className={styles.actionSummary}>
        <div className={styles.summaryScore}>
          <Gauge size={19} />
          <span>今回の負荷スコア</span>
          <b>{score}<small>/100</small></b>
        </div>
        <p><Sparkles size={16} /> あなたのPC状況に合わせて、優先度の高い改善方法を3つ生成しました。</p>
      </div>

      <div className={styles.actionList}>
        {actionList.map((action: any, index: number) => {
          const numToneClass = index === 1 ? styles.n2 : index === 2 ? styles.n3 : ''
          return (
            <article className={`${styles.actionCard} ${expanded === index ? styles.expanded : ''}`} key={index}>
              <button
                type="button"
                className={styles.actionHead}
                onClick={() => setExpanded(expanded === index ? null : index)}
              >
                <div className={`${styles.actionNumber} ${numToneClass}`}>0{index + 1}</div>
                <div className={styles.actionTitle}>
                  <h2>{action.title}</h2>
                  <div className={styles.actionMeta}>
                    <span className={`${styles.priorityBadge} ${getPriorityClass(action.priority)}`}>
                      {action.priority}
                    </span>
                    <span>{action.effect}</span>
                  </div>
                </div>
                <ChevronDown className={styles.actionChevron} size={18} />
              </button>
              {expanded === index && (
                <div className={styles.actionDetails}>
                  <div className={styles.detailLabel}>具体的な手順</div>
                  <ol>
                    {(action.steps || []).map((step: string, i: number) => (
                      <li key={i}><span>{i + 1}</span>{step}</li>
                    ))}
                  </ol>
                </div>
              )}
            </article>
          )
        })}
      </div>

      <div className={styles.actionFooter}>
        <Link href="/diagnose/result" className={styles.backButton}>
          <ChevronLeft size={16} /> 診断結果へ戻る
        </Link>
        <div className={styles.footerRight}>
          {data && !data.isFromHistory && (
            <button
              type="button"
              className={`${styles.buttonSave} ${saved ? styles.saved : ''}`}
              onClick={handleSave}
              disabled={saved || loading}
            >
              {saved ? <Check size={16} /> : <Bookmark size={16} />}
              {loading ? '保存中...' : saved ? '保存しました' : '診断結果を保存'}
            </button>
          )}
          <Link href="/diagnose" className="button-primary">もう一度診断 <ArrowRight size={16} /></Link>
        </div>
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
