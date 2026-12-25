import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveTeamLeader } from '@/lib/tl-resolver';
import { renderJmsPdf } from '@/lib/jms-pdf';

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { leaderFullName, leaderSignatureBase64 } = await resolveTeamLeader(
      supabase,
      user,
      data
    );

    const pdfBytes = await renderJmsPdf(data, leaderFullName, leaderSignatureBase64);

    const rawName = (data.namaLengkap || 'Pelanggan')
      .toString()
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_');

    return new NextResponse(pdfBytes as any, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Form_JMS_${rawName}.pdf"`,
      },
    });
  } catch (error: any) {
    console.error('Error generating Form JMS:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', details: error.message },
      { status: 500 }
    );
  }
}
