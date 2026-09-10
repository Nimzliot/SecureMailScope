import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import jsPDF from 'jspdf';
import { DEMO_ASSESSMENT } from '@/lib/demo/data';
import { FindingRow } from '@/types';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

const CHECK_NAMES: Record<string, string> = {
  spf: 'SPF (Sender Policy Framework)',
  dkim: 'DKIM (DomainKeys Identified Mail)',
  dmarc: 'DMARC (Domain-based Message Authentication)',
  tls: 'TLS (Transport Layer Security)',
  mtaSts: 'MTA-STS (Mail Transfer Agent Strict Transport)',
  tlsRpt: 'TLS-RPT (SMTP TLS Reporting)',
  dnssec: 'DNSSEC (DNS Security Extensions)',
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const assessmentId = searchParams.get('assessmentId');

    if (!assessmentId) {
      return NextResponse.json({ error: 'assessmentId is required' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let domainName = 'demo.securemailscope.local';
    let overallScore = 82;
    let riskLevel = 'HIGH';
    let createdAt = new Date().toISOString();
    let checksList: Array<{ check_type: string; status: string; score: number; max_score: number; details: string }> = [];
    let findingsList: Array<{ severity: string; category: string; title: string; description: string; recommendation: string }> = [];
    let aiSummary = '';

    if (assessmentId.startsWith('demo-')) {
      domainName = DEMO_ASSESSMENT.domain;
      overallScore = DEMO_ASSESSMENT.score;
      riskLevel = DEMO_ASSESSMENT.riskLevel;
      checksList = Object.entries(DEMO_ASSESSMENT.checks).map(([k, v]) => ({
        check_type: k,
        status: v.status,
        score: v.score,
        max_score: v.maxScore,
        details: v.details,
      }));
      findingsList = DEMO_ASSESSMENT.findings.map(f => ({
        severity: f.severity,
        category: f.category,
        title: f.title,
        description: f.description,
        recommendation: f.recommendation,
      }));
    } else {
      const service = getServiceClient();

      // Fetch assessment & domain
      const { data: assessment, error: aErr } = await service
        .from('assessments')
        .select(`
          *,
          domains!inner(domain)
        `)
        .eq('id', assessmentId)
        .single();

      if (aErr || !assessment) {
        return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
      }

      domainName = Array.isArray(assessment.domains)
        ? assessment.domains[0]?.domain
        : (assessment.domains as { domain: string })?.domain || 'unknown';

      overallScore = assessment.overall_score;
      riskLevel = assessment.risk_level;
      createdAt = assessment.created_at;

      // Fetch checks
      const { data: checks } = await service
        .from('assessment_checks')
        .select('*')
        .eq('assessment_id', assessmentId);

      checksList = (checks || []).map(c => ({
        check_type: c.check_type,
        status: c.status,
        score: c.score,
        max_score: c.max_score,
        details: c.details,
      }));

      // Fetch findings
      const { data: findings } = await service
        .from('findings')
        .select('*')
        .eq('assessment_id', assessmentId);

      findingsList = (findings || []).map((f: FindingRow) => ({
        severity: f.severity,
        category: f.category,
        title: f.title,
        description: f.description,
        recommendation: f.recommendation,
      }));

      // Fetch AI report
      const { data: aiReport } = await service
        .from('ai_reports')
        .select('summary')
        .eq('assessment_id', assessmentId)
        .maybeSingle();

      if (aiReport?.summary) {
        aiSummary = aiReport.summary;
      }
    }

    // Generate PDF using jsPDF
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    let y = 15;

    // Header Background
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageWidth, 40, 'F');

    // Title
    pdf.setTextColor(248, 250, 252);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.text('SecureMailScope', 14, 18);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(148, 163, 184);
    pdf.text('AI-Assisted Cryptographic Security Posture Assessment Report', 14, 25);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(167, 139, 250);
    pdf.text('OFFICIAL SECURITY AUDIT', pageWidth - 14, 18, { align: 'right' });

    y = 48;

    // Metadata Box
    pdf.setFillColor(241, 245, 249);
    pdf.rect(14, y, pageWidth - 28, 22, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Target Domain: ${domainName}`, 18, y + 8);
    pdf.text(`Overall Score: ${overallScore}/100`, 18, y + 16);

    pdf.text(`Audit Date: ${new Date(createdAt).toLocaleDateString()}`, 110, y + 8);
    pdf.text(`Risk Level: ${riskLevel}`, 110, y + 16);

    y += 30;

    // Section 1: Executive Summary
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(15, 23, 42);
    pdf.text('1. Executive Summary', 14, y);
    y += 7;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(51, 65, 85);

    const summaryText = `The security assessment for ${domainName} resulted in an overall score of ${overallScore}/100 with an evaluated risk level of ${riskLevel}. A total of ${findingsList.length} vulnerability findings were detected across the 7 security protocols.`;
    const splitSummary = pdf.splitTextToSize(summaryText, pageWidth - 28);
    pdf.text(splitSummary, 14, y);

    y += splitSummary.length * 5 + 8;

    // Section 2: Security Controls Table
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(15, 23, 42);
    pdf.text('2. Security Controls Verification', 14, y);
    y += 7;

    // Table Header
    pdf.setFillColor(30, 41, 59);
    pdf.rect(14, y, pageWidth - 28, 7, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text('Protocol', 18, y + 5);
    pdf.text('Status', 90, y + 5);
    pdf.text('Score', 125, y + 5);
    pdf.text('Details', 150, y + 5);

    y += 7;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);

    checksList.forEach((c, idx) => {
      if (y > 270) { pdf.addPage(); y = 15; }
      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(14, y, pageWidth - 28, 6.5, 'F');
      }

      pdf.setTextColor(15, 23, 42);
      const label = CHECK_NAMES[c.check_type] || c.check_type.toUpperCase();
      pdf.text(label.slice(0, 38), 18, y + 4.5);

      if (c.status === 'PASS') pdf.setTextColor(16, 185, 129);
      else if (c.status === 'WARNING') pdf.setTextColor(245, 158, 11);
      else pdf.setTextColor(239, 68, 68);

      pdf.text(c.status, 90, y + 4.5);

      pdf.setTextColor(15, 23, 42);
      pdf.text(`${c.score}/${c.max_score}`, 125, y + 4.5);
      pdf.text((c.details || '').slice(0, 32), 150, y + 4.5);

      y += 6.5;
    });

    y += 8;

    // Section 3: Findings
    if (findingsList.length > 0) {
      if (y > 230) { pdf.addPage(); y = 15; }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(15, 23, 42);
      pdf.text('3. Security Vulnerabilities & Required Action', 14, y);
      y += 7;

      findingsList.forEach((f) => {
        if (y > 250) { pdf.addPage(); y = 15; }

        pdf.setFillColor(241, 245, 249);
        pdf.rect(14, y, pageWidth - 28, 17, 'F');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        if (f.severity === 'CRITICAL' || f.severity === 'HIGH') pdf.setTextColor(239, 68, 68);
        else pdf.setTextColor(245, 158, 11);

        pdf.text(`[${f.severity}] ${f.title}`, 18, y + 5);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(51, 65, 85);
        pdf.text((f.description || '').slice(0, 105), 18, y + 10);

        pdf.setTextColor(79, 70, 229);
        pdf.text(`Action: ${(f.recommendation || '').slice(0, 105)}`, 18, y + 14.5);

        y += 20;
      });
    }

    // AI Summary Section if present
    if (aiSummary) {
      if (y > 220) { pdf.addPage(); y = 15; }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(124, 58, 237);
      pdf.text('4. Gemini AI Executive Analysis', 14, y);
      y += 7;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);

      const splitAi = pdf.splitTextToSize(aiSummary, pageWidth - 28);
      pdf.text(splitAi, 14, y);
    }

    // Footer on all pages
    const totalPages = pdf.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(148, 163, 184);
      pdf.text(
        `Generated by SecureMailScope Platform · Page ${i} of ${totalPages}`,
        pageWidth / 2,
        290,
        { align: 'center' }
      );
    }

    // Output binary PDF buffer
    const pdfOutput = pdf.output('arraybuffer');
    const pdfBuffer = Buffer.from(pdfOutput);
    const cleanDomainName = domainName.replace(/[^a-zA-Z0-9]/g, '_');
    const safeFilename = `SecureMailScope_Report_${cleanDomainName}.pdf`;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Content-Length': pdfBuffer.length.toString(),
        'Cache-Control': 'no-cache',
      },
    });

  } catch (error) {
    console.error('PDF download route error:', error);
    return NextResponse.json({ error: 'Failed to generate PDF download' }, { status: 500 });
  }
}
