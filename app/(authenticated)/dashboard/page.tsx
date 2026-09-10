'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  RadialBarChart,
  RadialBar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Shield,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  ScanLine,
  ChevronRight,
  Loader2,
  Zap,
  ArrowRight,
} from 'lucide-react';

interface Assessment {
  id: string;
  domain: string;
  overall_score: number;
  risk_level: string;
  status: string;
  demo_mode: boolean;
  created_at: string;
}

interface CheckSummary {
  label: string;
  status: string;
  score: number;
  maxScore: number;
}

interface AssessmentDetail {
  assessment: {
    id: string;
    domain: string;
    overall_score: number;
    risk_level: string;
    demo_mode: boolean;
    completed_at: string;
  };
  checks: Array<{
    check_type: string;
    status: string;
    score: number;
    max_score: number;
  }>;
  findings: Array<{ severity: string }>;
}

const SEVERITY_COLORS = {
  CRITICAL: '#ef4444',
  HIGH: '#f97316',
  MEDIUM: '#f59e0b',
  LOW: '#22c55e',
  INFO: '#6b7280',
};

const CHECK_LABELS: Record<string, string> = {
  spf: 'SPF', dkim: 'DKIM', dmarc: 'DMARC',
  tls: 'TLS', mtaSts: 'MTA-STS', tlsRpt: 'TLS-RPT', dnssec: 'DNSSEC',
};

function ScoreGauge({ score, riskLevel }: { score: number; riskLevel: string }) {
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setDisplayScore((prev) => {
        if (prev >= score) { clearInterval(timer); return score; }
        return Math.min(prev + 2, score);
      });
    }, 20);
    return () => clearInterval(timer);
  }, [score]);

  const scoreColor =
    score >= 90 ? '#10b981' : score >= 75 ? '#22c55e' :
    score >= 60 ? '#f59e0b' : score >= 40 ? '#f97316' : '#ef4444';

  const gaugeData = [
    { value: displayScore, fill: scoreColor },
    { value: 100 - displayScore, fill: 'rgba(255,255,255,0.05)' },
  ];

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <RadialBarChart width={200} height={200} cx={100} cy={100}
        innerRadius={72} outerRadius={96} startAngle={225} endAngle={-45}
        data={gaugeData} style={{ margin: '-20px' }}>
        <RadialBar dataKey="value" cornerRadius={6} background={false} />
      </RadialBarChart>
      <div style={{ position: 'absolute', textAlign: 'center', pointerEvents: 'none' }}>
        <div style={{ fontSize: '42px', fontWeight: 800, lineHeight: 1, color: scoreColor }}>{displayScore}</div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>/ 100</div>
        <span className={`status-badge risk-${riskLevel}`} style={{ marginTop: '6px', fontSize: '10px', display: 'inline-flex' }}>
          {riskLevel}
        </span>
      </div>
    </div>
  );
}

