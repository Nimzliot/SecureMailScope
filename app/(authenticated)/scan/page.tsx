'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ScanLine,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  Shield,
  Globe,
  Zap,
  FlaskConical,
} from 'lucide-react';

const SCAN_STEPS = [
  { key: 'init', label: 'Initializing assessment...' },
  { key: 'validate', label: 'Domain validated' },
  { key: 'dns', label: 'Resolving DNS records' },
  { key: 'spf', label: 'Checking SPF record' },
  { key: 'dmarc', label: 'Checking DMARC policy' },
  { key: 'dkim', label: 'Checking DKIM signature' },
  { key: 'mta', label: 'Checking MTA-STS policy' },
  { key: 'tls_rpt', label: 'Checking TLS-RPT reporting' },
  { key: 'dnssec', label: 'Checking DNSSEC status' },
  { key: 'tls', label: 'Checking TLS certificate' },
  { key: 'score', label: 'Calculating security posture' },
];

type StepStatus = 'pending' | 'active' | 'done' | 'error';

interface StepState {
  key: string;
  label: string;
  status: StepStatus;
}

export default function ScanPage() {
  const router = useRouter();
  const [domain, setDomain] = useState('');
  const [dkimSelector, setDkimSelector] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [steps, setSteps] = useState<StepState[]>(
    SCAN_STEPS.map(s => ({ ...s, status: 'pending' }))
  );
  const [error, setError] = useState('');
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);

  // Animate steps during real scan
  useEffect(() => {
    if (!scanning || currentStepIndex < 0) return;
    if (currentStepIndex >= SCAN_STEPS.length) return;

    setSteps(prev =>
      prev.map((s, i) => ({
        ...s,
        status: i < currentStepIndex ? 'done' : i === currentStepIndex ? 'active' : 'pending',
      }))
    );
  }, [currentStepIndex, scanning]);

  const advanceStep = (index: number) => setCurrentStepIndex(index);

  const startScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setScanning(true);
    setCurrentStepIndex(0);
    setSteps(SCAN_STEPS.map(s => ({ ...s, status: 'pending' })));

    // Animate steps
    const targetDomain = demoMode ? 'demo.securemailscope.local' : domain.trim();

    const timings = demoMode
      ? [200, 300, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400]
      : [200, 400, 700, 1100, 1600, 2200, 2900, 3400, 3900, 4500, 5200];

    const stepTimers: ReturnType<typeof setTimeout>[] = [];
    timings.forEach((t, i) => {
      const timer = setTimeout(() => advanceStep(i), t);
      stepTimers.push(timer);
    });

    try {
      const res = await fetch('/api/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: targetDomain,
          dkimSelector: dkimSelector.trim() || undefined,
          demoMode,
        }),
      });

      const data = await res.json();
      stepTimers.forEach(clearTimeout);

      if (!res.ok) {
        setSteps(prev => prev.map((s, i) =>
          i === currentStepIndex ? { ...s, status: 'error' } : s
        ));
        setError(data.error || 'Assessment failed. Please try again.');
        setScanning(false);
        return;
      }

      // Mark all done
      setSteps(SCAN_STEPS.map(s => ({ ...s, status: 'done' })));

      setTimeout(() => {
        router.push(`/assessments/${data.id}`);
      }, 800);
    } catch {
      stepTimers.forEach(clearTimeout);
      setError('Network error. Please check your connection and try again.');
      setScanning(false);
    }
  };

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <div style={{
            width: 36,
            height: 36,
            background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ScanLine size={18} color="#fff" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Run Email Security Assessment</h1>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginLeft: '46px' }}>
          Analyze SPF, DKIM, DMARC, TLS, MTA-STS, TLS-RPT, and DNSSEC for any domain.
        </p>
      </div>

      {/* Form card */}
      {!scanning && (
        <div className="card" style={{ padding: '2rem', marginBottom: '1.5rem', animation: 'fadeInUp 0.4s ease' }}>
          <form onSubmit={startScan} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Demo mode toggle */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              background: demoMode ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${demoMode ? 'rgba(245,158,11,0.3)' : 'var(--border-subtle)'}`,
              borderRadius: '10px',
              transition: 'all 0.2s',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FlaskConical size={16} color={demoMode ? '#f59e0b' : 'var(--text-muted)'} />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: demoMode ? '#f59e0b' : 'var(--text-primary)' }}>
                    Demo Mode
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Use deterministic sample data for presentation purposes
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDemoMode(!demoMode)}
                style={{
                  width: 42,
                  height: 24,
                  borderRadius: 12,
                  background: demoMode ? '#f59e0b' : 'rgba(255,255,255,0.1)',
                  border: 'none',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'background 0.2s',
                  flexShrink: 0,
                }}
                id="demo-mode-toggle"
              >
                <span style={{
                  position: 'absolute',
                  top: 3,
                  left: demoMode ? 21 : 3,
                  width: 18,
                  height: 18,
                  background: '#fff',
                  borderRadius: '50%',
                  transition: 'left 0.2s',
                }} />
              </button>
            </div>

            {/* Domain input */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Domain to Assess
              </label>
              <div style={{ position: 'relative' }}>
                <Globe size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="input-field"
                  placeholder={demoMode ? 'demo.securemailscope.local (auto-filled)' : 'example.com'}
                  value={demoMode ? 'demo.securemailscope.local' : domain}
                  onChange={(e) => !demoMode && setDomain(e.target.value)}
                  disabled={demoMode}
                  required={!demoMode}
                  id="domain-input"
                  style={{ paddingLeft: '36px', opacity: demoMode ? 0.6 : 1 }}
                />
              </div>
            </div>

            {/* DKIM selector input */}
            {!demoMode && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                  DKIM Selector{' '}
                  <span style={{ fontWeight: 400, color: 'var(--text-muted)', textTransform: 'none', letterSpacing: 0 }}>
                    (optional — e.g. google, selector1, mail)
                  </span>
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="google"
                  value={dkimSelector}
                  onChange={(e) => setDkimSelector(e.target.value)}
                  id="dkim-selector-input"
                />
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Leave blank to auto-discover common selectors (results may be inconclusive).
                </p>
              </div>
            )}

            {error && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.25)',
                borderRadius: 8,
                fontSize: 13,
                color: '#ef4444',
              }}>
                <AlertCircle size={14} />
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary"
              id="run-assessment-btn"
              style={{ width: '100%', padding: '14px', fontSize: '14px' }}
            >
              <ScanLine size={16} />
              {demoMode ? 'Run Demo Assessment' : 'Run Security Assessment'}
            </button>
          </form>

          {/* What we check */}
          <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(6,182,212,0.05)', border: '1px solid rgba(6,182,212,0.15)', borderRadius: '8px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.06em', marginBottom: '8px', textTransform: 'uppercase' }}>
              Security Checks Performed
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {['SPF', 'DKIM', 'DMARC', 'TLS', 'MTA-STS', 'TLS-RPT', 'DNSSEC'].map(c => (
                <span key={c} style={{
                  padding: '3px 10px',
                  background: 'rgba(6,182,212,0.1)',
                  border: '1px solid rgba(6,182,212,0.2)',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--accent-cyan)',
                }}>
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Scanning animation */}
      {scanning && (
        <div className="card" style={{ padding: '2rem', animation: 'fadeInUp 0.3s ease' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.5rem' }}>
            <Loader2 size={20} color="var(--accent-cyan)" className="animate-spin-slow" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '15px' }}>
                Scanning {demoMode ? 'demo.securemailscope.local' : domain}
              </div>
              {demoMode && <span className="demo-badge" style={{ marginTop: '4px', display: 'inline-flex' }}>Demo Mode</span>}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {steps.map((step, i) => (
              <div key={step.key} className="scan-step" style={{ opacity: step.status === 'pending' ? 0.35 : 1, transition: 'opacity 0.3s' }}>
                <div className="scan-step-icon">
                  {step.status === 'done' && <CheckCircle size={16} color="var(--status-pass)" />}
                  {step.status === 'active' && <Loader2 size={16} color="var(--accent-cyan)" className="animate-spin-slow" />}
                  {step.status === 'error' && <XCircle size={16} color="var(--status-fail)" />}
                  {step.status === 'pending' && (
                    <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--border-default)' }} />
                  )}
                </div>
                <span style={{
                  color: step.status === 'done' ? 'var(--text-primary)' :
                    step.status === 'active' ? 'var(--accent-cyan)' :
                    step.status === 'error' ? 'var(--status-fail)' :
                    'var(--text-muted)',
                  fontWeight: step.status === 'active' ? 600 : 400,
                }}>
                  {step.label}
                </span>
                {i === 0 && step.status === 'done' && (
                  <Zap size={13} color="var(--accent-cyan)" />
                )}
              </div>
            ))}
          </div>

          {steps.every(s => s.status === 'done') && (
            <div style={{
              marginTop: '1rem',
              padding: '12px',
              background: 'rgba(34,197,94,0.1)',
              border: '1px solid rgba(34,197,94,0.25)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              color: 'var(--status-pass)',
            }}>
              <Shield size={14} />
              Assessment complete. Redirecting to results...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
