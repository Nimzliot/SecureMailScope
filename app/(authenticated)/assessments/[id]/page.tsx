'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Shield,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  Bot,
  FileText,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';
import { DEMO_ASSESSMENT } from '@/lib/demo/data';

interface AssessmentData {
  assessment: {
    id: string;
    domain: string;
    overall_score: number;
    risk_level: string;
    status: string;
    demo_mode: boolean;
    created_at: string;
    completed_at: string;
  };
  checks: Array<{
    id: string;
    check_type: string;
    status: string;
    score: number;
    max_score: number;
    details: string;
    technical_details: string;
    recommendation: string;
    raw_result: string | null;
  }>;
  findings: Array<{
    id: string;
    severity: string;
    category: string;
    title: string;
    description: string;
    technical_details: string;
    risk: string;
    recommendation: string;
    status: string;
  }>;
  aiReport: {
    id: string;
    summary: string;
  } | null;
}

function CheckStatusIcon({ status }: { status: string }) {
  if (status === 'PASS') return <CheckCircle size={16} color="var(--status-pass)" />;
  if (status === 'WARNING') return <AlertTriangle size={16} color="var(--status-warning)" />;
  if (status === 'FAIL') return <XCircle size={16} color="var(--status-fail)" />;
  if (status === 'MISSING') return <XCircle size={16} color="var(--status-missing)" />;
  return <Clock size={16} color="var(--status-inconclusive)" />;
}

const CHECK_LABELS: Record<string, string> = {
  spf: 'SPF',
  dkim: 'DKIM',
  dmarc: 'DMARC',
  tls: 'TLS',
  mtaSts: 'MTA-STS',
  tlsRpt: 'TLS-RPT',
  dnssec: 'DNSSEC',
};

