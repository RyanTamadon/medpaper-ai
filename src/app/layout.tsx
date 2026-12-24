import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MedPaperAI — Medical & Pharmacy Research Agent',
  description:
    'AI-assisted research paper search, open-access PDF download, screening library, and PICO summarization for medicine & pharmacy.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen overflow-x-hidden">{children}</body>
    </html>
  );
}
