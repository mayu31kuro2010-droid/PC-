import './globals.css'
import { AppLayout } from '@/components/AppLayout'
import { AuthProvider } from '@/context/AuthContext'

export const metadata = {
  title: 'PC負荷診断アプリ',
  description: 'PCが重い原因を見つけて、快適な環境へ。',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <AuthProvider>
          <AppLayout>{children}</AppLayout>
        </AuthProvider>
      </body>
    </html>
  )
}
