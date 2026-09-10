// =============================================================================
// Demo Mode Data — Deterministic sample data for hackathon presentation
// All demo data is clearly labeled. NEVER misrepresent this as real scan results.
// =============================================================================

import { AssessmentResult, AssessmentChecks } from '@/types';

export const DEMO_CHECKS: AssessmentChecks = {
  spf: {
    status: 'PASS',
    score: 13,
    maxScore: 15,
    details: 'SPF record found with SoftFail (~all) policy. Consider upgrading to -all for strict rejection.',
    technicalDetails: 'Record: "v=spf1 include:_spf.google.com include:sendgrid.net ~all"\nAll mechanism: ~all\nDNS lookups estimated: 2',
    recommendation: 'Change ~all to -all to hard-reject unauthorized senders.',
    rawRecord: 'v=spf1 include:_spf.google.com include:sendgrid.net ~all',
  },
  dkim: {
    status: 'PASS',
    score: 18,
    maxScore: 20,
    details: 'DKIM record found for selector "google". Key configuration appears strong.',
    technicalDetails: 'Selector: google\nKey type: RSA\nEstimated key size: ~2048 bits\nRecord: "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA..."',
    recommendation: 'DKIM is properly configured. Rotate keys annually as a best practice.',
    rawRecord: 'v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...',
    selector: 'google',
    keyType: 'rsa',
    keyLength: 2048,
  },
  dmarc: {
    status: 'WARNING',
    score: 12,
    maxScore: 25,
    details: 'DMARC record found but policy is "quarantine" — consider upgrading to "reject" for full enforcement.',
    technicalDetails: 'Record: "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@demo.example.com; adkim=r; aspf=r"\nPolicy: quarantine\nPct: 100%\nRUA: mailto:dmarc@demo.example.com\nRUF: none\nADKIM: r (relaxed)\nASPF: r (relaxed)',
    recommendation: 'Upgrade DMARC policy from "quarantine" to "reject" to prevent spoofed emails from being delivered.',
    rawRecord: 'v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@demo.example.com; adkim=r; aspf=r',
  },
  tls: {
    status: 'PASS',
    score: 15,
    maxScore: 15,
    details: 'HTTPS endpoint is reachable. TLS connection established successfully.',
    technicalDetails: 'HTTPS response: HTTP 200\nNote: Full TLS cipher/version inspection requires a dedicated TLS probe.',
    recommendation: 'Ensure TLS 1.2+ is the minimum version. Disable TLS 1.0 and 1.1.',
  },
  mtaSts: {
    status: 'MISSING',
    score: 0,
    maxScore: 10,
    details: 'MTA-STS is not configured. Without MTA-STS, SMTP connections are vulnerable to downgrade attacks.',
    technicalDetails: 'DNS: No _mta-sts TXT record found\nPolicy URL: Not reachable',
    recommendation: 'Implement MTA-STS to enforce TLS on inbound SMTP connections. Publish _mta-sts TXT record and host mta-sts.txt policy.',
  },
  tlsRpt: {
    status: 'MISSING',
    score: 0,
    maxScore: 5,
    details: 'No TLS-RPT record found. TLS delivery failure reports are not being collected.',
    technicalDetails: 'No TXT record starting with "v=TLSRPTv1" found for _smtp._tls.demo.example.com',
    recommendation: 'Publish TLS-RPT record: "v=TLSRPTv1; rua=mailto:tls-reports@demo.example.com"',
  },
  dnssec: {
    status: 'PASS',
    score: 5,
    maxScore: 5,
    details: 'DNSSEC is enabled and validated. DNS responses are cryptographically authenticated.',
    technicalDetails: 'Cloudflare DoH returned AD=true (Authenticated Data flag), confirming DNSSEC validation.',
    recommendation: 'DNSSEC is active. Ensure DNSSEC keys are synchronized with your DNS registrar.',
  },
};

export const DEMO_ASSESSMENT: AssessmentResult = {
  domain: 'demo.securemailscope.local',
  score: 82,
  riskLevel: 'GOOD',
  checks: DEMO_CHECKS,
  findings: [
    {
      severity: 'HIGH',
      category: 'DMARC',
      title: 'DMARC in Quarantine Mode — Not Fully Enforced',
      description: 'DMARC policy is set to "quarantine" rather than "reject". Spoofed emails may still be delivered to spam folders.',
      technicalDetails: 'p=quarantine means non-compliant messages are sent to spam, not outright rejected.',
      risk: 'Business email compromise (BEC) attempts using this domain may reach recipient spam folders.',
      recommendation: 'Change p=quarantine to p=reject after confirming all legitimate mail passes DMARC.',
      status: 'OPEN',
    },
    {
      severity: 'MEDIUM',
      category: 'SPF',
      title: 'SPF Uses SoftFail (~all) Policy',
      description: 'SPF is configured with ~all (SoftFail) instead of -all (HardFail). Unauthorized senders are marked but not rejected.',
      technicalDetails: '~all results in a "SoftFail" — receiving servers may still accept and deliver the email.',
      risk: 'Unauthorized senders may still get emails delivered, especially to less strict mail servers.',
      recommendation: 'Change ~all to -all in SPF record after verifying all legitimate sending IPs are included.',
      status: 'OPEN',
    },
    {
      severity: 'MEDIUM',
      category: 'MTA-STS',
      title: 'MTA-STS Not Configured',
      description: 'MTA-STS is not deployed. Inbound SMTP connections may be subject to TLS downgrade attacks.',
      technicalDetails: 'No _mta-sts DNS record and no mta-sts.txt policy file detected.',
      risk: 'Man-in-the-middle attackers could downgrade SMTP connections to plaintext, exposing email content.',
      recommendation: 'Deploy MTA-STS with mode: enforce to prevent SMTP TLS downgrades.',
      status: 'OPEN',
    },
    {
      severity: 'LOW',
      category: 'TLS-RPT',
      title: 'TLS Reporting Not Enabled',
      description: 'No TLS-RPT record found. TLS delivery failures are not being reported.',
      technicalDetails: 'No v=TLSRPTv1 record at _smtp._tls.demo.securemailscope.local',
      risk: 'Without TLS failure reports, TLS delivery issues may go undetected.',
      recommendation: 'Publish TLS-RPT record to receive SMTP TLS failure notifications.',
      status: 'OPEN',
    },
  ],
  completedAt: new Date().toISOString(),
  demoMode: true,
};

export const DEMO_ASSESSMENTS = [
  {
    id: 'demo-1',
    domain: 'demo.securemailscope.local',
    overall_score: 82,
    risk_level: 'GOOD',
    status: 'COMPLETED',
    demo_mode: true,
    created_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 min ago
  },
  {
    id: 'demo-2',
    domain: 'example-corp.demo',
    overall_score: 64,
    risk_level: 'MODERATE',
    status: 'COMPLETED',
    demo_mode: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // yesterday
  },
  {
    id: 'demo-3',
    domain: 'startup.demo',
    overall_score: 41,
    risk_level: 'POOR',
    status: 'COMPLETED',
    demo_mode: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), // 2 days ago
  },
];

export const DEMO_TREND = [
  { date: '2 weeks ago', score: 41 },
  { date: '10 days ago', score: 55 },
  { date: '1 week ago', score: 68 },
  { date: '3 days ago', score: 75 },
  { date: 'Yesterday', score: 80 },
  { date: 'Today', score: 82 },
];
