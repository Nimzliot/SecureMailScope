import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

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

    const { assessmentId } = await request.json();
    if (!assessmentId) {
      return NextResponse.json({ error: 'assessmentId is required' }, { status: 400 });
    }

    const service = getServiceClient();
    const { data: report, error } = await service
      .from('reports')
      .insert({
        assessment_id: assessmentId,
        file_url: `/reports?assessmentId=${assessmentId}`
      })
      .select('*')
      .single();

    if (error) throw error;

    return NextResponse.json({ report });
  } catch (error) {
    console.error('Save report error:', error);
    return NextResponse.json({ error: 'Failed to log report' }, { status: 500 });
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
    const assessmentId = searchParams.get('assessmentId');

    const service = getServiceClient();
    let query = service.from('reports').select('*');

    if (assessmentId) {
      query = query.eq('assessment_id', assessmentId);
    }

    const { data: reports, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;

    return NextResponse.json({ reports });
  } catch (error) {
    console.error('Get reports error:', error);
    return NextResponse.json({ error: 'Failed to fetch reports' }, { status: 500 });
  }
}
