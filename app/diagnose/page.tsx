'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowRight,
  CircleHelp,
  ImagePlus,
  Laptop,
  LoaderCircle,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { uploadDiagnosisScreenshot } from '@/lib/diagnosisService'
import styles from './page.module.css'

const ALLOWED_BROWSERS = ['Google Chrome', 'Microsoft Edge', 'その他']
const ALLOWED_WORKS = [
  'Web会議（Google Meetなど）',
  'プログラミング・開発作業',
  '複数アプリケーションの同時使用',
  'ブラウザでの通常作業',
  'その他',
]

// 画像をAI解析用に軽量リサイズ（最大幅1280px・JPEG圧縮）してBase64化するヘルパー
function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const MAX_WIDTH = 1280
      let width = img.width
      let height = img.height

      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width)
        width = MAX_WIDTH
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvasの初期化に失敗しました'))
        return
      }

      ctx.drawImage(img, 0, 0, width, height)
      // JPEG 85% で圧縮することでデータ量を大幅に削減しつつ文字の鮮明さを維持
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
      const base64Data = dataUrl.split(',')[1]
      resolve({ data: base64Data, mimeType: 'image/jpeg' })
    }

    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl)
      reject(err)
    }

    img.src = objectUrl
  })
}

export default function DiagnosePage() {
  const router = useRouter()
  const [cpu, setCpu] = useState(0)
  const [memory, setMemory] = useState(0)
  const [browser, setBrowser] = useState('')
  const [customBrowser, setCustomBrowser] = useState('')
  const [work, setWork] = useState('')
  const [customWork, setCustomWork] = useState('')
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const finalBrowser = browser === 'その他' ? customBrowser.trim() : browser
  const finalWork = work === 'その他' ? customWork.trim() : work

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('画像ファイル（PNG、JPG、WebPなど）を選択してください。')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('画像サイズは5MB以内にしてください。')
      return
    }

    setErrorMsg('')
    setScreenshotFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  function handleRemoveFile() {
    setScreenshotFile(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
  }

  function validateDiagnosisForm(): string | null {
    if (cpu === null || cpu === undefined || !Number.isInteger(cpu) || cpu < 0 || cpu > 100) {
      return 'CPU使用率は0〜100の整数で入力してください。'
    }
    if (memory === null || memory === undefined || !Number.isInteger(memory) || memory < 0 || memory > 100) {
      return 'メモリ使用率は0〜100の整数で入力してください。'
    }
    if (!browser || !ALLOWED_BROWSERS.includes(browser)) {
      return '使用中のブラウザを選択してください。'
    }
    if (browser === 'その他') {
      if (!customBrowser.trim()) {
        return '「その他」を選んだ場合は、使用中のブラウザ名を入力してください。'
      }
      if (customBrowser.trim().length > 50) {
        return 'ブラウザ名は50文字以内で入力してください。'
      }
    }
    if (!work || !ALLOWED_WORKS.includes(work)) {
      return '現在の作業状況を選択してください。'
    }
    if (work === 'その他') {
      if (!customWork.trim()) {
        return '「その他」を選んだ場合は、現在の作業状況を入力してください。'
      }
      if (customWork.trim().length > 255) {
        return '作業状況は255文字以内で入力してください。'
      }
    }
    return null
  }

  async function handleAnalyze(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErrorMsg('')

    const validationError = validateDiagnosisForm()
    if (validationError) {
      setErrorMsg(validationError)
      return
    }

    try {
      setLoading(true)

      let uploadedScreenshotUrl: string | null = null
      let imagePayload: { data: string; mimeType: string } | null = null

      if (screenshotFile) {
        // Storageへのアップロードと、AI送信用のBase64変換を並行実行
        const [url, base64] = await Promise.all([
          uploadDiagnosisScreenshot(screenshotFile),
          fileToBase64(screenshotFile),
        ])
        uploadedScreenshotUrl = url
        imagePayload = base64
      }

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpu,
          memory,
          browser: finalBrowser,
          work: finalWork,
          image: imagePayload,
        }),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'AI分析に失敗しました。')
      }

      const aiResult = await res.json()
      const fallbackScore = Math.min(100, Math.round(cpu * 0.55 + memory * 0.35 + (finalWork.includes('会議') ? 12 : 4)))

      // AIが画像から数値を読み取った場合はそちらを優先反映
      const resolvedCpu = typeof aiResult.detected_cpu === 'number' ? aiResult.detected_cpu : cpu
      const resolvedMemory = typeof aiResult.detected_memory === 'number' ? aiResult.detected_memory : memory

      const currentData = {
        cpu_usage: resolvedCpu,
        memory_usage: resolvedMemory,
        browser: finalBrowser,
        work_status: finalWork,
        load_score: typeof aiResult.load_score === 'number' ? aiResult.load_score : fallbackScore,
        causes: aiResult.causes || [],
        actions: aiResult.actions || [],
        screenshot_url: uploadedScreenshotUrl,
        created_at: new Date().toISOString(),
        isFromHistory: false,
      }

      sessionStorage.setItem('current_diagnosis', JSON.stringify(currentData))
      router.push('/diagnose/result')
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err.message || '通信エラーが発生しました。もう一度お試しください。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`page-content ${styles.subpage}`}>
      <div className={styles.pageIntro}>
        <div>
          <div className="eyebrow">DIAGNOSTIC / 01</div>
          <h1>PC負荷診断</h1>
          <p>現在のPCの状態を入力してください。数値はタスクマネージャーで確認できます。</p>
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

      <div className={styles.diagnoseLayout}>
        <form className={styles.formPanel} onSubmit={handleAnalyze}>
          <div className={styles.panelTitle}>
            <div className={styles.panelIcon}>
              <Settings2 size={18} />
            </div>
            <div>
              <h2>現在のPCの状態</h2>
              <p>すべての項目を入力してください</p>
            </div>
          </div>

          <div className={styles.rangeField}>
            <div className={styles.fieldLabel}>
              <label htmlFor="cpu">CPU使用率</label>
              <span className={styles.fieldHint}>0〜100%</span>
            </div>
            <div className={styles.rangeValue}>
              <strong>{cpu}</strong>
              <span>%</span>
              <span
                className={`${styles.rangeState} ${
                  cpu >= 80
                    ? styles.stateHigh
                    : cpu >= 50
                      ? styles.stateMid
                      : styles.stateLow
                }`}
              >
                {cpu >= 80 ? '高め' : cpu >= 50 ? 'やや高め' : '正常範囲'}
              </span>
            </div>
            <input
              id="cpu"
              type="range"
              min="0"
              max="100"
              required
              value={cpu}
              onChange={(e) => setCpu(Number(e.target.value))}
              className={styles.rangeInput}
              style={{ '--range-progress': `${cpu}%` } as React.CSSProperties}
            />
            <div className={styles.rangeLabels}>
              <span>低い</span>
              <span>高い</span>
            </div>
          </div>

          <div className={styles.rangeField}>
            <div className={styles.fieldLabel}>
              <label htmlFor="memory">メモリ使用率</label>
              <span className={styles.fieldHint}>0〜100%</span>
            </div>
            <div className={styles.rangeValue}>
              <strong>{memory}</strong>
              <span>%</span>
              <span
                className={`${styles.rangeState} ${
                  memory >= 80
                    ? styles.stateHigh
                    : memory >= 60
                      ? styles.stateMid
                      : styles.stateLow
                }`}
              >
                {memory >= 80 ? '高め' : memory >= 60 ? 'やや高め' : '正常範囲'}
              </span>
            </div>
            <input
              id="memory"
              type="range"
              min="0"
              max="100"
              required
              value={memory}
              onChange={(e) => setMemory(Number(e.target.value))}
              className={`${styles.rangeInput} ${styles.memoryRange}`}
              style={{ '--range-progress': `${memory}%` } as React.CSSProperties}
            />
            <div className={styles.rangeLabels}>
              <span>低い</span>
              <span>高い</span>
            </div>
          </div>

          <div className={styles.fieldRow}>
            <label>ブラウザ</label>
            <div className={styles.fieldColumn}>
              <div className={styles.browserGrid}>
                {ALLOWED_BROWSERS.map((b) => {
                  const isSelected = browser === b
                  const logoSrc =
                    b === 'Google Chrome'
                      ? '/images/chrome-logo.svg'
                      : b === 'Microsoft Edge'
                        ? '/images/edge-logo.svg'
                        : null

                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        setBrowser(b)
                         if (b !== 'その他') setCustomBrowser('')
                      }}
                      className={`${styles.browserBtn} ${isSelected ? styles.browserBtnSelected : ''}`}
                    >
                      {logoSrc && <img src={logoSrc} alt={b} width={18} height={18} />}
                      <span>{b}</span>
                    </button>
                  )
                })}
              </div>

              {browser === 'その他' && (
                <input
                  type="text"
                  placeholder="使用中のブラウザ名を入力（例：Safari、Brave、使用していない等）"
                  value={customBrowser}
                  onChange={(e) => setCustomBrowser(e.target.value)}
                  maxLength={50}
                  required
                  className={styles.textInput}
                />
              )}
            </div>
          </div>

          <div className={styles.fieldRow}>
            <label htmlFor="work">現在の作業状況</label>
            <div className={styles.fieldColumn}>
              <select
                id="work"
                required
                value={work}
                onChange={(e) => {
                  setWork(e.target.value)
                  if (e.target.value !== 'その他') setCustomWork('')
                }}
                className={styles.selectInput}
              >
                <option value="" disabled>選択してください</option>
                {ALLOWED_WORKS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>

              {work === 'その他' && (
                <input
                  type="text"
                  placeholder="具体的な作業内容を入力（例：動画編集、オンラインゲーム、資料作成など）"
                  value={customWork}
                  onChange={(e) => setCustomWork(e.target.value)}
                  maxLength={255}
                  required
                  className={styles.textInput}
                />
              )}
            </div>
          </div>

          <div className={`${styles.fieldRow} ${styles.fieldRowStart}`}>
            <label htmlFor="screenshot">
              負荷画面のスクショ<br />
              <span className={styles.optionalSub}>（任意・5MBまで）</span>
            </label>
            <div className={styles.uploadArea}>
              {!previewUrl ? (
                <label htmlFor="screenshot" className={styles.uploadDropzone}>
                  <ImagePlus size={20} color="#2563EB" />
                  <span>クリックして画像を選択（PNG / JPG / WebP）</span>
                  <input
                    id="screenshot"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className={styles.hiddenInput}
                  />
                </label>
              ) : (
                <div className={styles.previewBox}>
                  <img
                    src={previewUrl}
                    alt="選択したスクリーンショットのプレビュー"
                    className={styles.previewImage}
                  />
                  <div className={styles.previewMeta}>
                    <span className={styles.previewFileName}>{screenshotFile?.name}</span>
                    <button type="button" onClick={handleRemoveFile} className={styles.removeFileBtn}>
                      <Trash2 size={14} /> 削除
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={styles.privacyNote}>
            <ShieldCheck size={16} />
            <span>入力した情報はAI診断のためだけに使用されます。</span>
          </div>

          <button type="submit" className={`button-primary ${styles.submitButton}`} disabled={loading}>
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> AIが負荷原因を分析中...
              </>
            ) : (
              <>
                AIで診断する <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <aside className={styles.diagnoseAside}>
          <div className={`${styles.asideCard} ${styles.asideCallout}`}>
            <span className={styles.asideSymbol}>
              <Laptop size={20} />
            </span>
            <h3>数値の確認方法</h3>
            <p>Windowsのタスクマネージャーを開き、「パフォーマンス」タブでCPUとメモリの使用率を確認できます。</p>
            <div className={styles.shortcut}>
              <kbd>Ctrl</kbd>
              <span>+</span>
              <kbd>Shift</kbd>
              <span>+</span>
              <kbd>Esc</kbd>
            </div>
            <small>ショートカットキーで開く</small>
          </div>

          <div className={`${styles.asideCard} ${styles.asideTip}`}>
            <div className={styles.tipLabel}>
              <Sparkles size={14} /> POINT
            </div>
            <p>動作が重いと感じたタイミングの数値を入力すると、Gemini AIが現在の作業状況に合った最適な改善策を提案します。</p>
          </div>

          <div className={`${styles.asideCard} ${styles.estimateCard}`}>
            <div className={styles.estimateTitle}>
              <Activity size={15} /> 現在の入力値
            </div>
            <div className={styles.estimateRow}>
              <span>CPU</span>
              <b>{cpu}%</b>
            </div>
            <div className={styles.estimateRow}>
              <span>メモリ</span>
              <b>{memory}%</b>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
