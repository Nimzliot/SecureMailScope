// =============================================================================
// SPF Check Engine
// Checks DNS TXT records for SPF configuration and evaluates security posture
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 15;
const DNS_TIMEOUT_MS = 8000;

interface SpfAnalysis {
  record: string | null;
  hasSpf: boolean;
  multipleSpf: boolean;
  hasAllMechanism: boolean;
  allMechanism: string | null; // ~all, -all, +all, ?all
  hasPlusAll: boolean;
  hasRedirect: boolean;
  redirectTarget: string | null;
  mechanisms: string[];
  lookupCount: number;
}

function analyzeSpfRecord(record: string): SpfAnalysis {
  const mechanisms = record.split(' ').filter(Boolean);
  const allMech = mechanisms.find((m) => /^[~\-+?]all$/i.test(m));
  const redirect = mechanisms.find((m) => m.toLowerCase().startsWith('redirect='));

  // Count mechanisms that require DNS lookups (simplified heuristic)
  const dnsLookupMechanisms = ['include:', 'a', 'mx', 'ptr', 'exists:'];
  let lookupCount = 0;
  for (const mech of mechanisms) {
    if (dnsLookupMechanisms.some((d) => mech.toLowerCase().startsWith(d))) {
      lookupCount++;
    }
  }

  return {
    record,
    hasSpf: true,
    multipleSpf: false,
    hasAllMechanism: !!allMech,
    allMechanism: allMech || null,
    hasPlusAll: allMech === '+all',
    hasRedirect: !!redirect,
    redirectTarget: redirect ? redirect.split('=')[1] : null,
    mechanisms,
    lookupCount,
  };
}

async function lookupSpf(domain: string): Promise<{
  records: string[];
  error?: string;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=TXT`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!response.ok) {
      return { records: [], error: 'DNS lookup failed' };
    }

    const data = await response.json();
    const txtRecords: string[] = (data.Answer || [])
      .map((a: { data: string }) => a.data.replace(/"/g, '').trim())
      .filter((r: string) => r.toLowerCase().startsWith('v=spf1'));

    return { records: txtRecords };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') {
      return { records: [], error: 'DNS lookup timed out' };
    }
    return { records: [], error: 'DNS lookup failed' };
  }
}

export async function checkSpf(domain: string): Promise<CheckResult> {
  const { records, error } = await lookupSpf(domain);

  if (error === 'DNS lookup timed out') {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNS lookup timed out. Please try again.',
      technicalDetails: `Timeout after ${DNS_TIMEOUT_MS / 1000}s querying TXT records for ${domain}`,
      recommendation:
        'Ensure DNS is responding. If this persists, the SPF check is inconclusive.',
    };
  }

  if (error) {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNS lookup failed. SPF status could not be determined.',
      technicalDetails: error,
      recommendation: 'Verify DNS configuration and retry the assessment.',
    };
  }

  if (records.length === 0) {
    return {
      status: 'MISSING',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'No SPF record found. Emails from this domain can be spoofed.',
      technicalDetails: `No TXT record starting with "v=spf1" found for ${domain}`,
      recommendation:
        'Publish an SPF record. Example: "v=spf1 include:_spf.google.com -all"',
    };
  }

  if (records.length > 1) {
    return {
      status: 'FAIL',
      score: 3,
      maxScore: MAX_SCORE,
      details:
        'Multiple SPF records detected. This violates RFC 7208 and will cause SPF to fail.',
      technicalDetails: `Found ${records.length} SPF TXT records: ${records.map((r) => `"${r}"`).join(', ')}`,
      recommendation:
        'Merge all SPF records into a single TXT record. Only one SPF record is allowed per domain.',
      rawRecord: records.join(' | '),
    };
  }

  const analysis = analyzeSpfRecord(records[0]);

  // Score calculation
  let score = MAX_SCORE;
  const issues: string[] = [];

  if (analysis.hasPlusAll) {
    score -= 12;
    issues.push('+all allows ANY server to send as your domain — extremely dangerous');
  } else if (!analysis.hasAllMechanism) {
    score -= 6;
    issues.push('No "all" mechanism found — SPF result is undefined for unlisted senders');
  } else if (analysis.allMechanism === '?all') {
    score -= 5;
    issues.push('?all is neutral — provides no protection against spoofing');
  } else if (analysis.allMechanism === '~all') {
    score -= 2;
    issues.push('~all (SoftFail) — emails from unlisted senders are not hard-rejected');
  }
  // -all is ideal, no penalty

  if (analysis.lookupCount > 10) {
    score -= 3;
    issues.push(`SPF record requires ${analysis.lookupCount} DNS lookups (max is 10 per RFC 7208)`);
  }

  score = Math.max(0, score);

  let status: CheckResult['status'] = 'PASS';
  if (analysis.hasPlusAll || !analysis.hasAllMechanism) {
    status = 'FAIL';
  } else if (analysis.allMechanism === '?all' || analysis.allMechanism === '~all') {
    status = 'WARNING';
  }

  return {
    status,
    score,
    maxScore: MAX_SCORE,
    details:
      issues.length > 0
        ? `SPF record found with issues: ${issues.join('; ')}`
        : 'SPF record is properly configured with -all policy.',
    technicalDetails: `Record: "${analysis.record}"\nAll mechanism: ${analysis.allMechanism || 'none'}\nDNS lookups estimated: ${analysis.lookupCount}`,
    recommendation:
      status === 'PASS'
        ? 'SPF is well configured. Consider monitoring for unauthorized include additions.'
        : issues.length > 0
          ? `Fix the following: ${issues.join('; ')}. Use "-all" for strict rejection.`
          : 'Ensure your SPF record uses "-all" to reject unauthorized senders.',
    rawRecord: analysis.record ?? undefined,
  };
}
