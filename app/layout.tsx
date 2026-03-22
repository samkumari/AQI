import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Analytics } from '@vercel/analytics/next'
import { FloatingChatbot } from '@/components/floating-chatbot'
import './globals.css'

export const metadata: Metadata = {
  title: 'AQI Monitor',
  description: 'Created with v0',
  generator: 'v0.app',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`font-sans ${GeistSans.variable} ${GeistMono.variable}`}>
        {children}
        <Analytics />
        <FloatingChatbot
          location="Hyderabad"
          aqi={82}
          pollutants={{
            pm25: 35.66,
            pm10: 47.81,
            no2: 28.5,
            so2: 12.0,
            co: 0.4,
            o3: 65.4
          }}
        />
      </body>
    </html>
  )
}
