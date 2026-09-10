'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  FileText,
  Download,
  Printer,
  Shield,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Loader2,
  Sparkles,
  Mail,
  Check
} from 'lucide-react';
import { DEMO_ASSESSMENT } from '@/lib/demo/data';
import { downloadReportAsPdf, generateNativePdfReport } from '@/lib/reports/pdfGenerator';


const CHECK_LABELS: Record<string, string> = {
  spf: 'SPF — Sender Policy Framework',
  dkim: 'DKIM — DomainKeys Identified Mail',
  dmarc: 'DMARC — Domain-based Message Authentication',
  tls: 'TLS — Transport Layer Security',
  mtaSts: 'MTA-STS — Mail Transfer Agent Strict Transport Security',
  tlsRpt: 'TLS-RPT — SMTP TLS Reporting',
  dnssec: 'DNSSEC — DNS Security Extensions',
};

function StatusIcon({ status }: { status: string }) {
  if (status === 'PASS') return <CheckCircle size={14} color="var(--status-pass)" />;
  if (status === 'WARNING') return <AlertTriangle size={14} color="var(--status-warning)" />;
  if (status === 'FAIL') return <XCircle size={14} color="var(--status-fail)" />;
  if (status === 'MISSING') return <XCircle size={14} color="var(--status-missing)" />;
  return <Clock size={14} color="var(--status-inconclusive)" />;
}

