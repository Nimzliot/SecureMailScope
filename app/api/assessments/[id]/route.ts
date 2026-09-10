import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch assessment (with domain join to verify ownership)
    const { data: assessment, error: assessmentError } = await supabase
      .from('assessments')
      .select(`
        *,
        domains!inner(domain, user_id)
      `)
      .eq('id', id)
      .eq('domains.user_id', user.id)
      .single();

    if (assessmentError || !assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // Fetch checks
    const { data: checks } = await supabase
      .from('assessment_checks')
      .select('*')
      .eq('assessment_id', id);

    // Fetch findings
    const { data: findings } = await supabase
      .from('findings')
      .select('*')
      .eq('assessment_id', id)
      .order('created_at', { ascending: true });

    // Fetch AI report if exists
    const { data: aiReport } = await supabase
      .from('ai_reports')
      .select('*')
      .eq('assessment_id', id)
      .single();

    return NextResponse.json({
      assessment: {
        ...assessment,
        domain: Array.isArray(assessment.domains) 
          ? assessment.domains[0]?.domain 
          : (assessment.domains as { domain: string })?.domain,
      },
      checks: checks || [],
      findings: findings || [],
      aiReport: aiReport || null,
    });
  } catch (error) {
    console.error('Get assessment error:', error);
    return NextResponse.json({ error: 'Failed to fetch assessment' }, { status: 500 });
  }
}
