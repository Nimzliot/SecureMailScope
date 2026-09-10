// =============================================================================
// TLS-RPT Check Engine
// Checks _smtp._tls.domain TXT record (SMTP TLS Reporting)
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 5;
const DNS_TIMEOUT_MS = 8000;

export async function checkTlsRpt(domain: string): Promise<CheckResult> {
  const tlsRptDomain = `_smtp._tls.${domain}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DNS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(tlsRptDomain)}&type=TXT`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'TLS-RPT DNS lookup failed.',
        technicalDetails: 'DNS API returned non-200 status',
        recommendation: 'Retry the assessment.',
      };
    }

    const data = await response.json();
    const record = (data.Answer || [])
      .map((a: { data: string }) => a.data.replace(/"/g, '').trim())
      .find((r: string) => r.toLowerCase().startsWith('v=tlsrpt1'));

    if (!record) {
      return {
        status: 'MISSING',
        score: 0,
        maxScore: MAX_SCORE,
        details:
          'No TLS-RPT record found. TLS reporting is not enabled for this domain.',
        technicalDetails: `No TXT record starting with "v=TLSRPTv1" found for ${tlsRptDomain}`,
        recommendation:
          'Publish a TLS-RPT record to receive SMTP TLS failure reports. Example: "v=TLSRPTv1; rua=mailto:tls-reports@yourdomain.com"',
      };
    }

    // Extract rua
    const ruaMatch = record.match(/rua=([^;]+)/i);
    const rua = ruaMatch ? ruaMatch[1].trim() : null;

    return {
      status: 'PASS',
      score: MAX_SCORE,
      maxScore: MAX_SCORE,
      details: rua
        ? `TLS-RPT is configured. Reports sent to: ${rua}`
        : 'TLS-RPT record found but no reporting address (rua=) configured.',
      technicalDetails: `Record: "${record}"\nReport address: ${rua || 'not set'}`,
      recommendation: rua
        ? 'TLS-RPT is active. Review periodic reports for TLS failures on inbound mail.'
        : 'Add a rua= address to your TLS-RPT record to receive delivery failure reports.',
      rawRecord: record,
    };
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === 'AbortError') {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'TLS-RPT check timed out.',
        technicalDetails: `Timeout querying ${tlsRptDomain}`,
        recommendation: 'Retry the assessment.',
      };
    }
    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details: 'TLS-RPT check failed due to a DNS error.',
      technicalDetails: (err as Error).message,
      recommendation: 'Retry the assessment.',
    };
  }
}
