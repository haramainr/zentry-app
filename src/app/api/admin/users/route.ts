import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizeLoginEmail } from "@/lib/auth-identifier";
import { endOfDayWibFromDateStr } from "@/lib/subscription-date";

export async function POST(req: NextRequest) {
  try {
    // Verifikasi bahwa yang akses adalah Manager atau Developer
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
    if (!profile || (profile.role !== 'Developer')) {
      return NextResponse.json({ error: "Forbidden. Developer only." }, { status: 403 });
    }

    const body = await req.json();
    const adminAuth = getSupabaseAdmin();

    const { action } = body;

    if (action === 'CREATE_USER') {
      const { email, password, fullName, role, supervisorId } = body.payload;
      const normalizedEmail = normalizeLoginEmail(String(email || ''));
      if (!normalizedEmail) {
        return NextResponse.json({ error: "Username / Email wajib diisi." }, { status: 400 });
      }
      
      // Bikin user di Auth Supabase
      const { data: authData, error: authError } = await adminAuth.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role: role,
          supervisor_id: supervisorId || null
        }
      });

      if (authError) throw authError;

      // Trigger di DB akan otomatis memasukkan ke tabel users. Tapi kita pastikan supervisor_id masuk.
      if (supervisorId) {
        await adminAuth.from('users').update({ supervisor_id: supervisorId }).eq('id', authData.user.id);
      }

      return NextResponse.json({ success: true, user: authData.user });
    }

    else if (action === 'CREATE_TL_SALES_ACCOUNT') {
      const { tlFullName, tlSignatureBase64, salesEmail, salesPassword, salesFullName } = body.payload;

      if (!tlFullName || !salesEmail || !salesPassword) {
        return NextResponse.json({ error: "Nama TL, Email Sales, dan Password wajib diisi." }, { status: 400 });
      }

      // 1. Cari apakah Leader sudah ada di public.users
      let leaderId: string;
      const { data: existingLeader } = await adminAuth
        .from('users')
        .select('id')
        .eq('full_name', tlFullName.trim())
        .eq('role', 'Leader')
        .maybeSingle();

      if (existingLeader) {
        leaderId = existingLeader.id;
      } else {
        // Buat user Leader di auth.users (trigger DB otomatis membuatkan row di public.users)
        const cleanName = tlFullName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const leaderEmail = `leader_${cleanName}_${Date.now()}@internal.zentry.com`;
        const { data: leaderAuth, error: lAuthErr } = await adminAuth.auth.admin.createUser({
          email: leaderEmail,
          password: crypto.randomUUID(),
          email_confirm: true,
          user_metadata: {
            full_name: tlFullName.trim(),
            role: 'Leader'
          }
        });
        if (lAuthErr) throw lAuthErr;
        leaderId = leaderAuth.user.id;

        // Pastikan nama & status di public.users sesuai
        await adminAuth.from('users').update({
          full_name: tlFullName.trim(),
          role: 'Leader',
          subscription_status: 'Active',
          subscription_end_date: '2028-12-31T23:59:59+07:00'
        }).eq('id', leaderId);
      }

      // 2. Simpan tanda tangan TL jika ada
      if (tlSignatureBase64) {
        const { data: existingSig } = await adminAuth.from('signatures').select('id').eq('user_id', leaderId).maybeSingle();
        if (existingSig) {
          await adminAuth.from('signatures').update({ signature_url: tlSignatureBase64 }).eq('user_id', leaderId);
        } else {
          await adminAuth.from('signatures').insert({ user_id: leaderId, signature_url: tlSignatureBase64 });
        }
      }

      // 3. Buat user Sales di Supabase Auth
      const finalSalesName = salesFullName?.trim() || `Sales ${tlFullName.trim()}`;
      const normalizedSalesEmail = normalizeLoginEmail(String(salesEmail || ''));
      const { data: authData, error: authError } = await adminAuth.auth.admin.createUser({
        email: normalizedSalesEmail,
        password: salesPassword,
        email_confirm: true,
        user_metadata: {
          full_name: finalSalesName,
          role: 'Sales',
          supervisor_id: leaderId
        }
      });

      if (authError) throw authError;

      // 4. Update data sales di public.users (yang otomatis dibuat oleh trigger DB)
      await adminAuth.from('users').update({
        full_name: finalSalesName,
        role: 'Sales',
        supervisor_id: leaderId,
        subscription_status: 'Active',
        subscription_end_date: '2028-12-31T23:59:59+07:00'
      }).eq('id', authData.user.id);

      return NextResponse.json({ success: true, user: authData.user, leaderId });
    }
    
    else if (action === 'UPDATE_USER') {
      const { userId, supervisorId, role, subscriptionStatus, subscriptionEndDate } = body.payload;
      
      // Update public.users
      const { error: dbError } = await adminAuth.from('users').update({ 
        supervisor_id: supervisorId || null,
        role: role,
        subscription_status: subscriptionStatus || 'Active',
        subscription_end_date: subscriptionEndDate ? endOfDayWibFromDateStr(subscriptionEndDate) : null
      }).eq('id', userId);
      
      if (dbError) throw dbError;

      // Update auth metadata
      await adminAuth.auth.admin.updateUserById(userId, {
        user_metadata: { role: role }
      });

      return NextResponse.json({ success: true });
    }

    else if (action === 'RESET_PASSWORD') {
      const { userId, newPassword } = body.payload || {};
      if (!userId || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
        return NextResponse.json(
          { error: "User ID wajib disertakan dan password baru minimal 6 karakter." },
          { status: 400 }
        );
      }

      const { error: authErr } = await adminAuth.auth.admin.updateUserById(userId, {
        password: newPassword.trim(),
      });
      if (authErr) throw authErr;

      return NextResponse.json({ success: true });
    }

    else if (action === 'UPLOAD_SIGNATURE') {
      const { userId, base64 } = body.payload;
      
      // Check if signature exists
      const { data: existing } = await adminAuth.from('signatures').select('id').eq('user_id', userId).single();
      
      let sigError;
      if (existing) {
        const { error } = await adminAuth.from('signatures').update({ signature_url: base64 }).eq('user_id', userId);
        sigError = error;
      } else {
        const { error } = await adminAuth.from('signatures').insert({ user_id: userId, signature_url: base64 });
        sigError = error;
      }

      if (sigError) throw sigError;
      return NextResponse.json({ success: true });
    }

    else if (action === 'DELETE_USER') {
      const { userId } = body.payload;
      if (!userId) {
        return NextResponse.json({ error: "User ID wajib disertakan." }, { status: 400 });
      }

      // Check user info first to see if they have an internal dummy supervisor
      const { data: userToDelete } = await adminAuth.from('users').select('id, supervisor_id').eq('id', userId).single();
      const supervisorId = userToDelete?.supervisor_id;

      // 1. Unlink child users whose supervisor_id is this user
      await adminAuth.from('users').update({ supervisor_id: null }).eq('supervisor_id', userId);

      // 2. Delete signatures
      await adminAuth.from('signatures').delete().eq('user_id', userId);

      // 3. Delete submissions made by this user (submissions.sales_id has a NOT NULL constraint)
      const { error: subErr } = await adminAuth.from('submissions').delete().eq('sales_id', userId);
      if (subErr) {
        console.error("Delete submissions error:", subErr);
        throw new Error("Gagal menghapus submission pengguna: " + subErr.message);
      }

      // 4. Delete from public.users
      const { error: dbErr } = await adminAuth.from('users').delete().eq('id', userId);
      if (dbErr) {
        console.error("Delete public.users error:", dbErr);
        throw new Error("Gagal menghapus user dari database: " + dbErr.message);
      }

      // 5. Delete from Supabase Auth
      const { error: authErr } = await adminAuth.auth.admin.deleteUser(userId);
      if (authErr) {
        console.error("Delete auth.users error:", authErr);
        throw new Error("Gagal menghapus user dari Supabase Auth: " + authErr.message);
      }

      // 6. Clean up internal dummy leader if orphan
      if (supervisorId) {
        try {
          const { data: supAuth } = await adminAuth.auth.admin.getUserById(supervisorId);
          if (supAuth?.user?.email?.includes('@internal.zentry.com')) {
            const { data: siblingSales } = await adminAuth.from('users').select('id').eq('supervisor_id', supervisorId);
            if (!siblingSales || siblingSales.length === 0) {
              await adminAuth.from('signatures').delete().eq('user_id', supervisorId);
              await adminAuth.from('users').delete().eq('id', supervisorId);
              await adminAuth.auth.admin.deleteUser(supervisorId);
            }
          }
        } catch (cleanupErr) {
          console.warn("Cleanup internal dummy leader error (ignored):", cleanupErr);
        }
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });

  } catch (error: any) {
    console.error("Admin API Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
    if (!profile || (profile.role !== 'Developer')) {
      return NextResponse.json({ error: "Forbidden. Developer only." }, { status: 403 });
    }

    const adminAuth = getSupabaseAdmin();
    
    // Ambil daftar user dan join ke tabel users untuk ambil supervisor
    const { data: users, error } = await adminAuth
      .from('users')
      .select('*, signatures(id), supervisor:supervisor_id(full_name)')
      .order('created_at', { ascending: false });
      
    if (error) throw error;
    
    // Ambil daftar Auth users untuk dapat email (paginate agar semua user terbaca)
    const emailMap = new Map<string, string>();
    let page = 1;
    while (true) {
      const { data: authUsers, error: authError } = await adminAuth.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (authError) throw authError;
      authUsers.users.forEach((u) => {
        if (u.email) emailMap.set(u.id, u.email);
      });
      if (authUsers.users.length < 1000) break;
      page += 1;
    }

    const enrichedUsers = users.map(u => ({
      ...u,
      email: emailMap.get(u.id) || '',
      has_signature: u.signatures && u.signatures.length > 0 ? true : false,
      supervisor_name: u.supervisor ? u.supervisor.full_name : '-'
    }));

    return NextResponse.json({ users: enrichedUsers });
  } catch (error: any) {
    console.error("Admin GET Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
