// =============================================================================
// DNSSEC Check Engine
// Uses Cloudflare DNS-over-HTTPS with DNSSEC validation to determine status
// IMPORTANT: Only marks PASS if we receive explicit AD (Authenticated Data) flag
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 5;
const DNS_TIMEOUT_MS = 8000;

export async function checkDnssec(domain: string): Promise<CheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    // Query Cloudflare DoH which returns DNSSEC validation status
    const response = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=SOA&do=1&cd=0`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/dns-json' },
      }
    );
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'DNSSEC check could not be completed — DNS resolver unavailable.',
        technicalDetails: `Cloudflare DoH returned HTTP ${response.status}`,
        recommendation: 'Retry the assessment.',
      };
    }

    const data = await response.json();

    // AD flag = Authenticated Data (DNSSEC validated)
    const adFlag: boolean = data.AD === true;
    // TC flag means truncated — inconclusive
    const tcFlag: boolean = data.TC === true;

    if (tcFlag) {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'DNSSEC check returned a truncated response — result is inconclusive.',
        technicalDetails: 'DNS response was truncated (TC flag set)',
        recommendation: 'Retry the assessment.',
      };
    }

    if (adFlag) {
      return {
        status: 'PASS',
        score: MAX_SCORE,
        maxScore: MAX_SCORE,
        details: 'DNSSEC is enabled and validated. DNS responses for this domain are cryptographically authenticated.',
        technicalDetails: `Cloudflare DoH returned AD=true (Authenticated Data flag) for ${domain}, confirming DNSSEC validation.`,
        recommendation:
          'DNSSEC is active. Ensure your DNS registrar keeps DNSSEC keys synchronized with the parent zone.',
      };
    }

    // No AD flag = not DNSSEC signed (or validation failed)
    return {
      status: 'MISSING',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'DNSSEC does not appear to be enabled for this domain. DNS responses cannot be cryptographically authenticated.',
      technicalDetails: `Cloudflare DoH returned AD=false for ${domain}. This indicates DNSSEC is either not configured or validation failed.`,
      recommendation:
        'Enable DNSSEC at your domain registrar or DNS provider. DNSSEC prevents DNS spoofing and cache poisoning attacks.',
    };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'DNSSEC check timed out. Result is inconclusive.',
        technicalDetails: `Timeout after ${DNS_TIMEOUT_MS / 1000}s querying Cloudflare DoH for ${domain}`,
        recommendation: 'Retry the assessment.',
      };
    }
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'DNSSEC check could not be completed from this environment.',
      technicalDetails: (err as Error).message,
      recommendation:
        'Use dnssec-debugger.verisignlabs.com or similar tools to verify DNSSEC status manually.',
    };
  }
}
