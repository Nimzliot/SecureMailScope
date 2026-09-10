import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export interface ReportPdfData {
  assessment: {
    domain: string;
    overall_score: number;
    risk_level: string;
    created_at: string;
    demo_mode?: boolean;
  };
  checks: Array<{
    check_type: string;
    status: string;
    score: number;
    max_score: number;
    details: string;
    recommendation: string;
  }>;
  findings: Array<{
    severity: string;
    category: string;
    title: string;
    description: string;
    recommendation: string;
  }>;
  aiReport?: {
    summary: string;
  } | null;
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

export function generateNativePdfReport(data: ReportPdfData, filename: string): void {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210
  let y = 15;

  // Header Banner Background
  pdf.setFillColor(15, 23, 42); // #0f172a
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
  pdf.setFontSize(11);
  pdf.setTextColor(167, 139, 250);
  pdf.text('CONFIDENTIAL AUDIT REPORT', pageWidth - 14, 18, { align: 'right' });

  y = 48;

  // Metadata Box
  pdf.setFillColor(241, 245, 249);
  pdf.rect(14, y, pageWidth - 28, 22, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Domain: ${data.assessment.domain}`, 18, y + 8);
  pdf.text(`Overall Score: ${data.assessment.overall_score}/100`, 18, y + 16);

  pdf.text(`Date: ${new Date(data.assessment.created_at).toLocaleDateString()}`, 110, y + 8);
  pdf.text(`Risk Level: ${data.assessment.risk_level}`, 110, y + 16);

  y += 30;

  // Section 1: Executive Summary
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text('1. Executive Summary', 14, y);
  y += 7;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(51, 65, 85);

  const summaryText = `The security assessment for ${data.assessment.domain} resulted in an overall score of ${data.assessment.overall_score}/100 (${data.assessment.risk_level} risk). ${data.findings.length} findings were identified during the automated 7-protocol verification suite.`;
  const splitSummary = pdf.splitTextToSize(summaryText, pageWidth - 28);
  pdf.text(splitSummary, 14, y);

  y += splitSummary.length * 6 + 6;

  // Section 2: Security Controls Assessment
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text('2. Security Protocol Verification Controls', 14, y);
  y += 8;

  // Table Headers
  pdf.setFillColor(30, 41, 59);
  pdf.rect(14, y, pageWidth - 28, 8, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text('Protocol', 18, y + 5.5);
  pdf.text('Status', 90, y + 5.5);
  pdf.text('Score', 125, y + 5.5);
  pdf.text('Details', 150, y + 5.5);

  y += 8;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);

  data.checks.forEach((check, index) => {
    if (y > 270) {
      pdf.addPage();
      y = 15;
    }

    if (index % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(14, y, pageWidth - 28, 7, 'F');
    }

    pdf.setTextColor(15, 23, 42);
    const label = CHECK_NAMES[check.check_type] || check.check_type.toUpperCase();
    pdf.text(label.slice(0, 38), 18, y + 5);

    // Status color
    if (check.status === 'PASS') pdf.setTextColor(16, 185, 129);
    else if (check.status === 'WARNING') pdf.setTextColor(245, 158, 11);
    else pdf.setTextColor(239, 68, 68);

    pdf.text(check.status, 90, y + 5);

    pdf.setTextColor(15, 23, 42);
    pdf.text(`${check.score}/${check.max_score}`, 125, y + 5);
    pdf.text(check.details.slice(0, 32), 150, y + 5);

    y += 7;
  });

  y += 8;

  // Section 3: Findings & Recommendations
  if (data.findings.length > 0) {
    if (y > 230) {
      pdf.addPage();
      y = 15;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(15, 23, 42);
    pdf.text('3. Security Findings & Required Action', 14, y);
    y += 8;

    data.findings.forEach((f) => {
      if (y > 250) {
        pdf.addPage();
        y = 15;
      }

      pdf.setFillColor(241, 245, 249);
      pdf.rect(14, y, pageWidth - 28, 18, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      if (f.severity === 'CRITICAL' || f.severity === 'HIGH') pdf.setTextColor(239, 68, 68);
      else pdf.setTextColor(245, 158, 11);

      pdf.text(`[${f.severity}] ${f.title}`, 18, y + 5.5);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      pdf.text(f.description.slice(0, 105), 18, y + 10.5);

      pdf.setTextColor(79, 70, 229);
      pdf.text(`Action: ${f.recommendation.slice(0, 105)}`, 18, y + 15.5);

      y += 22;
    });
  }

  // Footer on all pages
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {

    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      `Generated by SecureMailScope · Page ${i} of ${totalPages}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  pdf.save(filename);
}

export async function downloadReportAsPdf(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Report element not found');
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#0f172a',
    windowWidth: 1200
  });

  const imgData = canvas.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = pdfWidth - 20;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 10;

  pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
  heightLeft -= pdfHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight + 10;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;
  }

  pdf.save(filename);
}