function FindingCard({ finding }: { finding: AssessmentData['findings'][0] }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="finding-card" style={{ marginBottom: '8px' }}>
      <div className="finding-card-header" onClick={() => setExpanded(!expanded)}>
        <div>
          <span className={`status-badge severity-${finding.severity}`} style={{ fontSize: '9px', marginBottom: '4px' }}>
            {finding.severity}
          </span>
          <span style={{ marginLeft: '8px', fontSize: '11px', color: 'var(--text-muted)' }}>
            {finding.category}
          </span>
        </div>
        <div style={{ flex: 1, minWidth: 0, marginLeft: '8px' }}>
          <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--text-primary)' }}>
            {finding.title}
          </div>
          {!expanded && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {finding.description}
            </div>
          )}
        </div>
        {expanded ? <ChevronUp size={15} color="var(--text-muted)" /> : <ChevronDown size={15} color="var(--text-muted)" />}
      </div>

      {expanded && (
        <div className="finding-card-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '4px' }}>
                Description
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {finding.description}
              </p>
            </div>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '4px' }}>
                Risk
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {finding.risk}
              </p>
            </div>
          </div>
          {finding.technical_details && (
            <div style={{ marginTop: '1rem' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '4px' }}>
                Technical Details
              </div>
              <pre style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                padding: '10px',
                fontSize: '12px',
                color: 'var(--accent-cyan)',
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
                {finding.technical_details}
              </pre>
            </div>
          )}
          <div style={{ marginTop: '1rem', padding: '10px 12px', background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)', borderRadius: '6px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Recommendation
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {finding.recommendation}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssessmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<AssessmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    // Check if this is a demo ID
    if (id?.startsWith('demo-')) {
      // Serve demo data
      const demoChecks = Object.entries(DEMO_ASSESSMENT.checks).map(([key, check]) => ({
        id: `demo-check-${key}`,
        check_type: key,
        status: check.status,
        score: check.score,
        max_score: check.maxScore,
        details: check.details,
        technical_details: check.technicalDetails,
        recommendation: check.recommendation,
        raw_result: check.rawRecord || null,
      }));

      setData({
        assessment: {
          id: id,
          domain: DEMO_ASSESSMENT.domain,
          overall_score: DEMO_ASSESSMENT.score,
          risk_level: DEMO_ASSESSMENT.riskLevel,
          status: 'COMPLETED',
          demo_mode: true,
          created_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        },
        checks: demoChecks,
        findings: DEMO_ASSESSMENT.findings.map((f, i) => ({
          id: `demo-finding-${i}`,
          ...f,
          technical_details: f.technicalDetails,
          status: f.status,
        })),
        aiReport: null,
      });
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/assessments/${id}`);
      if (!res.ok) { setError('Assessment not found.'); setLoading(false); return; }
      const result = await res.json();
      setData(result);
    } catch {
      setError('Failed to load assessment.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
        <Loader2 size={28} color="var(--accent-cyan)" className="animate-spin-slow" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <p style={{ color: 'var(--text-muted)' }}>{error || 'Assessment not found.'}</p>
      </div>
    );
  }

  const { assessment, checks, findings, aiReport } = data;
  const scoreColor =
    assessment.overall_score >= 90 ? '#10b981' :
    assessment.overall_score >= 75 ? '#22c55e' :
    assessment.overall_score >= 60 ? '#f59e0b' :
    assessment.overall_score >= 40 ? '#f97316' : '#ef4444';

  const gaugeData = [
    { value: assessment.overall_score, fill: scoreColor },
    { value: 100 - assessment.overall_score, fill: 'rgba(255,255,255,0.04)' },
  ];

  return (
    <div style={{ maxWidth: '1100px' }}>
      {/* Back + header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '2rem' }}>
        <button
          onClick={() => router.back()}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px' }}
        >
          <ArrowLeft size={14} /> Back
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 800 }}>
              {assessment.domain}
            </h1>
            {assessment.demo_mode && <span className="demo-badge">Demo Data</span>}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Assessment completed {new Date(assessment.completed_at).toLocaleString()}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => router.push(`/ai-advisor?assessmentId=${assessment.id}`)}
            className="btn-secondary"
            style={{ fontSize: '13px', padding: '8px 14px' }}
          >
            <Bot size={14} /> AI Advisor
          </button>
          <button
            onClick={() => router.push(`/reports?assessmentId=${assessment.id}`)}
            className="btn-secondary"
            style={{ fontSize: '13px', padding: '8px 14px' }}
          >
            <FileText size={14} /> Report
          </button>
        </div>
      </div>

      {/* Score + summary */}
      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Security Score
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <RadialBarChart width={170} height={170} cx={85} cy={85} innerRadius={60} outerRadius={80} startAngle={225} endAngle={-45} data={gaugeData} style={{ margin: '-16px' }}>
              <RadialBar dataKey="value" cornerRadius={5} background={false} />
            </RadialBarChart>
            <div style={{ position: 'absolute', textAlign: 'center' }}>
              <div style={{ fontSize: '36px', fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{assessment.overall_score}</div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>/ 100</div>
            </div>
          </div>
          <span className={`status-badge risk-${assessment.risk_level}`}>{assessment.risk_level}</span>
        </div>

        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '1rem' }}>
            Security Controls
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
            {checks.map(check => (
              <div key={check.id} style={{
                padding: '10px 12px',
                background: 'var(--bg-secondary)',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {CHECK_LABELS[check.check_type] || check.check_type.toUpperCase()}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckStatusIcon status={check.status} />
                    <span className={`status-badge status-${check.status}`} style={{ fontSize: '9px', padding: '1px 6px' }}>{check.status}</span>
                  </div>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Score: {check.score}/{check.max_score}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Check details */}
      <div className="card" style={{ marginBottom: '1.5rem', overflow: 'hidden' }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: '14px', fontWeight: 700 }}>Check Details</span>
          </div>
        </div>
        <div style={{ padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {checks.map(check => (
            <CheckDetailRow key={check.id} check={check} />
          ))}
        </div>
      </div>

      {/* Findings */}
      {findings.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem', overflow: 'hidden' }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={15} color="#f59e0b" />
              <span style={{ fontSize: '14px', fontWeight: 700 }}>Security Findings</span>
              <span style={{
                padding: '2px 8px',
                background: 'rgba(245,158,11,0.1)',
                border: '1px solid rgba(245,158,11,0.25)',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#f59e0b',
              }}>{findings.length}</span>
            </div>
          </div>
          <div style={{ padding: '1rem 1.5rem' }}>
            {findings.map(f => <FindingCard key={f.id} finding={f} />)}
          </div>
        </div>
      )}

      {/* AI Report summary if exists */}
      {aiReport?.summary && (
        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
            <Bot size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: '14px', fontWeight: 700 }}>AI Security Advisor Summary</span>
          </div>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
            {aiReport.summary}
          </p>
        </div>
      )}
    </div>
  );
}

function CheckDetailRow({ check }: { check: AssessmentData['checks'][0] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{ borderRadius: '8px', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
      <div
        onClick={() => setExpanded(!expanded)}
        style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', cursor: 'pointer', background: 'var(--bg-secondary)' }}
      >
        <CheckStatusIcon status={check.status} />
        <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)', flex: 1 }}>
          {CHECK_LABELS[check.check_type] || check.check_type.toUpperCase()}
        </span>
        <span className={`status-badge status-${check.status}`} style={{ fontSize: '9px' }}>{check.status}</span>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{check.score}/{check.max_score}</span>
        {expanded ? <ChevronUp size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
      </div>
      {expanded && (
        <div style={{ padding: '12px 14px', background: 'var(--bg-card)', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{check.details}</p>
          {check.raw_result && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>DNS Record</div>
              <pre style={{ background: 'var(--bg-secondary)', padding: '8px', borderRadius: '6px', fontSize: '12px', color: 'var(--accent-cyan)', overflow: 'auto', whiteSpace: 'pre-wrap' }}>
                {check.raw_result}
              </pre>
            </div>
          )}
          <div style={{ padding: '8px 12px', background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)', borderRadius: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--accent-cyan)' }}>Recommendation: </strong>{check.recommendation}
          </div>
        </div>
      )}
    </div>
  );
}
