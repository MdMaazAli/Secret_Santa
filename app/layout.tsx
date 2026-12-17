import fs from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import { Providers } from './providers';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secret Santa — Cozy Gift Console',
  description:
    'A cozy secret gift exchange desk for friends in different cities, built on AWS Amplify, Cognito, DynamoDB, and Lambda.',
};

function loadAmplifyOutputs(): Record<string, unknown> | null {
  try {
    const filePath = path.join(process.cwd(), 'amplify_outputs.json');
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialOutputs = loadAmplifyOutputs();

  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased min-h-screen overflow-x-hidden">
        <Providers initialOutputs={initialOutputs}>{children}</Providers>
      </body>
    </html>
  );
}
