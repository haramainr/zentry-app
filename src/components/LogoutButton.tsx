"use client";

import { createClient } from "@/lib/supabase/client";
import { LogOut } from "lucide-react";

export default function LogoutButton({ isIconOnly = false }: { isIconOnly?: boolean }) {
  const supabase = createClient();

  const handleLogout = async () => {
    document.cookie = "dummy_auth=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "dummy_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "dummy_user_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "dummy_name=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "dummy_email=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <button
      onClick={handleLogout}
      title="Keluar"
      style={{
        width: '100%',
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: isIconOnly ? 'center' : 'flex-start',
        gap: '12px',
        padding: isIconOnly ? '0' : '10px 14px',
        borderRadius: '8px',
        border: '1px solid transparent',
        backgroundColor: 'transparent',
        color: '#94A3B8',
        fontWeight: 500,
        fontSize: '0.925rem',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
        e.currentTarget.style.color = '#FCA5A5';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.color = '#94A3B8';
      }}
    >
      <LogOut size={19} style={{ minWidth: '19px' }} />
      {!isIconOnly && <span>Keluar</span>}
    </button>
  );
}