function CheckCard({ label, status, score, maxScore }: CheckSummary) {
  const color =
    status === 'PASS' ? 'var(--status-pass)' : status === 'WARNING' ? 'var(--status-warning)' :
    status === 'FAIL' ? 'var(--status-fail)' : status === 'MISSING' ? 'var(--status-missing)' : 'var(--status-inconclusive)';

  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>{label}</span>
        <span className={`status-badge status-${status}`} style={{ fontSize: '9px', padding: '2px 7px' }}>{status}</span>
      </div>
      <div style={{ height: '4px', background: 'rgba(255,255,255,0.06)', borderRadius: '9999px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(score / maxScore) * 100}%`, background: color, borderRadius: '9999px', transition: 'width 1s ease' }} />
      </div>
      <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'right' }}>{score}/{maxScore}</div>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso), now = new Date(), diff = now.getTime() - d.getTime();
  if (diff < 3600000) return 'Just now';
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 172800000) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function EmptyState() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', gap: '1rem', textAlign: 'center',
    }}>
      <div style={{
        width: 72, height: 72,
        background: 'rgba(6,182,212,0.08)',
        border: '1px solid rgba(6,182,212,0.15)',
        borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: '0.5rem',
      }}>
        <Shield size={32} color="var(--accent-cyan)" />
      </div>
      <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)' }}>No assessments yet</h2>
      <p style={{ fontSize: '14px', color: 'var(--text-muted)', maxWidth: 420, lineHeight: 1.6 }}>
        Run your first email security assessment to see your security posture score, findings, and AI-powered recommendations here.
      </p>
      <div style={{ display: 'flex', gap: '10px', marginTop: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link href="/scan" className="btn-primary" style={{ textDecoration: 'none' }}>
          <ScanLine size={15} /> Run Real Assessment
        </Link>
        <Link href="/scan?demo=1" className="btn-secondary" style={{ textDecoration: 'none', borderColor: 'rgba(245,158,11,0.4)', color: '#f59e0b' }}>
          Try Demo Mode
        </Link>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [latestDetail, setLatestDetail] = useState<AssessmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchAssessments = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=10');
      const data = await res.json();
      const list: Assessment[] = data.assessments || [];
      setAssessments(list);

      // Fetch detail for the latest completed assessment
      const latest = list.find(a => a.status === 'COMPLETED');
      if (latest) {
        setDetailLoading(true);
        const detailRes = await fetch(`/api/assessments/${latest.id}`);
        if (detailRes.ok) {
          const detail = await detailRes.json();
          setLatestDetail(detail);
        }
        setDetailLoading(false);
      }
    } catch {
      // silently fail — no fake data shown
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAssessments(); }, [fetchAssessments]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader2 size={28} color="var(--accent-cyan)" className="animate-spin-slow" />
      </div>
    );
  }

  if (assessments.length === 0) {
    return <EmptyState />;
  }

  const latest = assessments[0];
  const detail = latestDetail;

  const checks: CheckSummary[] = detail
    ? detail.checks.map(c => ({
        label: CHECK_LABELS[c.check_type] || c.check_type.toUpperCase(),
        status: c.status,
        score: c.score,
        maxScore: c.max_score,
      }))
    : [];

  const findings = detail?.findings || [];
  const findingCounts = {
    CRITICAL: findings.filter(f => f.severity === 'CRITICAL').length,
    HIGH: findings.filter(f => f.severity === 'HIGH').length,
    MEDIUM: findings.filter(f => f.severity === 'MEDIUM').length,
    LOW: findings.filter(f => f.severity === 'LOW').length,
  };

  const pieData = Object.entries(findingCounts)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ name: k, value: v, color: SEVERITY_COLORS[k as keyof typeof SEVERITY_COLORS] }));

  // Score trend from assessment history
  const trendData = [...assessments].reverse().slice(-6).map(a => ({
    date: formatDate(a.created_at),
    score: a.overall_score,
  }));

  return (
    <div style={{ maxWidth: '1400px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '4px' }}>Security Dashboard</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Latest: <span style={{ color: 'var(--accent-cyan)', fontFamily: 'monospace' }}>{latest.domain}</span>
            {latest.demo_mode && <span className="demo-badge" style={{ marginLeft: '8px' }}>Demo Data</span>}
          </p>
        </div>
        <Link href="/scan" className="btn-primary" style={{ textDecoration: 'none' }}>
          <ScanLine size={15} /> New Assessment
        </Link>
      </div>

      {/* Score + Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Security Posture
          </div>
          <ScoreGauge score={latest.overall_score} riskLevel={latest.risk_level} />
          <div style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>{latest.domain}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.75rem', alignContent: 'start' }}>
          {detailLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13 }}>
              <Loader2 size={14} className="animate-spin-slow" /> Loading checks...
            </div>
          ) : checks.length > 0 ? (
            checks.map(c => <CheckCard key={c.label} {...c} />)
          ) : (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No check data available.</div>
          )}
        </div>
      </div>

      {/* Charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Finding counts */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '1rem' }}>
            Findings Breakdown
          </div>
          {findings.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '1rem 0' }}>No findings.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {Object.entries(findingCounts).filter(([, v]) => v > 0).map(([severity, count]) => (
                <div key={severity} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: SEVERITY_COLORS[severity as keyof typeof SEVERITY_COLORS], flexShrink: 0 }} />
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', flex: 1 }}>{severity}</span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: SEVERITY_COLORS[severity as keyof typeof SEVERITY_COLORS] }}>{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pie chart */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            Severity Distribution
          </div>
          {pieData.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 140 }}>
              <CheckCircle size={32} color="var(--status-pass)" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value" strokeWidth={0}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Score trend */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem' }}>
            <TrendingUp size={13} color="var(--accent-cyan)" />
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Score Trend</span>
          </div>
          {trendData.length < 2 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 120, fontSize: 12, color: 'var(--text-muted)' }}>
              Run more assessments to see trend
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={120}>
              <LineChart data={trendData} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8, fontSize: 12 }} />
                <Line type="monotone" dataKey="score" stroke="var(--accent-cyan)" strokeWidth={2} dot={{ fill: 'var(--accent-cyan)', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent assessments table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: '14px', fontWeight: 700 }}>Recent Assessments</span>
          </div>
          <Link href="/assessments" style={{ fontSize: '12px', color: 'var(--accent-cyan)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '3px' }}>
            View all <ChevronRight size={13} />
          </Link>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>DOMAIN</th>
              <th>SCORE</th>
              <th>RISK LEVEL</th>
              <th>DATE</th>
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
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace', fontSize: '13px' }}>{a.domain}</span>
                    {a.demo_mode && <span className="demo-badge">Demo</span>}
                  </div>
                </td>
                <td>
                  <span style={{ fontWeight: 700, color: a.overall_score >= 75 ? '#22c55e' : a.overall_score >= 60 ? '#f59e0b' : a.overall_score >= 40 ? '#f97316' : '#ef4444' }}>
                    {a.overall_score}/100
                  </span>
                </td>
                <td><span className={`status-badge risk-${a.risk_level}`}>{a.risk_level}</span></td>
                <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatDate(a.created_at)}</td>
                <td>
                  {a.demo_mode
                    ? <span style={{ fontSize: '11px', color: '#f59e0b' }}>Demo</span>
                    : <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '12px', color: 'var(--status-pass)' }}><CheckCircle size={11} /> Live</span>}
                </td>
                <td><ArrowRight size={14} color="var(--text-muted)" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
