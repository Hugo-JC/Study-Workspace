import type { Metadata, Viewport } from 'next';
import { DM_Sans, JetBrains_Mono, Lora, Plus_Jakarta_Sans } from 'next/font/google';
import { WorkspaceProvider } from '@/components/providers/WorkspaceProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FBFBFA' },
    { media: '(prefers-color-scheme: dark)', color: '#191919' },
  ],
};

export const metadata: Metadata = {
  title: 'Study Workspace',
  description:
    'Ambiente pessoal de aprendizagem e gestão de conhecimento com cadernos estruturados, biblioteca de fontes, estudo ativo FSRS e assistente de IA contextual.',
  openGraph: {
    title: 'Study Workspace',
    description:
      'Ambiente pessoal de aprendizagem e gestão de conhecimento com cadernos estruturados, biblioteca de fontes, estudo ativo FSRS e assistente de IA contextual.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Study Workspace',
    description:
      'Ambiente pessoal de aprendizagem e gestão de conhecimento com cadernos estruturados, biblioteca de fontes, estudo ativo FSRS e assistente de IA contextual.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt"
      className={cn(
        'dark bg-background font-sans',
        dmSans.variable,
        plusJakarta.variable,
        lora.variable,
        jetbrainsMono.variable
      )}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-background text-foreground antialiased selection:bg-accent-teal/20 selection:text-foreground"
        suppressHydrationWarning
      >
        <TooltipProvider delay={200}>
          <WorkspaceProvider>{children}</WorkspaceProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
