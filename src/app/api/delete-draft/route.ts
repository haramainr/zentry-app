import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const { id } = data;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    const adminAuth = getSupabaseAdmin();

    if (!profile || profile.role !== 'Developer') {
      const { data: existing } = await adminAuth
        .from('submissions')
        .select('id, sales_id, is_draft')
        .eq('id', id)
        .maybeSingle();

      if (!existing) {
        return NextResponse.json({ success: false, error: 'Data tidak ditemukan.' }, { status: 404 });
      }

      if (existing.sales_id !== user.id || existing.is_draft !== true) {
        return NextResponse.json(
          { success: false, error: 'Forbidden. Sales hanya dapat menghapus draft milik sendiri.' },
          { status: 403 }
        );
      }
    }

    const { error } = await adminAuth
      .from('submissions')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
