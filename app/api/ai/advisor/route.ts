import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { askAiAdvisor, PortfolioSummaryItem } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { AiAdvisorRequest, FindingRow, AssessmentRow } from '@/types';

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

    // Rate limit AI queries to 20 per minute per user
    const rateCheck = checkRateLimit(user.id, 20, 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: `Too many AI requests. Please wait ${Math.ceil(rateCheck.resetInMs / 1000)} seconds.` },
        { status: 429 }
      );
    }

    const body: Partial<AiAdvisorRequest> = await request.json();

    const { assessmentId, question } = body;

    if (!question || typeof question !== 'string') {
      return NextResponse.json({ error: 'Question is required.' }, { status: 400 });
    }

    if (question.length > 2000) {
      return NextResponse.json({ error: 'Question is too long (max 2000 characters).' }, { status: 400 });
    }

    const service = getServiceClient();

    // 1. Fetch user's domains to scope assessments
    const { data: userDomains } = await supabase
      .from('domains')
      .select('id, domain')
      .eq('user_id', user.id);

    const domainIds = (userDomains || []).map(d => d.id);
    const domainMap = new Map((userDomains || []).map(d => [d.id, d.domain]));

    let portfolio: PortfolioSummaryItem[] = [];
    let latestAssessment: AssessmentRow | null = null;
    let latestFindings: FindingRow[] = [];
    let selectedAssessment: AssessmentRow | null = null;
    let selectedFindings: FindingRow[] = [];

    if (domainIds.length > 0) {
      // 2. Fetch all recent user assessments for portfolio overview
      const { data: assessmentsData } = await service
        .from('assessments')
        .select('*')
        .in('domain_id', domainIds)
        .order('created_at', { ascending: false })
        .limit(20);

      const allAssessments = (assessmentsData || []) as AssessmentRow[];

      portfolio = allAssessments.map(a => ({
        id: a.id,
        domain: domainMap.get(a.domain_id) || 'Unknown domain',
        overall_score: a.overall_score,
        risk_level: a.risk_level,
        created_at: a.created_at
      }));

      // 3. Identify latest assessment
      if (allAssessments.length > 0) {
        const rawLatest = allAssessments[0];
        latestAssessment = {
          ...rawLatest,
          domain: domainMap.get(rawLatest.domain_id) || 'Unknown domain'
        };

        const { data: lFindings } = await service
          .from('findings')
          .select('*')
          .eq('assessment_id', rawLatest.id);

        latestFindings = (lFindings || []) as FindingRow[];
      }

      // 4. Identify selected assessment if provided
      if (assessmentId && assessmentId !== 'general' && assessmentId !== 'latest') {
        const rawSelected = allAssessments.find(a => a.id === assessmentId);
        if (rawSelected) {
          selectedAssessment = {
            ...rawSelected,
            domain: domainMap.get(rawSelected.domain_id) || 'Unknown domain'
          };
          const { data: sFindings } = await service
            .from('findings')
            .select('*')
            .eq('assessment_id', rawSelected.id);

          selectedFindings = (sFindings || []) as FindingRow[];
        }
      }
    }

    // 5. Ask Gemini with full context (Portfolio + Latest + Selected + Doubts)
    const answer = await askAiAdvisor(
      question,
      selectedAssessment,
      selectedFindings,
      latestAssessment,
      latestFindings,
      portfolio
    );

    // 6. Log AI report if tied to a specific assessment
    const targetAssessmentId = selectedAssessment?.id || latestAssessment?.id;
    if (targetAssessmentId) {
      try {
        await service.from('ai_reports').upsert({
          assessment_id: targetAssessmentId,
          summary: answer.slice(0, 2000),
          risk_analysis: '',
          recommendations: '',
        }, { onConflict: 'assessment_id' });
      } catch (e) {
        console.error('Failed to log ai_report:', e);
      }
    }

    return NextResponse.json({
      answer,
      latestAssessment: latestAssessment ? {
        id: latestAssessment.id,
        domain: latestAssessment.domain,
        overall_score: latestAssessment.overall_score,
        risk_level: latestAssessment.risk_level,
        created_at: latestAssessment.created_at
      } : null,
      portfolioCount: portfolio.length
    });
  } catch (error) {
    console.error('AI advisor error:', error);
    const message = error instanceof Error ? error.message : 'AI Assistant request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
