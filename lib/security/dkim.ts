// =============================================================================
// DKIM Check Engine
// Checks selector._domainkey.domain TXT record
// =============================================================================

import { DkimCheckResult } from '@/types';

const MAX_SCORE = 20;
const DNS_TIMEOUT_MS = 8000;

// Common selectors to try when no selector specified
const COMMON_SELECTORS = [
  'google',
  'selector1',
  'selector2',
  'default',
  'k1',
  's1',
  'mail',
  'dkim',
  'smtp',
  'email',
];

async function lookupDkim(
  selector: string,
  domain: string
): Promise<{ record: string | null; error?: string }> {
  const dkimDomain = `${selector}._domainkey.${domain}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(dkimDomain)}&type=TXT`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!response.ok) return { record: null, error: 'DNS lookup failed' };

    const data = await response.json();
    const record = (data.Answer || [])
      .map((a: { data: string }) => a.data.replace(/"/g, '').replace(/\s+/g, '').trim())
      .find((r: string) => r.toLowerCase().includes('v=dkim1') || r.toLowerCase().startsWith('p='));

    return { record: record || null };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') return { record: null, error: 'DNS lookup timed out' };
    return { record: null, error: 'DNS lookup failed' };
  }
}

interface DkimParsed {
  version: string | null;
  keyType: string;
  publicKey: string | null;
  hashAlgorithms: string | null;
  serviceType: string | null;
  flags: string | null;
  keyLength: number | null;
  isRevoked: boolean;
}

function parseDkimRecord(record: string): DkimParsed {
  const tags: Record<string, string> = {};
  record.split(';').forEach((part) => {
    const [key, ...rest] = part.trim().split('=');
    if (key) tags[key.trim().toLowerCase()] = rest.join('=').trim();
  });

  const publicKey = tags['p'] || null;
  const isRevoked = publicKey === '' || publicKey === null;

  // Estimate key length from base64 — rough heuristic
  let keyLength: number | null = null;
  if (publicKey && publicKey.length > 10) {
    // RSA key length estimation from base64 encoded key
    const byteLength = Math.floor((publicKey.length * 3) / 4);
    if (byteLength > 300) keyLength = 2048;
    else if (byteLength > 140) keyLength = 1024;
    else keyLength = 512;
  }

  return {
    version: tags['v'] || null,
    keyType: tags['k'] || 'rsa',
    publicKey,
    hashAlgorithms: tags['h'] || null,
    serviceType: tags['s'] || null,
    flags: tags['t'] || null,
    keyLength,
    isRevoked,
  };
}

export async function checkDkim(
  domain: string,
  selector?: string
): Promise<DkimCheckResult> {
  let foundSelector: string | null = null;
  let foundRecord: string | null = null;
  let lookupError: string | undefined;

  if (selector) {
    // Use the user-specified selector
    const { record, error } = await lookupDkim(selector, domain);
    if (error) lookupError = error;
    else if (record) {
      foundSelector = selector;
      foundRecord = record;
    }
  } else {
    // Heuristic discovery: try common selectors
    for (const s of COMMON_SELECTORS) {
      const { record, error } = await lookupDkim(s, domain);
      if (error === 'DNS lookup timed out') {
        lookupError = 'DNS lookup timed out';
        break;
      }
      if (record) {
        foundSelector = s;
        foundRecord = record;
        break;
      }
    }
  }

  if (lookupError === 'DNS lookup timed out') {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNS lookup timed out. DKIM status could not be determined.',
      technicalDetails: `Timeout querying DKIM DNS record for ${domain}`,
      recommendation: 'Retry the assessment. Provide a DKIM selector for more accurate results.',
    };
  }

  if (!foundRecord && !selector) {
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'DKIM could not be verified via heuristic selector discovery. This does NOT mean DKIM is absent.',
      technicalDetails: `Checked common selectors (${COMMON_SELECTORS.join(', ')}) — none found. The actual DKIM selector is domain-specific and must be provided.`,
      recommendation:
        'Enter your DKIM selector (found in your email provider settings) to verify DKIM configuration.',
      selector: undefined,
    };
  }

  if (!foundRecord && selector) {
    return {
      status: 'FAIL',
      score: 0,
      maxScore: MAX_SCORE,
      details: `No DKIM record found for selector "${selector}".`,
      technicalDetails: `No TXT record found at ${selector}._domainkey.${domain}`,
      recommendation:
        'Verify the selector name is correct. Publish a DKIM public key at the correct DNS location.',
      selector,
    };
  }

  const parsed = parseDkimRecord(foundRecord!);

  if (parsed.isRevoked) {
    return {
      status: 'FAIL',
      score: 2,
      maxScore: MAX_SCORE,
      details: `DKIM record for selector "${foundSelector}" has an empty public key (p=) — key is revoked.`,
      technicalDetails: `Record: "${foundRecord}"\nEmpty p= tag indicates intentional key revocation.`,
      recommendation:
        'Publish a valid DKIM public key to re-enable DKIM signing. Contact your email provider.',
      rawRecord: foundRecord!,
      selector: foundSelector!,
      keyType: parsed.keyType,
    };
  }

  let score = MAX_SCORE;
  const issues: string[] = [];

  if (parsed.keyType === 'rsa') {
    if (parsed.keyLength !== null && parsed.keyLength < 1024) {
      score -= 10;
      issues.push(`RSA key appears short (~${parsed.keyLength} bits) — consider upgrading to 2048-bit`);
    } else if (parsed.keyLength === 1024) {
      score -= 4;
      issues.push('RSA 1024-bit key is considered weak — upgrade to 2048-bit or higher');
    }
  }

  if (!selector) {
    // Heuristic discovery — slight confidence penalty
    score -= 2;
    issues.push(`Selector "${foundSelector}" discovered heuristically — confirm this is your active selector`);
  }

  score = Math.max(0, score);

  return {
    status: score >= 14 ? 'PASS' : score >= 8 ? 'WARNING' : 'FAIL',
    score,
    maxScore: MAX_SCORE,
    details:
      issues.length > 0
        ? `DKIM record found with notes: ${issues.join('; ')}`
        : `DKIM record found and verified for selector "${foundSelector}".`,
    technicalDetails: `Selector: ${foundSelector}\nKey type: ${parsed.keyType.toUpperCase()}\nEstimated key size: ${parsed.keyLength ? `~${parsed.keyLength} bits` : 'unknown'}\nRecord: "${foundRecord}"`,
    recommendation:
      issues.length > 0
        ? issues.join('; ')
        : 'DKIM is properly configured. Rotate DKIM keys periodically (annually recommended).',
    rawRecord: foundRecord!,
    selector: foundSelector!,
    keyType: parsed.keyType,
    keyLength: parsed.keyLength ?? undefined,
  };
}
