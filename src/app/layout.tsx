import type { Metadata } from 'next';
import { Newsreader, Patrick_Hand, Space_Grotesk } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const patrickHand = Patrick_Hand({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-comic',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Manga Gift — Keepsake Manga Storybook Studio',
  description:
    'Turn your photos and favorite memories into a consistent, illustrated manga storybook with an interactive Manga Director chatbot, editable speech bubbles, and shareable gift reader.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${newsreader.variable} ${patrickHand.variable}`}
    >
      <body className="min-h-screen bg-[var(--paper)] text-[var(--ink)] antialiased selection:bg-[var(--stamp)] selection:text-white">
        {children}
      </body>
    </html>
  );
}
