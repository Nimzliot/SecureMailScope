'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, ChevronRight, Loader2, ScanLine, Zap, CheckCircle, Shield } from 'lucide-react';

interface Assessment {
  id: string;
  domain: string;
  overall_score: number;
  risk_level: string;
  status: string;
  demo_mode: boolean;
  created_at: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function AssessmentsPage() {
  const router = useRouter();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAssessments = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=50');
      const data = await res.json();
      setAssessments(data.assessments || []);
    } catch {
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAssessments(); }, [fetchAssessments]);

  return (
    <div style={{ maxWidth: '1000px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <ClipboardList size={20} color="var(--accent-cyan)" />
            <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Assessment History</h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>All security assessments run for your domains.</p>
        </div>
        <button onClick={() => router.push('/scan')} className="btn-primary" style={{ gap: '6px' }}>
          <ScanLine size={15} /> New Assessment
        </button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '3rem', display: 'flex', justifyContent: 'center' }}>
            <Loader2 size={24} color="var(--accent-cyan)" className="animate-spin-slow" />
          </div>
        ) : assessments.length === 0 ? (
          <div style={{ padding: '5rem 2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: 60, height: 60,
              background: 'rgba(6,182,212,0.08)',
              border: '1px solid rgba(6,182,212,0.15)',
              borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Shield size={28} color="var(--accent-cyan)" />
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: 700 }}>No assessments yet</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: 380 }}>
              Run your first assessment to see results here. You can scan any real domain or use Demo Mode.
            </p>
            <button onClick={() => router.push('/scan')} className="btn-primary" style={{ marginTop: '0.5rem' }}>
              <ScanLine size={14} /> Run First Assessment
            </button>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>DOMAIN</th>
                <th>SCORE</th>
                <th>RISK LEVEL</th>
                <th>DATE &amp; TIME</th>
                <th>TYPE</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {assessments.map(a => (
                <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => router.push(`/assessments/${a.id}`)}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Zap size={13} color="var(--accent-cyan)" />
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace', fontSize: '13px' }}>
                        {a.domain}
                      </span>
                      {a.demo_mode && <span className="demo-badge">Demo</span>}
                    </div>
                  </td>
                  <td>
                    <span style={{
                      fontWeight: 700, fontSize: '15px',
                      color: a.overall_score >= 75 ? '#22c55e' : a.overall_score >= 60 ? '#f59e0b' : a.overall_score >= 40 ? '#f97316' : '#ef4444',
                    }}>
                      {a.overall_score}<span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>/100</span>
                    </span>
                  </td>
                  <td><span className={`status-badge risk-${a.risk_level}`}>{a.risk_level}</span></td>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatDate(a.created_at)}</td>
                  <td>
                    {a.demo_mode
                      ? <span style={{ fontSize: '11px', color: '#f59e0b', fontWeight: 600 }}>Demo</span>
                      : <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '12px', color: 'var(--status-pass)' }}>
                          <CheckCircle size={11} /> Live
                        </span>}
                  </td>
                  <td><ChevronRight size={14} color="var(--text-muted)" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