function ReportContent() {
  const searchParams = useSearchParams();
  const assessmentIdParam = searchParams.get('assessmentId');
  const [assessments, setAssessments] = useState<Array<{ id: string; domain: string; overall_score: number }>>([]);
  const [selectedId, setSelectedId] = useState(assessmentIdParam || '');
  const [reportData, setReportData] = useState<{
    assessment: { id: string; domain: string; overall_score: number; risk_level: string; created_at: string; demo_mode: boolean };
    checks: Array<{ check_type: string; status: string; score: number; max_score: number; details: string; recommendation: string }>;
    findings: Array<{ severity: string; category: string; title: string; description: string; recommendation: string }>;
    aiReport: { summary: string } | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const fetchAssessments = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=20');
      const data = await res.json();
      setAssessments(data.assessments || []);
      if (!selectedId && data.assessments?.length > 0) {
        setSelectedId(data.assessments[0].id);
      }
    } catch {
      setAssessments([]);
    }
  }, [selectedId]);

  useEffect(() => { fetchAssessments(); }, [fetchAssessments]);

  const fetchReport = useCallback(async (id: string) => {
    if (!id) return;
    if (id.startsWith('demo-')) {
      setReportData({
        assessment: {
          id,
          domain: DEMO_ASSESSMENT.domain,
          overall_score: DEMO_ASSESSMENT.score,
          risk_level: DEMO_ASSESSMENT.riskLevel,
          created_at: new Date().toISOString(),
          demo_mode: true,
        },
        checks: Object.entries(DEMO_ASSESSMENT.checks).map(([key, check]) => ({
          check_type: key,
          status: check.status,
          score: check.score,
          max_score: check.maxScore,
          details: check.details,
          recommendation: check.recommendation,
        })),
        findings: DEMO_ASSESSMENT.findings.map(f => ({
          severity: f.severity,
          category: f.category,
          title: f.title,
          description: f.description,
          recommendation: f.recommendation,
        })),
        aiReport: null,
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/assessments/${id}`);
      if (res.ok) {
        const data = await res.json();
        setReportData({
          assessment: { ...data.assessment },
          checks: data.checks,
          findings: data.findings.map((f: { severity: string; category: string; title: string; description: string; recommendation: string }) => ({
            severity: f.severity,
            category: f.category,
            title: f.title,
            description: f.description,
            recommendation: f.recommendation,
          })),
          aiReport: data.aiReport,
        });
      }
    } catch {
      //
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) fetchReport(selectedId);
  }, [selectedId, fetchReport]);

  const handlePrint = () => window.print();

  const handleDownloadPdf = async () => {
    if (!reportData) return;
    setDownloadingPdf(true);
    try {
      const cleanDomain = reportData.assessment.domain.replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `SecureMailScope_Report_${cleanDomain}.pdf`;

      // Log report generation in Supabase DB reports table
      if (selectedId && !selectedId.startsWith('demo-')) {
        fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assessmentId: selectedId })
        }).catch(() => {});
      }

      // Generate & save PDF directly in browser
      generateNativePdfReport(reportData, filename);
    } catch (e) {
      console.error('PDF generation error:', e);
      alert('Failed to generate PDF. Falling back to print.');
      window.print();
    } finally {
      setTimeout(() => setDownloadingPdf(false), 500);
    }
  };

  const handleEmailReport = async () => {
    if (!selectedId) return;
    setSendingEmail(true);
    setEmailSent(false);

    try {
      const res = await fetch('/api/reports/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessmentId: selectedId })
      });

      const data = await res.json();
      if (res.ok) {
        setEmailSent(true);
        setTimeout(() => setEmailSent(false), 4000);
      } else {
        alert(data.error || 'Failed to email report');
      }
    } catch {
      alert('Network error emailing report');
    } finally {
      setSendingEmail(false);
    }
  };






  if (!reportData) {
    return (
      <div style={{ maxWidth: '900px' }}>
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <FileText size={20} color="var(--accent-cyan)" />
            <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Security Reports</h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Generate and download professional security assessment reports as PDF.</p>
        </div>
        <div className="card" style={{ padding: '1.5rem' }}>
          <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Select Assessment
          </label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="input-field"
          >
            <option value="">Choose assessment...</option>
            {assessments.map(a => (
              <option key={a.id} value={a.id}>{a.domain} — {a.overall_score}/100</option>
            ))}
          </select>
          {loading && (
            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
              <Loader2 size={20} color="var(--accent-cyan)" className="animate-spin-slow" />
            </div>
          )}
        </div>
      </div>
    );
  }

  const { assessment, checks, findings, aiReport } = reportData;
  const scoreColor =
    assessment.overall_score >= 90 ? '#10b981' :
    assessment.overall_score >= 75 ? '#22c55e' :
    assessment.overall_score >= 60 ? '#f59e0b' :
    assessment.overall_score >= 40 ? '#f97316' : '#ef4444';

  return (
    <div style={{ maxWidth: '920px' }}>
      {/* Controls Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }} className="no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <FileText size={22} color="var(--accent-cyan)" />
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0 }}>Security Assessment Report</h1>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Generated for {assessment.domain}</span>
          </div>
          {assessment.demo_mode && <span className="demo-badge">Demo Data</span>}
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="input-field"
            style={{ width: 'auto', fontSize: '12px', padding: '8px 12px' }}
          >
            {assessments.map(a => (
              <option key={a.id} value={a.id}>{a.domain} ({a.overall_score}/100)</option>
            ))}
          </select>

          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="btn-primary"
            style={{
              padding: '8px 16px',
              fontSize: '13px',
              background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {downloadingPdf ? <Loader2 size={14} className="animate-spin-slow" /> : <Download size={14} />}
            {downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}
          </button>

          <button
            onClick={handleEmailReport}
            disabled={sendingEmail}
            className="btn-secondary"
            style={{
              padding: '8px 14px',
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: emailSent ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 41, 59, 0.8)',
              borderColor: emailSent ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.1)',
              color: emailSent ? '#34d399' : '#f8fafc',
            }}
          >
            {sendingEmail ? <Loader2 size={14} className="animate-spin-slow" /> : emailSent ? <Check size={14} /> : <Mail size={14} />}
            {sendingEmail ? 'Sending Email...' : emailSent ? 'Emailed to You!' : 'Email Report to Me'}
          </button>

          <button
            onClick={handlePrint}
            style={{
              padding: '8px 14px',
              fontSize: '13px',
              background: 'rgba(30, 41, 59, 0.8)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              color: '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Printer size={14} /> Print
          </button>

        </div>
      </div>

      {/* Report Document */}
      <div className="card" style={{ padding: '2.5rem', background: '#0f172a', border: '1px solid rgba(124, 58, 237, 0.2)' }} id="report-document">
        {/* Report Header */}
        <div style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.1)', paddingBottom: '1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: 44, height: 44,
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(124, 58, 237, 0.4)'
              }}>
                <Shield size={22} color="#fff" />
              </div>
              <div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#f8fafc' }}>SecureMailScope</div>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>AI-Assisted Cryptographic Security Posture Report</div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span style={{
                padding: '4px 12px',
                background: 'rgba(124, 58, 237, 0.2)',
                border: '1px solid rgba(124, 58, 237, 0.4)',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#c4b5fd'
              }}>
                OFFICIAL SECURITY AUDIT
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginTop: '1.25rem', padding: '1rem', background: 'rgba(30, 41, 59, 0.5)', borderRadius: '10px' }}>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Target Domain</div>
              <div style={{ fontSize: '14px', fontWeight: 800, fontFamily: 'monospace', color: '#38bdf8' }}>{assessment.domain}</div>
            </div>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Audit Timestamp</div>
              <div style={{ fontSize: '13px', color: '#f8fafc' }}>{new Date(assessment.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
            </div>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Risk Assessment</div>
              <span className={`status-badge risk-${assessment.risk_level}`}>{assessment.risk_level}</span>
            </div>
          </div>
        </div>

        {/* Executive Summary */}
        <div style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px', color: '#f8fafc' }}>
            <Shield size={16} color="#38bdf8" /> Executive Summary
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', padding: '1.25rem', background: 'rgba(30, 41, 59, 0.6)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div style={{ fontSize: '48px', fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{assessment.overall_score}</div>
              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>/ 100 OVERALL SCORE</div>
            </div>
            <p style={{ fontSize: '13.5px', color: '#cbd5e1', lineHeight: 1.7, flex: 1, margin: 0 }}>
              The email security assessment for <strong style={{ color: '#f8fafc' }}>{assessment.domain}</strong> yielded an
              overall security score of <strong style={{ color: scoreColor }}>{assessment.overall_score}/100</strong> with an evaluated risk
              level of <strong style={{ color: scoreColor }}>{assessment.risk_level}</strong>.
              {findings.filter(f => f.severity === 'CRITICAL' || f.severity === 'HIGH').length > 0
                ? ` ${findings.filter(f => f.severity === 'CRITICAL' || f.severity === 'HIGH').length} high-priority finding(s) require immediate remediation.`
                : ' No critical security vulnerabilities were detected.'}
            </p>
          </div>
        </div>

        {/* Security Controls Breakdown */}
        <div style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '1rem', color: '#f8fafc' }}>Security Controls Breakdown (7 Verification Protocols)</h2>
          <table className="data-table" style={{ fontSize: '12px', width: '100%' }}>
            <thead>
              <tr>
                <th>CONTROL PROTOCOL</th>
                <th>STATUS</th>
                <th>SCORE</th>
                <th>AUDIT DETAILS</th>
              </tr>
            </thead>
            <tbody>
              {checks.map(check => (
                <tr key={check.check_type}>
                  <td style={{ fontWeight: 700, color: '#f8fafc' }}>
                    {CHECK_LABELS[check.check_type] || check.check_type.toUpperCase()}
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <StatusIcon status={check.status} />
                      <span className={`status-badge status-${check.status}`} style={{ fontSize: '9px' }}>{check.status}</span>
                    </div>
                  </td>
                  <td style={{ fontWeight: 700, color: '#f8fafc' }}>{check.score}/{check.max_score}</td>
                  <td style={{ color: '#94a3b8', fontSize: '11.5px' }}>{check.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Findings */}
        {findings.length > 0 && (
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '1rem', color: '#f8fafc' }}>Vulnerabilities & Actionable Recommendations</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {findings.map((f, i) => (
                <div key={i} style={{
                  padding: '1rem 1.25rem',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '10px',
                  background: 'rgba(30, 41, 59, 0.5)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <span className={`status-badge severity-${f.severity}`} style={{ fontSize: '9.5px' }}>{f.severity}</span>
                    <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>{f.category}</span>
                    <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#f8fafc' }}>{f.title}</span>
                  </div>
                  <p style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: 1.6, marginBottom: '6px' }}>{f.description}</p>
                  <p style={{ fontSize: '12.5px', color: '#38bdf8', margin: 0 }}>
                    <strong>Recommended Action: </strong>{f.recommendation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Analysis section */}
        {aiReport?.summary && (
          <div style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px', color: '#f8fafc' }}>
              <Sparkles size={16} color="#a78bfa" /> Gemini AI Executive Analysis
            </h2>
            <div style={{ padding: '1.25rem', background: 'rgba(124, 58, 237, 0.08)', border: '1px solid rgba(124, 58, 237, 0.25)', borderRadius: '10px' }}>
              <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: 1.8, whiteSpace: 'pre-wrap', margin: 0 }}>{aiReport.summary}</p>
            </div>
          </div>
        )}

        {/* Document Footer */}
        <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '1.25rem', marginTop: '1.5rem', fontSize: '11px', color: '#64748b', textAlign: 'center' }}>
          Generated by <strong>SecureMailScope Platform</strong> · AI-Assisted Cryptographic Security Posture Assessment
          {assessment.demo_mode && ' · DEMO DATA MODE'}
        </div>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--text-muted)' }}>Loading...</div>}>
      <ReportContent />
    </Suspense>
  );
}
