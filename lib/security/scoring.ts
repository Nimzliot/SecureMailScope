// =============================================================================
// Security Scoring Engine
// Deterministic scoring — AI never touches this logic
// =============================================================================

import { AssessmentChecks, CheckStatus, Finding, RiskLevel, Severity } from '@/types';

export const MAX_SCORES = {
  spf: 15,
  dkim: 20,
  dmarc: 25,
  tls: 15,
  mtaSts: 10,
  tlsRpt: 5,
  dnssec: 5,
  keyConfig: 5, // bonus for strong key configuration
} as const;

export const TOTAL_MAX_SCORE = Object.values(MAX_SCORES).reduce((a, b) => a + b, 0); // 100

export function calculateRiskLevel(score: number): RiskLevel {
  if (score >= 90) return 'EXCELLENT';
  if (score >= 75) return 'GOOD';
  if (score >= 60) return 'MODERATE';
  if (score >= 40) return 'POOR';
  return 'CRITICAL';
}

export function getRiskColor(level: RiskLevel): string {
  switch (level) {
    case 'EXCELLENT': return '#10b981'; // emerald
    case 'GOOD': return '#22c55e';      // green
    case 'MODERATE': return '#f59e0b';  // amber
    case 'POOR': return '#f97316';      // orange
    case 'CRITICAL': return '#ef4444';  // red
  }
}

export function getStatusColor(status: CheckStatus): string {
  switch (status) {
    case 'PASS': return '#22c55e';
    case 'WARNING': return '#f59e0b';
    case 'FAIL': return '#ef4444';
    case 'MISSING': return '#f97316';
    case 'INCONCLUSIVE': return '#6b7280';
  }
}

export function getSeverityColor(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL': return '#ef4444';
    case 'HIGH': return '#f97316';
    case 'MEDIUM': return '#f59e0b';
    case 'LOW': return '#22c55e';
    case 'INFO': return '#6b7280';
  }
}

export function calculateTotalScore(checks: AssessmentChecks): number {
  const raw =
    checks.spf.score +
    checks.dkim.score +
    checks.dmarc.score +
    checks.tls.score +
    checks.mtaSts.score +
    checks.tlsRpt.score +
    checks.dnssec.score;

  // Normalize to 100 (key config is a bonus from DKIM check already)
  return Math.min(100, Math.round((raw / (TOTAL_MAX_SCORE - MAX_SCORES.keyConfig)) * 95));
}

