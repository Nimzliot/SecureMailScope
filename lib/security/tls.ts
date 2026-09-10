// =============================================================================
// TLS Check Engine
// Attempts HTTPS certificate inspection via fetch
// NOTE: Full TLS handshake inspection is not possible from a Next.js server
// environment without native node:tls — we check HTTPS reachability and
// certificate metadata where available.
// =============================================================================

import { CheckResult } from '@/types';

const MAX_SCORE = 15;
const TIMEOUT_MS = 10000;

export async function checkTls(domain: string): Promise<CheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Attempt HTTPS connection
    const response = await fetch(`https://${domain}`, {
      signal: controller.signal,
      method: 'HEAD',
      redirect: 'follow',
    });
    clearTimeout(timeout);

    const ok = response.ok || response.status < 500;

    if (ok) {
      return {
        status: 'PASS',
        score: MAX_SCORE,
        maxScore: MAX_SCORE,
        details:
          'HTTPS endpoint is reachable. TLS connection established successfully.',
        technicalDetails: `HTTPS response from ${domain}: HTTP ${response.status}\nNote: Detailed TLS version and cipher suite inspection requires a dedicated TLS probe. Certificate expiry and issuer were not directly inspectable in this environment.`,
        recommendation:
          'Ensure TLS 1.2+ is supported and TLS 1.0/1.1 are disabled. Use a certificate from a trusted CA with at least 2048-bit RSA key or P-256 ECDSA.',
      };
    }

    return {
      status: 'WARNING',
      score: 8,
      maxScore: MAX_SCORE,
      details: `HTTPS endpoint returned HTTP ${response.status}. Connection succeeded but server returned an error.`,
      technicalDetails: `Server responded with HTTP ${response.status} over HTTPS.`,
      recommendation: 'Verify HTTPS configuration. Ensure the web server is configured correctly.',
    };
  } catch (err) {
    clearTimeout(timeout);
    const error = err as Error;

    if (error.name === 'AbortError') {
      return {
        status: 'INCONCLUSIVE',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'TLS check timed out. The domain may not have a public HTTPS endpoint.',
        technicalDetails: `HTTPS connection to ${domain} timed out after ${TIMEOUT_MS / 1000}s`,
        recommendation:
          'If this domain serves email only (no web), TLS assessment via HTTPS may not apply. Ensure your mail server uses TLS (STARTTLS or SMTPS).',
      };
    }

    // Certificate errors, connection refused, etc.
    if (error.message?.includes('certificate') || error.message?.includes('SSL') || error.message?.includes('TLS')) {
      return {
        status: 'FAIL',
        score: 0,
        maxScore: MAX_SCORE,
        details: 'TLS/SSL certificate error detected when connecting to the domain.',
        technicalDetails: `Error: ${error.message}`,
        recommendation:
          'Renew or fix the TLS certificate. Ensure the certificate is valid, not expired, and issued by a trusted CA.',
      };
    }

    return {
      status: 'INCONCLUSIVE',
      score: 0,
      maxScore: MAX_SCORE,
      details:
        'TLS assessment unavailable from this execution environment. The domain may not have a public HTTPS endpoint.',
      technicalDetails: `Connection error: ${error.message || 'Unknown error'}`,
      recommendation:
        'Manually verify TLS configuration using SSL Labs (ssllabs.com/ssltest) or similar tools.',
    };
  }
}
