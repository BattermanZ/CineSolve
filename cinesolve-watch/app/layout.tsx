import type { Metadata } from 'next';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import './globals.css';

export const metadata: Metadata = {
  title: 'CineSolve',
  description: 'Find where to watch your favorite movies and TV shows',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.png', type: 'image/png' }
    ],
    apple: { url: '/apple-icon.png' }
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Add Google Fonts with SRI */}
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Italiana&display=swap"
          rel="stylesheet"
          crossOrigin="anonymous"
          integrity="sha384-6h0rQdqCEWgQ8m4u0w7zHoYn9ydxZlM6+UV/CRQW2NJh8GGCD3KR8UPPzQLcjvXg"
        />
        {/* Add Cloudflare Turnstile with SRI */}
        <script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          async
          defer
          integrity="sha384-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
          crossOrigin="anonymous"
        />
      </head>
      <body 
        className="bg-white font-sans m-0 p-0"
        suppressHydrationWarning={true}
      >
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </body>
    </html>
  );
}