export function generateFindings(checks: AssessmentChecks): Finding[] {
  const findings: Finding[] = [];

  // SPF findings
  if (checks.spf.status === 'MISSING') {
    findings.push({
      severity: 'CRITICAL',
      category: 'SPF',
      title: 'SPF Record Missing',
      description: 'No SPF record was found for this domain. Any mail server can send email claiming to be from this domain.',
      technicalDetails: checks.spf.technicalDetails,
      risk: 'Email spoofing attacks, phishing, and brand impersonation are trivially possible without SPF.',
      recommendation: checks.spf.recommendation,
      status: 'OPEN',
    });
  } else if (checks.spf.status === 'FAIL') {
    findings.push({
      severity: 'HIGH',
      category: 'SPF',
      title: 'SPF Configuration Error',
      description: checks.spf.details,
      technicalDetails: checks.spf.technicalDetails,
      risk: 'SPF failures may cause legitimate email delivery failures or leave the domain vulnerable to spoofing.',
      recommendation: checks.spf.recommendation,
      status: 'OPEN',
    });
  } else if (checks.spf.status === 'WARNING') {
    findings.push({
      severity: 'MEDIUM',
      category: 'SPF',
      title: 'SPF Policy Weakness',
      description: checks.spf.details,
      technicalDetails: checks.spf.technicalDetails,
      risk: 'Weak SPF policy (~all or ?all) does not reject unauthorized senders.',
      recommendation: checks.spf.recommendation,
      status: 'OPEN',
    });
  }

  // DMARC findings
  if (checks.dmarc.status === 'MISSING') {
    findings.push({
      severity: 'CRITICAL',
      category: 'DMARC',
      title: 'DMARC Record Missing',
      description: 'No DMARC record found. Without DMARC, even a valid SPF/DKIM configuration cannot enforce email rejection.',
      technicalDetails: checks.dmarc.technicalDetails,
      risk: 'Domain is open to spoofing, phishing, and business email compromise (BEC) attacks.',
      recommendation: checks.dmarc.recommendation,
      status: 'OPEN',
    });
  } else if (checks.dmarc.status === 'WARNING') {
    const isNonePolicy = checks.dmarc.rawRecord?.includes('p=none');
    findings.push({
      severity: isNonePolicy ? 'HIGH' : 'MEDIUM',
      category: 'DMARC',
      title: isNonePolicy ? 'DMARC in Monitor-Only Mode (p=none)' : 'DMARC Configuration Weakness',
      description: checks.dmarc.details,
      technicalDetails: checks.dmarc.technicalDetails,
      risk: isNonePolicy
        ? 'p=none provides visibility only — spoofed emails are still delivered to recipients.'
        : 'DMARC policy is not fully enforced.',
      recommendation: checks.dmarc.recommendation,
      status: 'OPEN',
    });
  }

  // DKIM findings
  if (checks.dkim.status === 'FAIL') {
    findings.push({
      severity: 'HIGH',
      category: 'DKIM',
      title: 'DKIM Record Issue',
      description: checks.dkim.details,
      technicalDetails: checks.dkim.technicalDetails,
      risk: 'Without valid DKIM, emails cannot be cryptographically authenticated, and DMARC alignment may fail.',
      recommendation: checks.dkim.recommendation,
      status: 'OPEN',
    });
  } else if (checks.dkim.status === 'INCONCLUSIVE') {
    findings.push({
      severity: 'INFO',
      category: 'DKIM',
      title: 'DKIM Selector Not Verified',
      description: checks.dkim.details,
      technicalDetails: checks.dkim.technicalDetails,
      risk: 'DKIM status is unknown. Provide a DKIM selector for definitive verification.',
      recommendation: checks.dkim.recommendation,
      status: 'OPEN',
    });
  } else if (checks.dkim.status === 'WARNING') {
    findings.push({
      severity: 'MEDIUM',
      category: 'DKIM',
      title: 'DKIM Key Configuration Weakness',
      description: checks.dkim.details,
      technicalDetails: checks.dkim.technicalDetails,
      risk: 'Weak DKIM keys may be vulnerable to cryptographic attacks.',
      recommendation: checks.dkim.recommendation,
      status: 'OPEN',
    });
  }

  // MTA-STS findings
  if (checks.mtaSts.status === 'MISSING') {
    findings.push({
      severity: 'MEDIUM',
      category: 'MTA-STS',
      title: 'MTA-STS Not Configured',
      description: checks.mtaSts.details,
      technicalDetails: checks.mtaSts.technicalDetails,
      risk: 'Without MTA-STS, inbound SMTP connections may be downgraded to plaintext by a man-in-the-middle attacker.',
      recommendation: checks.mtaSts.recommendation,
      status: 'OPEN',
    });
  } else if (checks.mtaSts.status === 'WARNING' || checks.mtaSts.status === 'FAIL') {
    findings.push({
      severity: 'LOW',
      category: 'MTA-STS',
      title: 'MTA-STS Configuration Incomplete',
      description: checks.mtaSts.details,
      technicalDetails: checks.mtaSts.technicalDetails,
      risk: 'Incomplete MTA-STS may not fully protect inbound mail TLS.',
      recommendation: checks.mtaSts.recommendation,
      status: 'OPEN',
    });
  }

  // TLS-RPT findings
  if (checks.tlsRpt.status === 'MISSING') {
    findings.push({
      severity: 'LOW',
      category: 'TLS-RPT',
      title: 'TLS Reporting (TLS-RPT) Not Configured',
      description: checks.tlsRpt.details,
      technicalDetails: checks.tlsRpt.technicalDetails,
      risk: 'Without TLS-RPT, delivery failures caused by TLS issues are not reported.',
      recommendation: checks.tlsRpt.recommendation,
      status: 'OPEN',
    });
  }

  // DNSSEC findings
  if (checks.dnssec.status === 'MISSING') {
    findings.push({
      severity: 'LOW',
      category: 'DNSSEC',
      title: 'DNSSEC Not Enabled',
      description: checks.dnssec.details,
      technicalDetails: checks.dnssec.technicalDetails,
      risk: 'Without DNSSEC, DNS records can be spoofed (DNS cache poisoning attacks).',
      recommendation: checks.dnssec.recommendation,
      status: 'OPEN',
    });
  }

  // TLS findings
  if (checks.tls.status === 'FAIL') {
    findings.push({
      severity: 'HIGH',
      category: 'TLS',
      title: 'TLS Certificate Error',
      description: checks.tls.details,
      technicalDetails: checks.tls.technicalDetails,
      risk: 'Invalid TLS certificates cause browser/client warnings and may expose connections to interception.',
      recommendation: checks.tls.recommendation,
      status: 'OPEN',
    });
  } else if (checks.tls.status === 'INCONCLUSIVE') {
    findings.push({
      severity: 'INFO',
      category: 'TLS',
      title: 'TLS Assessment Inconclusive',
      description: checks.tls.details,
      technicalDetails: checks.tls.technicalDetails,
      risk: 'TLS status could not be verified in this environment.',
      recommendation: checks.tls.recommendation,
      status: 'OPEN',
    });
  }

  return findings;
}
