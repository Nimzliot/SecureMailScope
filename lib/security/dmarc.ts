// =============================================================================
// DMARC Check Engine
// Checks _dmarc.domain TXT record and evaluates policy posture
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 25;
const DNS_TIMEOUT_MS = 8000;

interface DmarcAnalysis {
  record: string;
  version: string | null;
  policy: string | null;         // none, quarantine, reject
  subdomainPolicy: string | null; // sp=
  pct: number | null;
  rua: string[];                 // aggregate report addresses
  ruf: string[];                 // forensic report addresses
  adkim: string | null;          // strict/relaxed
  aspf: string | null;
}

function parseDmarcRecord(record: string): DmarcAnalysis {
  const tags: Record<string, string> = {};
  record.split(';').forEach((part) => {
    const [key, ...rest] = part.trim().split('=');
    if (key && rest.length) tags[key.trim().toLowerCase()] = rest.join('=').trim();
  });

  return {
    record,
    version: tags['v'] || null,
    policy: tags['p'] || null,
    subdomainPolicy: tags['sp'] || null,
    pct: tags['pct'] ? parseInt(tags['pct'], 10) : null,
    rua: tags['rua'] ? tags['rua'].split(',').map((s) => s.trim()) : [],
    ruf: tags['ruf'] ? tags['ruf'].split(',').map((s) => s.trim()) : [],
    adkim: tags['adkim'] || null,
    aspf: tags['aspf'] || null,
  };
}

async function lookupDmarc(domain: string): Promise<{
  record: string | null;
  error?: string;
}> {
  const dmarcDomain = `_dmarc.${domain}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(dmarcDomain)}&type=TXT`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!response.ok) {
      return { record: null, error: 'DNS lookup failed' };
    }

    const data = await response.json();
    const record = (data.Answer || [])
      .map((a: { data: string }) => a.data.replace(/"/g, '').trim())
      .find((r: string) => r.toLowerCase().startsWith('v=dmarc1'));

    return { record: record || null };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') {
      return { record: null, error: 'DNS lookup timed out' };
    }
    return { record: null, error: 'DNS lookup failed' };
  }
}

export async function checkDmarc(domain: string): Promise<CheckResult> {
  const { record, error } = await lookupDmarc(domain);

  if (error === 'DNS lookup timed out') {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNS lookup timed out. DMARC status could not be determined.',
      technicalDetails: `Timeout querying _dmarc.${domain}`,
      recommendation: 'Retry the assessment. If this persists, check DNS availability.',
    };
  }

  if (error) {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNS lookup failed. DMARC status is inconclusive.',
      technicalDetails: error,
      recommendation: 'Verify DNS and retry.',
    };
  }

  if (!record) {
    return {
      status: 'MISSING',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'No DMARC record found. Without DMARC, email spoofing reports and enforcement are unavailable.',
      technicalDetails: `No TXT record found for _dmarc.${domain}`,
      recommendation:
        'Publish a DMARC record. Start with p=none to monitor: "v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com"',
    };
  }

  const analysis = parseDmarcRecord(record);
  let score = 0;
  const issues: string[] = [];

  // Policy scoring (most important)
  if (analysis.policy === 'reject') {
    score += 15;
  } else if (analysis.policy === 'quarantine') {
    score += 10;
    issues.push('Policy is "quarantine" — consider upgrading to "reject" for full enforcement');
  } else if (analysis.policy === 'none') {
    score += 3;
    issues.push('Policy is "none" — DMARC is in monitoring mode only, emails are NOT protected');
  } else {
    issues.push('Policy tag (p=) is missing or invalid');
  }

  // Reporting URIs
  if (analysis.rua.length > 0) {
    score += 4;
  } else {
    issues.push('No aggregate report address (rua=) configured — visibility into spoofing attempts is limited');
  }

  // Pct check
  if (analysis.pct !== null && analysis.pct < 100) {
    score -= 2;
    issues.push(`pct=${analysis.pct} — DMARC policy only applies to ${analysis.pct}% of messages`);
  } else {
    score += 3;
  }

  // Strict alignment bonus
  if (analysis.adkim === 's' || analysis.aspf === 's') {
    score += 3;
  } else {
    score += 0; // relaxed alignment is acceptable
  }

  score = Math.max(0, Math.min(MAX_SCORE, score));

  let status: CheckResult['status'] = 'PASS';
  if (analysis.policy === 'none' || !analysis.policy) {
    status = 'WARNING';
  } else if (analysis.policy === 'quarantine' && (analysis.pct ?? 100) < 100) {
    status = 'WARNING';
  } else if (analysis.policy === 'reject') {
    status = issues.length === 0 ? 'PASS' : 'WARNING';
  }

  return {
    status,
    score,
    maxScore: MAX_SCORE,
    details:
      issues.length > 0
        ? `DMARC record found with issues: ${issues.slice(0, 2).join('; ')}`
        : 'DMARC is properly configured with reject policy.',
    technicalDetails: `Record: "${record}"\nPolicy: ${analysis.policy || 'missing'}\nPct: ${analysis.pct ?? 100}%\nRUA: ${analysis.rua.join(', ') || 'none'}\nRUF: ${analysis.ruf.join(', ') || 'none'}\nADKIM: ${analysis.adkim || 'r (relaxed)'}\nASPF: ${analysis.aspf || 'r (relaxed)'}`,
    recommendation:
      issues.length > 0
        ? issues.join('; ')
        : 'DMARC is well configured. Regularly review aggregate reports.',
    rawRecord: record,
  };
}
