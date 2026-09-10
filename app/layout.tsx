import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SecureMailScope — AI-Assisted Email Security Assessment',
  description:
    'Assess your email security posture with SPF, DKIM, DMARC, TLS, MTA-STS, TLS-RPT, and DNSSEC analysis. AI-powered remediation guidance.',
  keywords: 'email security, SPF, DKIM, DMARC, TLS, MTA-STS, cybersecurity, security assessment',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
