import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { runAssessment } from '@/lib/security/assessment';
import { DEMO_ASSESSMENT } from '@/lib/demo/data';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { AssessmentRequest } from '@/types';

// Supabase service role client for server-side writes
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

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate Limiting — Max 15 scans per user per minute
    const rateCheck = checkRateLimit(user.id, 15, 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Please wait ${Math.ceil(rateCheck.resetInMs / 1000)} seconds before running another scan.` },
        { status: 429 }
      );
    }

    const body: AssessmentRequest = await request.json();

    const { domain, dkimSelector, demoMode } = body;

    if (!domain || typeof domain !== 'string') {
      return NextResponse.json({ error: 'Please enter a valid domain.' }, { status: 400 });
    }

    // Basic domain format validation
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
    if (!domainRegex.test(domain.trim()) && !demoMode) {
      return NextResponse.json(
        { error: 'Please enter a valid domain (e.g. example.com).' },
        { status: 400 }
      );
    }

    // Demo mode — return deterministic sample data
    if (demoMode) {
      const service = getServiceClient();

      // Get or create domain record
      let domainId: string;
      const cleanDomain = 'demo.securemailscope.local';

      const { data: existingDomain } = await service
        .from('domains')
        .select('id')
        .eq('user_id', user.id)
        .eq('domain', cleanDomain)
        .single();

      if (existingDomain) {
        domainId = existingDomain.id;
      } else {
        const { data: newDomain, error: domainError } = await service
          .from('domains')
          .insert({ user_id: user.id, domain: cleanDomain })
          .select('id')
          .single();
        if (domainError) throw domainError;
        domainId = newDomain.id;
      }

      // Create assessment
      const { data: assessment, error: assessmentError } = await service
        .from('assessments')
        .insert({
          domain_id: domainId,
          overall_score: DEMO_ASSESSMENT.score,
          risk_level: DEMO_ASSESSMENT.riskLevel,
          status: 'COMPLETED',
          demo_mode: true,
          completed_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (assessmentError) throw assessmentError;

      // Insert check results
      const checkTypes = ['spf', 'dkim', 'dmarc', 'tls', 'mtaSts', 'tlsRpt', 'dnssec'] as const;
      for (const checkType of checkTypes) {
        const check = DEMO_ASSESSMENT.checks[checkType];
        await service.from('assessment_checks').insert({
          assessment_id: assessment.id,
          check_type: checkType,
          status: check.status,
          score: check.score,
          max_score: check.maxScore,
          details: check.details,
          technical_details: check.technicalDetails,
          recommendation: check.recommendation,
          raw_result: check.rawRecord || null,
        });
      }

      // Insert findings
      for (const finding of DEMO_ASSESSMENT.findings) {
        await service.from('findings').insert({
          assessment_id: assessment.id,
          severity: finding.severity,
          category: finding.category,
          title: finding.title,
          description: finding.description,
          technical_details: finding.technicalDetails,
          risk: finding.risk,
          recommendation: finding.recommendation,
          status: 'OPEN',
        });
      }

      return NextResponse.json({
        id: assessment.id,
        ...DEMO_ASSESSMENT,
        demoMode: true,
      });
    }

    // Real assessment
    const cleanDomain = domain.trim().toLowerCase();
    const result = await runAssessment(cleanDomain, dkimSelector);

    const service = getServiceClient();

    // Get or create domain record
    let domainId: string;
    const { data: existingDomain } = await service
      .from('domains')
      .select('id')
      .eq('user_id', user.id)
      .eq('domain', cleanDomain)
      .single();

    if (existingDomain) {
      domainId = existingDomain.id;
    } else {
      const { data: newDomain, error: domainError } = await service
        .from('domains')
        .insert({ user_id: user.id, domain: cleanDomain })
        .select('id')
        .single();
      if (domainError) throw domainError;
      domainId = newDomain.id;
    }

    // Create assessment record
    const { data: assessment, error: assessmentError } = await service
      .from('assessments')
      .insert({
        domain_id: domainId,
        overall_score: result.score,
        risk_level: result.riskLevel,
        status: 'COMPLETED',
        demo_mode: false,
        completed_at: result.completedAt,
      })
      .select('id')
      .single();

    if (assessmentError) throw assessmentError;

    // Insert check results
    const checkTypes = ['spf', 'dkim', 'dmarc', 'tls', 'mtaSts', 'tlsRpt', 'dnssec'] as const;
    for (const checkType of checkTypes) {
      const check = result.checks[checkType];
      await service.from('assessment_checks').insert({
        assessment_id: assessment.id,
        check_type: checkType,
        status: check.status,
        score: check.score,
        max_score: check.maxScore,
        details: check.details,
        technical_details: check.technicalDetails,
        recommendation: check.recommendation,
        raw_result: check.rawRecord || null,
      });
    }

    // Insert findings
    for (const finding of result.findings) {
      await service.from('findings').insert({
        assessment_id: assessment.id,
        severity: finding.severity,
        category: finding.category,
        title: finding.title,
        description: finding.description,
        technical_details: finding.technicalDetails,
        risk: finding.risk,
        recommendation: finding.recommendation,
        status: 'OPEN',
      });
    }

    return NextResponse.json({ id: assessment.id, ...result });
  } catch (error) {
    console.error('Assessment error:', error);
    const message = error instanceof Error ? error.message : 'Assessment failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const { data, error } = await supabase
      .from('assessments')
      .select(`
        id,
        overall_score,
        risk_level,
        status,
        demo_mode,
        created_at,
        completed_at,
        domains!inner(domain, user_id)
      `)
      .eq('domains.user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    const assessments = (data || []).map((a) => ({
      ...a,
      domain: Array.isArray(a.domains) ? a.domains[0]?.domain : (a.domains as { domain: string })?.domain,
    }));

    return NextResponse.json({ assessments });
  } catch (error) {
    console.error('Get assessments error:', error);
    return NextResponse.json({ error: 'Failed to fetch assessments' }, { status: 500 });
  }
}
