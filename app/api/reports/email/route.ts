import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { DEMO_ASSESSMENT } from '@/lib/demo/data';
import { FindingRow } from '@/types';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return NextResponse.json({ error: 'Unauthorized or missing email' }, { status: 401 });
    }

    const { assessmentId, recipientEmail } = await request.json();
    const targetEmail = recipientEmail || user.email;

    if (!assessmentId) {
      return NextResponse.json({ error: 'assessmentId is required' }, { status: 400 });
    }

    let domainName = 'demo.securemailscope.local';
    let overallScore = 82;
    let riskLevel = 'HIGH';
    let createdAt = new Date().toISOString();
    let findingsCount = 0;

    if (!assessmentId.startsWith('demo-')) {
      const service = getServiceClient();
      const { data: assessment } = await service
        .from('assessments')
        .select(`
          *,
          domains!inner(domain)
        `)
        .eq('id', assessmentId)
        .single();

      if (assessment) {
        domainName = Array.isArray(assessment.domains)
          ? assessment.domains[0]?.domain
          : (assessment.domains as { domain: string })?.domain || 'unknown';
        overallScore = assessment.overall_score;
        riskLevel = assessment.risk_level;
        createdAt = assessment.created_at;

        const { count } = await service
          .from('findings')
          .select('*', { count: 'exact', head: true })
          .eq('assessment_id', assessmentId);
        findingsCount = count || 0;
      }
    } else {
      domainName = DEMO_ASSESSMENT.domain;
      overallScore = DEMO_ASSESSMENT.score;
      riskLevel = DEMO_ASSESSMENT.riskLevel;
      findingsCount = DEMO_ASSESSMENT.findings.length;
    }

    // Build HTML email body
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 30px; border-radius: 12px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #38bdf8; margin: 0;">SecureMailScope Report</h1>
          <p style="color: #94a3b8; font-size: 14px;">Cryptographic Email Security Posture Assessment</p>
        </div>

        <div style="background-color: #1e293b; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 20px;">
          <h2 style="color: #f8fafc; margin-top: 0;">Target Domain: ${domainName}</h2>
          <p><strong>Overall Security Score:</strong> <span style="font-size: 24px; font-weight: bold; color: ${overallScore >= 80 ? '#10b981' : '#f59e0b'};">${overallScore}/100</span></p>
          <p><strong>Evaluated Risk Level:</strong> ${riskLevel}</p>
          <p><strong>Total Vulnerabilities / Findings:</strong> ${findingsCount} issues detected</p>
          <p><strong>Audit Date:</strong> ${new Date(createdAt).toLocaleString()}</p>
        </div>

        <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #334155; font-size: 12px; color: #64748b;">
          This security posture audit was automatically dispatched to ${targetEmail} by SecureMailScope Platform.
        </div>
      </div>
    `;

    // Attempt SMTP dispatch if configured, else log fallback
    const smtpHost = process.env.SMTP_HOST;
    if (smtpHost && process.env.SMTP_USER) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"SecureMailScope" <${process.env.SMTP_USER}>`,
        to: targetEmail,
        subject: `[SecureMailScope Audit] Security Report for ${domainName} (${overallScore}/100)`,
        html: htmlContent,
      });
    } else {
      console.log(`[EMAIL DISPATCH SIMULATION] Security Report for ${domainName} sent to logged-in user: ${targetEmail}`);
    }

    // Persist log in Supabase reports table
    if (!assessmentId.startsWith('demo-')) {
      try {
        const service = getServiceClient();
        await service.from('reports').insert({
          assessment_id: assessmentId,
          file_url: `/reports?assessmentId=${assessmentId}&emailedTo=${encodeURIComponent(targetEmail)}`
        });
      } catch (e) {
        console.error('Failed to insert report log:', e);
      }
    }


    return NextResponse.json({
      success: true,
      recipient: targetEmail,
      message: `Security report for ${domainName} emailed to ${targetEmail}`
    });
  } catch (error) {
    console.error('Email report error:', error);
    const msg = error instanceof Error ? error.message : 'Failed to send email';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
