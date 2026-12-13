import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Providers } from './providers';
import { MistripeAiWidget } from '@/components/ai/mistripe-ai-widget';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
  weight: ['500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: {
    default: 'MistriPe - Find Trusted Local Service Workers',
    template: '%s | MistriPe',
  },
  description:
    'Connect with verified plumbers, electricians, maids, and other service professionals in your neighborhood. Book instantly, pay securely.',
  keywords: [
    'local services',
    'plumber',
    'electrician',
    'maid',
    'home services',
    'service marketplace',
  ],
  authors: [{ name: 'MistriPe' }],
  creator: 'MistriPe',
  metadataBase: new URL('https://mistripe.com'),
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://mistripe.com',
    siteName: 'MistriPe',
    title: 'MistriPe - Find Trusted Local Service Workers',
    description:
      'Connect with verified service professionals in your neighborhood.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'MistriPe',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MistriPe - Find Trusted Local Service Workers',
    description:
      'Connect with verified service professionals in your neighborhood.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon-32x32.svg',
    shortcut: '/favicon-16x16.svg',
    apple: '/apple-touch-icon.png',
    other: [
      {
        rel: 'icon',
        type: 'image/png',
        sizes: '32x32',
        url: '/favicon-32x32.png',
      },
      {
        rel: 'icon',
        type: 'image/png',
        sizes: '48x48',
        url: '/favicon-48x48.png',
      },
      { rel: 'icon', type: 'image/svg+xml', url: '/favicon-16x16.svg' },
      { rel: 'icon', type: 'image/svg+xml', url: '/favicon-32x32.svg' },
      {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        url: '/apple-touch-icon.png',
      },
      {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        url: '/apple-touch-icon.svg',
      },
    ],
  },
  manifest: '/site.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MistriPe',
  },
  category: 'services',
  alternates: {
    canonical: 'https://mistripe.com',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className={`${inter.className} antialiased`}>
        <Providers>
          {/* Skip Link for Accessibility */}
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>

          <div className="min-h-screen flex flex-col">
            <Header />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
          <MistripeAiWidget />
        </Providers>
      </body>
    </html>
  );
}
