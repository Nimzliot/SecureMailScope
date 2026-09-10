// =============================================================================
// Assessment Orchestrator
// Runs all security checks and assembles the full assessment result
// =============================================================================

import { AssessmentResult, AssessmentChecks } from '@/types';
import { checkSpf } from './spf';
import { checkDkim } from './dkim';
import { checkDmarc } from './dmarc';
import { checkTls } from './tls';
import { checkMtaSts } from './mta-sts';
import { checkTlsRpt } from './tls-rpt';
import { checkDnssec } from './dnssec';
import { calculateTotalScore, calculateRiskLevel, generateFindings } from './scoring';

export async function runAssessment(
  domain: string,
  dkimSelector?: string
): Promise<AssessmentResult> {
  // Validate domain
  const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  if (!domainRegex.test(domain)) {
    throw new Error(`Invalid domain: "${domain}"`);
  }

  const cleanDomain = domain.toLowerCase().trim();

  // Run all checks concurrently
  const [spf, dkim, dmarc, tls, mtaSts, tlsRpt, dnssec] = await Promise.all([
    checkSpf(cleanDomain),
    checkDkim(cleanDomain, dkimSelector),
    checkDmarc(cleanDomain),
    checkTls(cleanDomain),
    checkMtaSts(cleanDomain),
    checkTlsRpt(cleanDomain),
    checkDnssec(cleanDomain),
  ]);

  const checks: AssessmentChecks = {
    spf,
    dkim,
    dmarc,
    tls,
    mtaSts,
    tlsRpt,
    dnssec,
  };

  const score = calculateTotalScore(checks);
  const riskLevel = calculateRiskLevel(score);
  const findings = generateFindings(checks);

  return {
    domain: cleanDomain,
    score,
    riskLevel,
    checks,
    findings,
    completedAt: new Date().toISOString(),
    demoMode: false,
  };
}
