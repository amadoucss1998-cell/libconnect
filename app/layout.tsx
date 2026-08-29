import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'LibConnect — The Liberian Super-App',
  description: 'Send money home instantly. Shop authentic Liberian goods. Invest in Liberia. Connect with 1.2 million Liberians worldwide.',
  keywords: ['Liberia', 'Liberian diaspora', 'remittance Africa', 'send money Liberia', 'invest Liberia'],
  openGraph: {
    title: 'LibConnect — The Liberian Super-App',
    description: 'The super-app connecting 1.2 million Liberians worldwide.',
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
