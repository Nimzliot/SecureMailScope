'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronDown, ChevronUp, ScanLine, Shield, Loader2 } from 'lucide-react';

interface Finding {
  id: string;
  assessment_id: string;
  domain?: string;
  severity: string;
  category: string;
  title: string;
  description: string;
  technical_details: string;
  risk: string;
  recommendation: string;
  status: string;
  created_at: string;
}

function FindingRow({ finding }: { finding: Finding }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <div
        onClick={() => setExpanded(!expanded)}
        style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', cursor: 'pointer' }}
      >
        <span className={`status-badge severity-${finding.severity}`} style={{ fontSize: '9px', width: 70, justifyContent: 'center', flexShrink: 0 }}>
          {finding.severity}
        </span>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)', width: 70, flexShrink: 0 }}>{finding.category}</span>
        <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)', flex: 1 }}>{finding.title}</span>
        {finding.domain && (
          <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--accent-cyan)', flexShrink: 0 }}>{finding.domain}</span>
        )}
        {expanded ? <ChevronUp size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
      </div>
      {expanded && (
        <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{finding.description}</p>
          {finding.risk && (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              <strong style={{ color: 'var(--text-secondary)' }}>Risk: </strong>{finding.risk}
            </p>
          )}
          {finding.technical_details && (
            <pre style={{
              background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
              borderRadius: '6px', padding: '8px 10px', fontSize: '12px', color: 'var(--accent-cyan)',
              overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            }}>
              {finding.technical_details}
            </pre>
          )}
          <div style={{ padding: '10px 12px', background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)', borderRadius: '6px', fontSize: '13px', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--accent-cyan)' }}>Recommendation: </strong>{finding.recommendation}
          </div>
        </div>
      )}
    </div>
  );
}

const SEVERITIES = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];

export default function FindingsPage() {
  const router = useRouter();
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState('ALL');

  const fetchFindings = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=20');
      const data = await res.json();
      const list = data.assessments || [];

      if (list.length === 0) { setLoading(false); return; }

      const allFindings: Finding[] = [];
      for (const assessment of list.slice(0, 5)) {
        const detailRes = await fetch(`/api/assessments/${assessment.id}`);
        if (detailRes.ok) {
          const detail = await detailRes.json();
          for (const f of (detail.findings || [])) {
            allFindings.push({ ...f, domain: assessment.domain });
          }
        }
      }
      setFindings(allFindings);
    } catch {
      setFindings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFindings(); }, [fetchFindings]);

  const counts = {
    CRITICAL: findings.filter(f => f.severity === 'CRITICAL').length,
    HIGH: findings.filter(f => f.severity === 'HIGH').length,
    MEDIUM: findings.filter(f => f.severity === 'MEDIUM').length,
    LOW: findings.filter(f => f.severity === 'LOW').length,
  };

  const filtered = filterSeverity === 'ALL' ? findings : findings.filter(f => f.severity === filterSeverity);

  return (
    <div style={{ maxWidth: '1000px' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <AlertTriangle size={20} color="#f59e0b" />
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Security Findings</h1>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>All identified security issues across your assessments.</p>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <Loader2 size={24} color="var(--accent-cyan)" className="animate-spin-slow" />
        </div>
      ) : findings.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '5rem 2rem', textAlign: 'center', gap: '1rem' }}>
          <div style={{
            width: 60, height: 60, borderRadius: '50%',
            background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Shield size={28} color="var(--accent-cyan)" />
          </div>
          <h3 style={{ fontSize: '16px', fontWeight: 700 }}>No findings yet</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: 380 }}>
            Run an assessment first to see security findings here.
          </p>
          <button onClick={() => router.push('/scan')} className="btn-primary" style={{ marginTop: '0.5rem' }}>
            <ScanLine size={14} /> Run Assessment
          </button>
        </div>
      ) : (
        <>
          {/* Summary counts */}
          <div style={{ display: 'flex', gap: '12px', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            {Object.entries(counts).filter(([, v]) => v > 0).map(([severity, count]) => (
              <div key={severity} className="card" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className={`status-badge severity-${severity}`} style={{ fontSize: '9px' }}>{severity}</span>
                <span style={{ fontSize: '24px', fontWeight: 800 }}>{count}</span>
              </div>
            ))}
            {Object.values(counts).every(v => v === 0) && (
              <div className="card" style={{ padding: '12px 20px', color: 'var(--status-pass)', fontSize: '14px', fontWeight: 600 }}>
                ✓ No findings detected
              </div>
            )}
          </div>

          {/* Filter */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            {SEVERITIES.map(s => (
              <button
                key={s}
                onClick={() => setFilterSeverity(s)}
                style={{
                  padding: '5px 14px',
                  borderRadius: '9999px',
                  border: `1px solid ${filterSeverity === s ? 'var(--accent-cyan)' : 'var(--border-default)'}`,
                  background: filterSeverity === s ? 'var(--accent-cyan-dim)' : 'transparent',
                  color: filterSeverity === s ? 'var(--accent-cyan)' : 'var(--text-muted)',
                  fontSize: '12px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                {s} {s !== 'ALL' && counts[s as keyof typeof counts] !== undefined ? `(${counts[s as keyof typeof counts]})` : ''}
              </button>
            ))}
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No {filterSeverity.toLowerCase()} findings found.
              </div>
            ) : (
              filtered.map(f => <FindingRow key={f.id} finding={f} />)
            )}
          </div>
        </>
      )}
    </div>
  );
}
