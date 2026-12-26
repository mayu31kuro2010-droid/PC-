import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash']

// 指定秒数でタイムアウトさせるヘルパー関数
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT')), ms)
    ),
  ])
}

export async function POST(req: Request) {
  try {
    const { cpu, memory, browser, work } = await req.json()

    const prompt = `
あなたはPCパフォーマンス診断の専門家です。以下のユーザー入力データをもとに、PCの負荷スコア（0〜100の整数）、考えられる原因3つ、優先度付きの改善アクション3つを分析し、必ず指定のJSON形式のみで出力してください。

【入力データ】
- CPU使用率: ${cpu}%
- メモリ使用率: ${memory}%
- 使用ブラウザ: ${browser}
- 現在の作業状況: ${work}

【出力JSONフォーマット】
{
  "load_score": 85,
  "causes": [
    { "title": "原因のタイトル", "probability": "可能性 高", "description": "入力値を踏まえた具体的な解説" }
  ],
  "actions": [
    {
      "title": "改善アクションのタイトル",
      "priority": "優先度 高",
      "effect": "期待される改善効果",
      "steps": ["手順1", "手順2", "手順3"]
    }
  ]
}
`

    for (const modelName of MODELS) {
      try {
        // 10秒以内に応答がなければ次へ切り替える
        const response = await withTimeout(
          ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
            },
          }),
          10000
        )

        const text = response.text || '{}'
        const parsed = JSON.parse(text)
        return NextResponse.json(parsed)
      } catch (err: any) {
        console.warn(`Model ${modelName} skipped:`, err?.message)
      }
    }

    // 万が一すべてのAIモデルが混雑・タイムアウトした場合は自動分析結果を返して画面を止めない
    const fallbackScore = Math.min(100, Math.round(cpu * 0.55 + memory * 0.35 + (work.includes('会議') ? 12 : 4)))
    return NextResponse.json({
      load_score: fallbackScore,
      causes: [
        {
          title: `${work}によるCPU処理の集中`,
          probability: cpu >= 70 ? '可能性 高' : '可能性 中',
          description: `CPU使用率が ${cpu}% に達しており、現在の作業（${work}）がプロセッサに高い負荷をかけています。`,
        },
        {
          title: `${browser}のタブ・バックグラウンド処理`,
          probability: memory >= 60 ? '可能性 高' : '可能性 中',
          description: `${browser}で開いている複数タブや拡張機能が、メモリ（${memory}%）およびCPUリソースを消費しています。`,
        },
        {
          title: '常駐アプリ・システムバックグラウンド負荷',
          probability: '可能性 中',
          description: 'OSの自動更新や常駐ソフトウェアが裏側で動作し、全体的なレスポンス低下を引き起こしている可能性があります。',
        },
      ],
      actions: [
        {
          title: '高負荷なアプリや視覚効果をオフにする',
          priority: '優先度 高',
          effect: 'CPU使用率を 10〜20% 抑えられる可能性があります',
          steps: [
            'タスクマネージャー（Ctrl + Shift + Esc）を開き、CPU使用率が高いアプリを確認します。',
            'Web会議や動画再生中の場合は、背景ぼかしや高画質設定をオフにします。',
          ],
        },
        {
          title: '不要なブラウザタブ・拡張機能を整理する',
          priority: '優先度 高',
          effect: 'メモリとブラウザの負荷を軽減できます',
          steps: [
            `${browser}で現在使っていないタブを閉じます。`,
            'ブラウザのメモリセーバー機能を有効にします。',
          ],
        },
        {
          title: 'バックグラウンドの常駐アプリを終了する',
          priority: '優先度 中',
          effect: 'システム全体の動作が軽快になります',
          steps: [
            'タスクマネージャーの「プロセス」タブを開きます。',
            '作業に不要な常駐アプリを選択して「タスクの終了」をクリックします。',
          ],
        },
      ],
    })
  } catch (error: any) {
    console.error('API Error:', error)
    return NextResponse.json(
      { error: '診断処理中にエラーが発生しました。もう一度お試しください。' },
      { status: 500 }
    )
  }
}
