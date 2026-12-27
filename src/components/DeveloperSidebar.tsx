"use client";

import { useState, useEffect } from "react";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users,
    User, 
  CreditCard, 
  FileText, 
  Database, 
  Activity, 
  Sliders, 
  Settings, 
  ClipboardList, 
  ShieldCheck, 
  History, 
  MessageSquare, 
  Server, 
  LogOut, 
  Menu, 
  X, 
  Terminal,
  ChevronRight,
  Sparkles,
  Cpu,
  FileSpreadsheet
} from 'lucide-react';
import { createClient } from "@/lib/supabase/client";

interface NavItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export default function DeveloperSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname() || '';
    const supabase = createClient();
  const [userName, setUserName] = useState("Developer Account");
  const [userEmail, setUserEmail] = useState("admin@zentry.com");

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserEmail(user.email || "admin@zentry.com");
        const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).single();
        if (profile?.full_name) setUserName(profile.full_name);
      }
    };
    fetchUser();
  }, []);

  // Di mobile, sidebar selalu dianggap dalam mode "terbuka penuh" (tidak collapsed) saat dimunculkan
  const isCollapsed = collapsed && !mobileOpen;

  const sections: NavSection[] = [
    {
      title: "SYSTEM",
      items: [
        { name: "Overview", href: "/developer", icon: LayoutDashboard },
        { name: "User Management", href: "/developer/users", icon: Users },
        { name: "Tarikan Data Excel", href: "/developer/export", icon: FileSpreadsheet },
        { name: "Subscription", href: "/developer?section=subscriptions", icon: CreditCard },
        { name: "Registration", href: "/developer?section=registrations", icon: FileText },
      ]
    },
    {
      title: "INFRASTRUCTURE",
      items: [
        { name: "Database", href: "/developer?section=database", icon: Database },
        { name: "API Monitor", href: "/developer?section=api", icon: Activity },
        { name: "Configuration", href: "/developer/config", icon: Sliders },
      ]
    },
    {
      title: "SECURITY",
      items: [
        { name: "Audit Logs", href: "/developer/audit", icon: ClipboardList },
        { name: "Security", href: "/developer/audit?section=security", icon: ShieldCheck },
        { name: "Activity Logs", href: "/developer/audit?section=activity", icon: History },
      ]
    },
    {
      title: "SUPPORT",
      items: [
        { name: "Feedback", href: "/developer/feedback", icon: MessageSquare },
      ]
    }
  ];

  const settingsItem: NavItem = { name: "Settings", href: "/settings/profile", icon: Settings };

  const isItemActive = (href: string) => {
    if (href === '/developer') {
      return pathname === '/developer';
    }
    if (href.includes('?')) {
      return false; // For mock sub-links in overview
    }
    return pathname.startsWith(href);
  };

  const handleLogout = async () => {
    document.cookie = "dummy_auth=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "dummy_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <>
      {/* Custom Thin Scrollbar for Developer Console */}
      <style jsx global>{`
        .dev-sidebar-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .dev-sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .dev-sidebar-scroll::-webkit-scrollbar-thumb {
          background: #27272A;
          border-radius: 9999px;
        }
        .dev-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: #3F3F46;
        }
        .dev-nav-item {
          display: flex;
          align-items: center;
          gap: 12px;
          border-radius: 8px;
          color: #A1A1AA;
          font-weight: 500;
          font-size: 0.875rem;
          text-decoration: none;
          transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
          border: 1px solid transparent;
          position: relative;
        }
        .dev-nav-item:hover:not(.active) {
          background-color: #18181B;
          color: #FAFAFA;
          border-color: #27272A;
        }
        .dev-nav-item:hover:not(.active) .dev-nav-icon {
          color: #FAFAFA;
        }
        .dev-nav-item.active {
          background-color: #18181B;
          color: #FAFAFA;
          font-weight: 600;
          border-color: #3F3F46;
        }
        .dev-nav-item.active .dev-nav-icon {
          color: #FAFAFA;
        }
        .dev-nav-icon {
          transition: color 0.15s ease;
          color: #71717A;
        }
        .dev-status-card {
          background-color: #141417;
          border: 1px solid #27272A;
          border-radius: 10px;
          padding: 12px 14px;
          display: flex;
          align-items: center;
          gap: 12px;
          transition: border-color 0.15s ease;
        }
        .dev-status-card:hover {
          border-color: #3F3F46;
        }
        .dev-logout-btn {
          width: 100%;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: 8px;
          border: 1px solid #27272A;
          background-color: #141417;
          color: #F87171;
          font-weight: 600;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .dev-logout-btn:hover {
          background-color: #7F1D1D;
          border-color: #991B1B;
          color: #FFFFFF;
        }
      `}</style>

      {/* Mobile Topbar for Developer */}
      <div className="mobile-topbar" style={{ backgroundColor: '#0C0C0E', borderBottom: '1px solid #27272A' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button 
            type="button"
            aria-label="Buka Menu"
            onClick={() => setMobileOpen(true)}
            style={{ background: 'none', border: 'none', color: '#FAFAFA', padding: '6px', minWidth: '40px', minHeight: '40px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Menu size={24} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img src="/zentryx-logo.png" alt="ZentryX Logo" style={{ width: '110px', height: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
            <span style={{ fontSize: '0.65rem', backgroundColor: '#18181B', border: '1px solid #27272A', color: '#FAFAFA', padding: '2px 6px', borderRadius: '4px', fontWeight: 700, fontFamily: 'monospace' }}>DEV</span>
          </div>
        </div>
      </div>

      {/* Sidebar Overlay Background for Mobile */}
      {mobileOpen && (
        <div 
          className="hidden-desktop" 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(4px)', zIndex: 90 }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* DevOps Sidebar Wrapper */}
      <div 
        className={`sidebar-float-wrapper dev-sidebar-wrapper ${mobileOpen ? 'open' : ''}`}
        style={{ 
          width: isCollapsed ? '88px' : '272px',
          padding: 0,
          backgroundColor: '#0C0C0E',
          borderRight: '1px solid #27272A',
          transition: 'width 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        <aside 
          style={{
            backgroundColor: '#0C0C0E',
            border: 'none',
            borderRadius: 0,
            boxShadow: 'none',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative'
          }}
        >
          {/* Header / Logo Area */}
          <div style={{ 
            padding: isCollapsed ? '22px 12px 18px 12px' : '22px 18px 18px 20px', 
            marginBottom: '6px',
            borderBottom: '1px solid #18181B',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: isCollapsed ? 'center' : 'space-between',
            flexShrink: 0,
            position: 'relative',
            zIndex: 1
          }}>
            {!isCollapsed && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img src="/zentryx-logo.png" alt="ZentryX Logo" style={{ width: '138px', height: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
                </div>
                {/* Tech Badge Below Logo */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px' }}>
                  <span style={{ 
                    width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#22C55E', display: 'inline-block' 
                  }} />
                  <span style={{ 
                    fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em', color: '#A1A1AA', 
                    textTransform: 'uppercase', fontFamily: 'monospace' 
                  }}>
                    DEVELOPER CONSOLE
                  </span>
                </div>
              </div>
            )}
            
            {/* Desktop Collapse Toggle */}
            <button 
              className="hidden-mobile"
              onClick={() => setCollapsed(!collapsed)}
              title={isCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
              style={{ 
                background: '#141417', 
                border: '1px solid #27272A', 
                cursor: 'pointer', 
                color: '#A1A1AA',
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                padding: '7px', 
                borderRadius: '8px',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#18181B';
                e.currentTarget.style.color = '#FAFAFA';
                e.currentTarget.style.borderColor = '#3F3F46';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#141417';
                e.currentTarget.style.color = '#A1A1AA';
                e.currentTarget.style.borderColor = '#27272A';
              }}
            >
              {isCollapsed ? <Menu size={18} /> : <X size={18} />}
            </button>
            
            {/* Mobile Close Button */}
            <button 
              className="hidden-desktop"
              onClick={() => setMobileOpen(false)}
              style={{ 
                background: '#141417', 
                border: '1px solid #27272A', 
                cursor: 'pointer', 
                color: '#A1A1AA',
                display: 'flex', 
                alignItems: 'center', 
                padding: '7px', 
                borderRadius: '8px'
              }}
            >
              <X size={18} />
            </button>
          </div>
          
          {/* Navigation Sections */}
          <nav className="dev-sidebar-scroll" style={{ flex: 1, padding: '0 14px 18px 14px', overflowY: 'auto', position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {sections.map((sec, secIdx) => (
                <div key={secIdx}>
                  {/* Section Title */}
                  {!isCollapsed && (
                    <div style={{ 
                      fontSize: '0.68rem', 
                      fontWeight: 700, 
                      color: '#71717A', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.1em',
                      padding: '4px 12px 6px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      <span>{sec.title}</span>
                      <div style={{ flex: 1, height: '1px', backgroundColor: '#18181B' }} />
                    </div>
                  )}
                  {isCollapsed && secIdx > 0 && (
                    <div style={{ height: '1px', backgroundColor: '#27272A', margin: '8px 12px' }} />
                  )}

                  {/* Section Items */}
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {sec.items.map((item, itemIdx) => {
                      const IconComponent = item.icon;
                      const active = isItemActive(item.href);
                      return (
                        <li key={itemIdx}>
                          <Link 
                            href={item.href} 
                            className={`dev-nav-item ${active ? 'active' : ''}`} 
                            onClick={() => setMobileOpen(false)}
                            style={{ 
                              justifyContent: isCollapsed ? 'center' : 'flex-start', 
                              padding: isCollapsed ? '12px 0' : '10px 14px' 
                            }} 
                            title={item.name}
                          >
                            <IconComponent size={18} className="dev-nav-icon" style={{ minWidth: '18px' }} /> 
                            {!isCollapsed && (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <span>{item.name}</span>
                                {active && (
                                  <div style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#FAFAFA' }} />
                                )}
                              </div>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {/* SETTINGS SECTION */}
              <div>
                {!isCollapsed && (
                  <div style={{ 
                    fontSize: '0.68rem', 
                    fontWeight: 700, 
                    color: '#71717A', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.1em',
                    padding: '4px 12px 6px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <span>SETTINGS</span>
                    <div style={{ flex: 1, height: '1px', backgroundColor: '#18181B' }} />
                  </div>
                )}
                {isCollapsed && <div style={{ height: '1px', backgroundColor: '#27272A', margin: '8px 12px' }} />}
                
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  <li>
                    <Link 
                      href={settingsItem.href} 
                      className={`dev-nav-item ${isItemActive(settingsItem.href) ? 'active' : ''}`} 
                      onClick={() => setMobileOpen(false)}
                      style={{ 
                        justifyContent: isCollapsed ? 'center' : 'flex-start', 
                        padding: isCollapsed ? '12px 0' : '10px 14px' 
                      }} 
                      title={settingsItem.name}
                    >
                      <settingsItem.icon size={18} className="dev-nav-icon" style={{ minWidth: '18px' }} /> 
                      {!isCollapsed && <span>{settingsItem.name}</span>}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </nav>
          
          {/* Footer Area / Status Card & Logout */}
          <div style={{ 
            padding: isCollapsed ? '14px 10px' : '16px 16px', 
            borderTop: '1px solid #27272A', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '12px', 
            alignItems: 'center',
            marginTop: 'auto',
            flexShrink: 0,
            backgroundColor: '#09090B',
            position: 'relative',
            zIndex: 1
          }}>
            
            {/* User Profile Card */}
            {!isCollapsed ? (
              <div className="dev-status-card" style={{ width: '100%' }}>
                <div style={{ 
                  width: '34px', height: '34px', borderRadius: '8px', 
                  backgroundColor: '#18181B', border: '1px solid #27272A',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E4E4E7',
                  flexShrink: 0
                }}>
                  <User size={16} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#FAFAFA', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {userName}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#71717A', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{userEmail}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div 
                title={`${userName} (${userEmail})`} 
                style={{ 
                  width: '38px', height: '38px', borderRadius: '8px', 
                  backgroundColor: '#18181B', border: '1px solid #27272A',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E4E4E7',
                }}
              >
                <User size={18} />
              </div>
            )}
            
            {/* Logout Outline Button */}
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
              <button 
                onClick={handleLogout}
                title="Logout from Developer Console"
                className="dev-logout-btn"
                style={{
                  padding: isCollapsed ? '0' : '0 16px',
                  width: isCollapsed ? '44px' : '100%'
                }}
              >
                <LogOut size={20} style={{ minWidth: '20px' }} />
                {!isCollapsed && <span>Logout</span>}
              </button>
            </div>

          </div>
        </aside>
      </div>
    </>
  );
}
