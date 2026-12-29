import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

// 混雑時（503）にも対応できるよう複数モデル候補を指定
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

// 待機用ヘルパー関数
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function POST(req: Request) {
  try {
    const { cpu, memory, browser, work, image } = await req.json()

    const hasImage = Boolean(image?.data && image?.mimeType)
    const isBrowserUnused = !browser || browser.includes('使用していない') || browser === 'なし'

    // 毎回切り口が偏らないよう、重視する技術観点をランダムにピックアップ
    const focusAngles = [
      '「プロセスごとのスレッド占有」「OSのバックグラウンドサービス（Windows Search / Defender等）」「電源プランとCPUクロック制御」の観点',
      '「メモリリークとキャッシュ肥大化」「仮想メモリ（ページングファイル）へのスワップ」「GPUハードウェアアクセラレーションの競合」の観点',
      '「リアルタイム描画・エンコード負荷」「サーマルスロットリング（熱による性能制限）」「スタートアップと常駐サービスの干渉」の観点',
      '「アプリ固有のレンダリング処理」「ディスクI/O待ち（ストレージアクセス集中）」「ネットワーク同期・クラウドバックアップの割り込み」の観点',
    ]
    const randomAngle = focusAngles[Math.floor(Math.random() * focusAngles.length)]

    const prompt = `
あなたは経験豊富なPCパフォーマンス診断エンジニアです。以下のユーザー入力データ${hasImage ? 'と添付されたスクリーンショット画像（タスクマネージャーなど）' : ''}をもとに、PCの負荷状態を多角的に分析し、必ず指定のJSON形式のみで出力してください。

【ユーザー入力データ】
- 申告CPU使用率: ${cpu}%
- 申告メモリ使用率: ${memory}%
- ブラウザ使用状況: ${isBrowserUnused ? 'ブラウザは使用していない' : browser}
- 現在の作業状況: ${work}
- スクリーンショット添付: ${hasImage ? 'あり（画像内の数値やプロセス一覧を最優先で読み取って分析すること）' : 'なし'}
- 今回の重点分析視点: ${randomAngle}

【重要な分析ルール（厳守）】
1. **毎回同じテンプレ回答（「不要なタブを閉じる」「常駐アプリを終了する」だけの一般論）を禁止します。**
   - 申告された数値のバランス（例：CPUだけが高いのか、メモリだけが高いのか、両方高いのか、どちらも低いのか）と「${work}」という作業の性質に踏み込んだ、具体的で専門性の高い原因を3つ挙げてください。
   - ブラウザが「使用していない」場合は、ブラウザに関する原因や対策は一切出さないでください。
   - ブラウザを使用している場合でも、3つのうちブラウザに触れるのは最大1つまでとし、残り2つはOS設定・ハードウェア特性・作業アプリ固有の設定など別の切り口にしてください。
2. **スクリーンショット画像が添付されている場合**：
   - 画像内の全体のCPU使用率・メモリ使用率が読み取れる場合は、申告値が0%であっても画像から読み取った数値を \`detected_cpu\` / \`detected_memory\` に反映し、その数値をもとに負荷スコアと原因を算出してください。
   - 画像内の具体的なプロセス名・アプリ名・数値（例：「Microsoft Edge (17) がCPU 34%・メモリ 1100MB消費」や「Antimalware Service Executable」など）を必ず引用して解説してください。
3. **具体的な操作手順の提示**：
   - 改善アクションの \`steps\` には、Windowsの具体的な設定画面のパス（例：「設定 > システム > ディスプレイ > グラフィック」や「電源とバッテリー > 電源モード」など）やショートカットキーを含め、ユーザーがそのまま実行できる手順を書いてください。
4. **負荷が低い状態（スコア35以下など）の場合**：
   - 無理に深刻な異常扱いせず、「現状は快適だが、${work}を長時間続ける際にボトルネックになりやすいポイント」と「予防的な最適化チューニング」を3つ提案してください。

【出力JSONフォーマット】
{
  "detected_cpu": ${cpu},
  "detected_memory": ${memory},
  "load_score": 85,
  "causes": [
    {
      "title": "具体的で切り口の異なる原因のタイトル",
      "probability": "可能性 高",
      "description": "数値や作業内容の特性を踏まえた具体的な技術的解説（100〜150文字程度）"
    }
  ],
  "actions": [
    {
      "title": "原因に直結する具体的な改善アクション",
      "priority": "優先度 高",
      "effect": "期待される具体的な改善効果",
      "steps": ["具体的な操作手順1", "具体的な操作手順2", "具体的な操作手順3"]
    }
  ]
}
`

    // 画像がある場合はマルチモーダル配列（テキスト＋inlineData）を構築
    const contents: any = hasImage
      ? [
          { text: prompt },
          {
            inlineData: {
              mimeType: image.mimeType,
              data: image.data,
            },
          },
        ]
      : prompt

                for (const modelName of MODELS) {
      // 503（一時的なサーバー混雑）が出た場合は1.5秒〜3秒待って最大3回まで粘り強くリトライ
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents,
              config: {
                responseMimeType: 'application/json',
                temperature: 0.7,
              },
            }),
            20000 // 1回あたりのタイムアウトは20秒
          )

          const text = response.text || '{}'
          const parsed = JSON.parse(text)
          return NextResponse.json(parsed)
        } catch (err: any) {
          const msg = err?.message || ''
          console.warn(`Model ${modelName} (attempt ${attempt}) skipped:`, msg)

          if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
            await sleep(1500 * attempt) // 1回目は1.5秒、2回目は3秒待機して再試行
            continue
          }
          break
        }
      }
    }

    // 万が一すべてのAIモデルが混雑・エラーだった場合も、数値パターンごとに異なる診断を生成
    const fallbackScore = Math.min(
      100,
      Math.round(cpu * 0.55 + memory * 0.35 + (work.includes('会議') || work.includes('ゲーム') ? 12 : 4))
    )

    let causes = []
    let actions = []

    if (cpu >= 70 && memory < 60) {
      // パターンA：CPU偏重型（メモリは余裕があるのにCPUだけ高い）
      causes = [
        {
          title: `${work}の単一〜複数スレッド演算の集中`,
          probability: '可能性 高',
          description: `メモリ使用率は ${memory}% と余裕がある一方、CPUだけが ${cpu}% まで上昇しています。データの展開容量ではなく、リアルタイムの計算処理や描画演算がボトルネックです。`,
        },
        {
          title: 'Windows Defender・検索インデックスの裏側スキャン',
          probability: '可能性 中',
          description: `作業中のファイル変更に反応して、ウイルス対策（Antimalware Service）やインデックス作成がバックグラウンドでCPUを奪い合っている可能性があります。`,
        },
        {
          title: '電源プランによるCPUクロック制限・熱ダレ',
          probability: '可能性 中',
          description: `高負荷（CPU ${cpu}%）が続くことでパーツ温度が上がり、保護機能（サーマルスロットリング）や省電力設定によって本来の処理速度が抑えられている状態です。`,
        },
      ]
      actions = [
        {
          title: `${work}の描画・処理品質を1段階引き下げる`,
          priority: '優先度 高',
          effect: 'CPUの演算負荷を 15〜25% 抑え、動作のカクつきを解消します',
          steps: [
            `${work}内の設定画面を開き、解像度・フレームレート・アニメーションやエフェクト品質を「中」または「低」に変更します。`,
            !isBrowserUnused ? `${browser}を使用中の場合は、ハードウェアアクセラレーションをオンにしてGPUへ処理を分散させます。` : 'バックグラウンドで動いている不要な計測・録画ツールを終了します。',
          ],
        },
        {
          title: 'Windowsの電源モードを「最適なパフォーマンス」へ変更',
          priority: '優先度 高',
          effect: 'CPUのクロック制限を解除し、処理待ち時間を短縮します',
          steps: [
            '「Windowsキー + I」で設定を開き、「システム」>「電源とバッテリー」を選択します。',
            '「電源モード」のプルダウンを「最適なパフォーマンス」に切り替えます。',
          ],
        },
        {
          title: 'PCの放熱環境を見直し熱による速度低下を防ぐ',
          priority: '優先度 中',
          effect: '高負荷時のクロック低下（サーマルスロットリング）を防止します',
          steps: [
            'PCの吸気口・排気口にホコリが溜まっていないか確認し、壁から10cm以上離します。',
            'ノートPCの場合はスタンド等で底面に隙間を作り、空気の流れを確保します。',
          ],
        },
      ]
    } else if (memory >= 70 && cpu < 65) {
      // パターンB：メモリ偏重型（CPUは低いのにメモリがパンパン）
      causes = [
        {
          title: `${work}による物理メモリの逼迫と仮想メモリへの退避`,
          probability: '可能性 高',
          description: `CPU使用率は ${cpu}% と落ち着いていますが、メモリが ${memory}% に達しています。物理メモリが足りずSSD/HDDへの退避（スワップ）が発生し、切り替え動作が重くなっています。`,
        },
        {
          title: '長時間起動によるキャッシュ・メモリリークの蓄積',
          probability: '可能性 高',
          description: `アプリやOSを長時間再起動せずに使い続けると、解放されずに残った作業領域（キャッシュ）がメモリを占有し続けます。`,
        },
        {
          title: !isBrowserUnused ? `${browser}のマルチプロセスによるメモリ占有` : '常駐ユーティリティ・クラウド同期のメモリ確保',
          probability: '可能性 中',
          description: !isBrowserUnused
            ? `${browser}はタブや拡張機能ごとに独立したメモリ領域を確保するため、数が増えると ${memory}% 近くまで一気に消費します。`
            : '通知領域に常駐している同期ソフトやランチャーが、使っていない間もメモリを確保し続けています。',
        },
      ]
      actions = [
        {
          title: 'メモリ消費量の大きいプロセスを特定して再起動する',
          priority: '優先度 高',
          effect: '肥大化したキャッシュを解放し、メモリ使用率を 20〜30% 削減します',
          steps: [
            '「Ctrl + Shift + Esc」でタスクマネージャーを開き、「メモリ」の列をクリックして使用量順に並べ替えます。',
            !isBrowserUnused ? `${browser}や作業アプリを一度完全に終了（×ボタンではなくタスク終了）してから開き直します。` : 'メモリ使用量が上位の不要なアプリを選択し、「タスクの終了」をクリックします。',
          ],
        },
        {
          title: 'Windowsの「再起動」でカーネルメモリをリセットする',
          priority: '優先度 高',
          effect: 'シャットダウンでは消えないシステム領域のメモリ蓄積を完全にクリアします',
          steps: [
            '作業中のファイルをすべて保存します。',
            'スタートメニューの電源ボタンから「シャットダウン」ではなく必ず「再起動」を選択します。',
          ],
        },
        {
          title: 'スタートアップと視覚効果の軽量化',
          priority: '優先度 中',
          effect: '起動直後からのベースメモリ消費量を抑えます',
          steps: [
            'タスクマネージャーの「スタートアップ」タブを開き、影響度が「高」の不要なアプリを右クリックして「無効」にします。',
            'Windows検索で「システムの詳細設定の表示」を開き、パフォーマンス設定を「パフォーマンスを優先する」に調整します。',
          ],
        },
      ]
    } else if (cpu >= 65 && memory >= 65) {
      // パターンC：両方高負荷型（ボトルネック複合）
      causes = [
        {
          title: `${work}によるCPU・メモリの同時リソース枯渇`,
          probability: '可能性 高',
          description: `CPU（${cpu}%）・メモリ（${memory}%）ともに高い水準に達しており、演算処理とデータ保持の両面でPCの処理限界に近づいています。`,
        },
        {
          title: '複数アプリの並列実行によるリソース競合',
          probability: '可能性 高',
          description: `${work}の裏で他の重いアプリや${!isBrowserUnused ? browser : '同期サービス'}が同時に動いており、CPU時間の奪い合いが発生しています。`,
        },
        {
          title: 'GPU支援機能の競合またはドライバ負荷',
          probability: '可能性 中',
          description: '画面描画や映像処理をCPU側で肩代わりしている場合、CPUとメモリの両方が同時に跳ね上がることがあります。',
        },
      ]
      actions = [
        {
          title: '作業に直接関係ないプロセスを優先的に終了する',
          priority: '優先度 高',
          effect: 'CPUとメモリの両方に即座に空きを作り、フリーズを防ぎます',
          steps: [
            '「Ctrl + Shift + Esc」でタスクマネージャーを開きます。',
            `${work}に不要なアプリや${!isBrowserUnused ? `${browser}の別ウィンドウ` : 'バックグラウンドアプリ'}を終了します。`,
          ],
        },
        {
          title: 'Windowsの「ゲームモード」または集中モードで裏処理を止める',
          priority: '優先度 高',
          effect: '作業中のアプリへシステムリソースを優先配分します',
          steps: [
            '「Windowsキー + I」で設定を開き、「ゲーム」>「ゲームモード」をオンにします。',
            'OneDriveなどのクラウド同期アイコンから「同期の一時停止（2時間）」を選択します。',
          ],
        },
        {
          title: 'グラフィック設定で高パフォーマンスGPUを割り当てる',
          priority: '優先度 中',
          effect: 'CPUにかかっていた描画負荷をGPUへ逃がします',
          steps: [
            'Windowsの「設定」>「システム」>「ディスプレイ」>「グラフィック」を開きます。',
            `${work}で使用しているアプリを選択し、オプションから「高パフォーマンス」を指定します。`,
          ],
        },
      ]
    } else {
      // パターンD：低〜中負荷型（数値は落ち着いている状態）
      causes = [
        {
          title: '現在の数値上は安定（突発的なスパイク予備軍のチェック）',
          probability: '可能性 低',
          description: `CPU ${cpu}%・メモリ ${memory}% と全体のリソースには十分な余裕があります。重さを感じる場合は瞬間的な処理の引っかかりや通信待ちが考えられます。`,
        },
        {
          title: 'ストレージ（SSD）の空き容量不足や一時ファイルの蓄積',
          probability: '可能性 中',
          description: 'CPUやメモリの使用率が低くても、Cドライブの空き容量が15%を下回っているとデータの読み書き速度が低下します。',
        },
        {
          title: `${work}におけるネットワーク遅延・キャッシュの影響`,
          probability: '可能性 中',
          description: `ローカルのPC負荷（CPU ${cpu}%）よりも、通信速度の揺らぎやアプリ内の古いキャッシュデータが体感速度に影響している可能性があります。`,
        },
      ]
      actions = [
        {
          title: 'ストレージセンサーで不要な一時ファイルをクリーンアップ',
          priority: '優先度 中',
          effect: 'ディスクの読み書き速度を維持し、突発的な引っかかりを予防します',
          steps: [
            '「Windowsキー + I」で設定を開き、「システム」>「ストレージ」を選択します。',
            '「一時ファイル」をクリックし、ダウンロード済みプログラムファイルやキャッシュを削除します。',
          ],
        },
        {
          title: 'グラフィックドライバとWindows Updateの最新化',
          priority: '優先度 低',
          effect: `${work}の描画安定性と省電力効率を向上させます`,
          steps: [
            'Windowsの「設定」>「Windows Update」を開き、更新プログラムを確認します。',
            '「詳細オプション」>「オプションの更新プログラム」にドライバ更新があれば適用します。',
          ],
        },
        {
          title: '快適な状態を維持するための定期再起動ルール',
          priority: '優先度 低',
          effect: '長時間の稼働による見えないメモリ断片化を防ぎます',
          steps: [
            'スリープだけでなく、2〜3日に1回はWindowsの「再起動」を実行します。',
            !isBrowserUnused ? `${browser}の拡張機能で使っていないものがあればオフにしておきます。` : 'タスクバーの常駐アイコンを整理し、不要な自動起動を減らします。',
          ],
        },
      ]
    }

    return NextResponse.json({
      detected_cpu: cpu,
      detected_memory: memory,
      load_score: fallbackScore,
      causes,
      actions,
    })
  } catch (error: any) {
    console.error('API Error:', error)
    return NextResponse.json(
      { error: '診断処理中にエラーが発生しました。もう一度お試しください。' },
      { status: 500 }
    )
  }
}
