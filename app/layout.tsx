import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'WAN Studio — AI Video Generation',
  description: 'Create cinematic AI videos in seconds with Wan AI, the open-source model that outperforms Sora. Text-to-video and image-to-video generation powered by Alibaba Tongyi Lab.',
  keywords: ['AI video', 'Wan AI', 'text to video', 'AI video generator', 'Wan 2.1'],
  openGraph: {
    title: 'WAN Studio — AI Video Generation',
    description: 'Create cinematic AI videos with Wan AI — the model that beat Sora.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
