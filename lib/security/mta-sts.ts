// =============================================================================
// MTA-STS Check Engine
// Checks _mta-sts DNS record and .well-known/mta-sts.txt policy
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 10;
const DNS_TIMEOUT_MS = 8000;
const HTTP_TIMEOUT_MS = 10000;

interface MtaStsPolicy {
  version: string | null;
  mode: string | null;    // enforce, testing, none
  mx: string[];
  maxAge: number | null;
}

function parseMtaStsPolicy(text: string): MtaStsPolicy {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const tags: Record<string, string> = {};
  const mx: string[] = [];

  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === 'mx') {
      mx.push(value);
    } else {
      tags[key] = value;
    }
  }

  return {
    version: tags['version'] || null,
    mode: tags['mode'] || null,
    mx,
    maxAge: tags['max_age'] ? parseInt(tags['max_age'], 10) : null,
  };
}

async function lookupMtaStsDns(domain: string): Promise<{
  record: string | null;
  error?: string;
}> {
  const mtaDomain = `_mta-sts.${domain}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(mtaDomain)}&type=TXT`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!response.ok) return { record: null, error: 'DNS lookup failed' };

    const data = await response.json();
    const record = (data.Answer || [])
      .map((a: { data: string }) => a.data.replace(/"/g, '').trim())
      .find((r: string) => r.toLowerCase().startsWith('v=sts1'));

    return { record: record || null };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') return { record: null, error: 'DNS lookup timed out' };
    return { record: null, error: 'DNS lookup failed' };
  }
}

async function fetchMtaStsPolicy(domain: string): Promise<{
  policy: MtaStsPolicy | null;
  error?: string;
}> {
  const policyUrl = `https://mta-sts.${domain}/.well-known/mta-sts.txt`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

  try {
    const response = await fetch(policyUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return { policy: null, error: `Policy URL returned HTTP ${response.status}` };
    }

    const text = await response.text();
    return { policy: parseMtaStsPolicy(text) };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') return { policy: null, error: 'Policy fetch timed out' };
    return { policy: null, error: `Cannot reach ${policyUrl}` };
  }
}

export async function checkMtaSts(domain: string): Promise<CheckResult> {
  const [dnsResult, policyResult] = await Promise.all([
    lookupMtaStsDns(domain),
    fetchMtaStsPolicy(domain),
  ]);

  if (dnsResult.error === 'DNS lookup timed out') {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'MTA-STS DNS lookup timed out.',
      technicalDetails: 'Timeout querying _mta-sts DNS TXT record',
      recommendation: 'Retry the assessment.',
    };
  }

  if (!dnsResult.record && !policyResult.policy) {
    return {
      status: 'MISSING',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'MTA-STS is not configured. Without MTA-STS, SMTP connections to this domain are vulnerable to downgrade attacks.',
      technicalDetails: `DNS: ${dnsResult.error || 'No _mta-sts TXT record'}\nPolicy URL: ${policyResult.error || 'Not reachable'}`,
      recommendation:
        'Implement MTA-STS by publishing a _mta-sts DNS TXT record and hosting a policy file at https://mta-sts.{domain}/.well-known/mta-sts.txt with mode: enforce.',
    };
  }

  const issues: string[] = [];
  let score = 0;

  if (dnsResult.record) {
    score += 4;
  } else {
    issues.push('MTA-STS DNS record (_mta-sts TXT) is missing');
  }

  if (policyResult.policy) {
    score += 3;

    if (policyResult.policy.mode === 'enforce') {
      score += 3;
    } else if (policyResult.policy.mode === 'testing') {
      score += 1;
      issues.push('MTA-STS is in "testing" mode — not yet enforcing');
    } else if (policyResult.policy.mode === 'none') {
      issues.push('MTA-STS mode is "none" — not enforcing');
    }

    if (policyResult.policy.mx.length === 0) {
      issues.push('No MX hosts listed in MTA-STS policy');
    }
  } else {
    issues.push(`MTA-STS policy file unreachable: ${policyResult.error || 'unknown error'}`);
  }

  score = Math.min(MAX_SCORE, Math.max(0, score));

  let status: CheckResult['status'] = 'PASS';
  if (issues.length > 0) status = 'WARNING';
  if (!dnsResult.record || !policyResult.policy) status = 'FAIL';

  const policy = policyResult.policy;

  return {
    status,
    score,
    maxScore: MAX_SCORE,
    details:
      issues.length === 0
        ? `MTA-STS is enforced. Policy mode: ${policy?.mode}, MX hosts: ${policy?.mx.join(', ')}`
        : `MTA-STS issues: ${issues.slice(0, 2).join('; ')}`,
    technicalDetails: [
      `DNS Record: ${dnsResult.record || 'Not found'}`,
      `Policy URL: https://mta-sts.${domain}/.well-known/mta-sts.txt`,
      policy ? `Mode: ${policy.mode}\nMX: ${policy.mx.join(', ')}\nMax-Age: ${policy.maxAge}s` : `Policy: ${policyResult.error || 'Not available'}`,
    ].join('\n'),
    recommendation:
      issues.length > 0
        ? issues.join('; ')
        : 'MTA-STS is configured correctly. Ensure MX hosts are kept up-to-date in the policy.',
    rawRecord: dnsResult.record || undefined,
  };
}
