"use client";
import React from "react";
import Link from "next/link";
import { Users, FileText, CheckCircle2, FileEdit, Database, ShieldCheck, Clock, CheckCircle, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

export default function DeveloperOverviewClient({ stats, recentSubmissions, recentUsers, packagesChartData, activityChartData, expiringUsers }: any) {
  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("id-ID", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  };

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

  return (
    <div style={{ padding: "clamp(14px, 3vw, 28px)", fontFamily: "'Inter', sans-serif", maxWidth: "100%", overflowX: "hidden" }}>
      
      {/* HEADER OVERVIEW */}
      <div style={{ marginBottom: "clamp(16px, 3vw, 28px)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "clamp(1.25rem, 4vw, 1.65rem)", fontWeight: 700, color: "#FAFAFA", letterSpacing: "-0.4px" }}>
            System Overview
          </h1>
          <p style={{ margin: "6px 0 0 0", fontSize: "0.86rem", color: "#A1A1AA" }}>
            Live metrics and visual analytics across ZentryX Database.
          </p>
        </div>

        <Link
          href="/developer/export"
          className="mobile-full-width"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "7px",
            padding: "9px 14px",
            borderRadius: "8px",
            backgroundColor: "#10B981",
            color: "#052E16",
            fontSize: "0.84rem",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          <FileSpreadsheet size={15} />
          <span>Tarikan Data Excel</span>
        </Link>
      </div>

      {/* TOP STATS ROW */}
      <div className="mobile-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "clamp(10px, 2vw, 18px)", marginBottom: "clamp(16px, 3vw, 28px)" }}>
        <div className="dev-card-static">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div className="dev-icon-wrapper" style={{ backgroundColor: "#18181B", border: "1px solid #27272A", color: "#60A5FA" }}>
              <Users size={18} />
            </div>
            <h3 style={{ margin: 0, fontSize: "0.84rem", color: "#A1A1AA", fontWeight: 600 }}>Total Users</h3>
          </div>
          <div style={{ fontSize: "clamp(1.5rem, 4vw, 2rem)", fontWeight: 700, color: "#FAFAFA", marginBottom: "4px" }}>
            {stats.totalUsers}
          </div>
          <div style={{ fontSize: "0.75rem", color: "#71717A" }}>Registered Accounts</div>
        </div>

        <div className="dev-card-static">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div className="dev-icon-wrapper" style={{ backgroundColor: "#18181B", border: "1px solid #27272A", color: "#34D399" }}>
              <CheckCircle2 size={18} />
            </div>
            <h3 style={{ margin: 0, fontSize: "0.84rem", color: "#A1A1AA", fontWeight: 600 }}>Completed Forms</h3>
          </div>
          <div style={{ fontSize: "clamp(1.5rem, 4vw, 2rem)", fontWeight: 700, color: "#FAFAFA", marginBottom: "4px" }}>
            {stats.totalRegistrations}
          </div>
          <div style={{ fontSize: "0.75rem", color: "#71717A" }}>Generated PDFs</div>
        </div>

        <div className="dev-card-static">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div className="dev-icon-wrapper" style={{ backgroundColor: "#18181B", border: "1px solid #27272A", color: "#FBBF24" }}>
              <FileEdit size={18} />
            </div>
            <h3 style={{ margin: 0, fontSize: "0.84rem", color: "#A1A1AA", fontWeight: 600 }}>Saved Drafts</h3>
          </div>
          <div style={{ fontSize: "clamp(1.5rem, 4vw, 2rem)", fontWeight: 700, color: "#FAFAFA", marginBottom: "4px" }}>
            {stats.totalDrafts}
          </div>
          <div style={{ fontSize: "0.75rem", color: "#71717A" }}>Pending Completion</div>
        </div>

        <div className="dev-card-static">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div className="dev-icon-wrapper" style={{ backgroundColor: "#18181B", border: "1px solid #27272A", color: "#E4E4E7" }}>
              <Database size={18} />
            </div>
            <h3 style={{ margin: 0, fontSize: "0.84rem", color: "#A1A1AA", fontWeight: 600 }}>Total Records</h3>
          </div>
          <div style={{ fontSize: "clamp(1.5rem, 4vw, 2rem)", fontWeight: 700, color: "#FAFAFA", marginBottom: "4px" }}>
            {stats.totalSubmissions}
          </div>
          <div style={{ fontSize: "0.75rem", color: "#71717A" }}>In Database</div>
        </div>
      </div>

      {/* CHARTS ROW */}
      <div className="grid-mobile-1" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "clamp(14px, 3vw, 20px)", marginBottom: "clamp(16px, 3vw, 28px)" }}>
        
        {/* Activity Area Chart */}
        <div className="dev-card-static" style={{ height: "clamp(260px, 45vw, 350px)", minWidth: 0, display: "flex", flexDirection: "column" }}>
          <h3 style={{ margin: "0 0 20px 0", fontSize: "1.05rem", fontWeight: 600, color: "#FAFAFA" }}>Form Submissions Activity</h3>
          <div style={{ flex: 1, minHeight: 0 }}>
            {activityChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSubmitted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorDraft" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="date" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#141417', borderColor: '#27272A', borderRadius: '8px', color: '#FAFAFA' }}
                    itemStyle={{ color: '#E4E4E7' }}
                  />
                  <Area type="monotone" dataKey="submitted" name="Selesai" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorSubmitted)" />
                  <Area type="monotone" dataKey="draft" name="Draft" stroke="#F59E0B" strokeWidth={2} fillOpacity={1} fill="url(#colorDraft)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#71717A' }}>
                Belum ada data aktivitas
              </div>
            )}
          </div>
        </div>

        {/* Packages Pie Chart */}
        <div className="dev-card-static" style={{ height: "clamp(280px, 45vw, 350px)", minWidth: 0, display: "flex", flexDirection: "column" }}>
          <h3 style={{ margin: "0 0 20px 0", fontSize: "1.05rem", fontWeight: 600, color: "#FAFAFA" }}>Distribusi Layanan</h3>
          <div style={{ flex: 1, minHeight: 0 }}>
            {packagesChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={packagesChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={82}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {packagesChartData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#141417', borderColor: '#27272A', borderRadius: '8px', color: '#FAFAFA' }}
                    itemStyle={{ color: '#E4E4E7' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', color: '#A1A1AA' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#71717A' }}>
                Belum ada data layanan
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-mobile-1" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "clamp(14px, 3vw, 20px)", alignItems: "start" }}>
        
        {/* RECENT SUBMISSIONS */}
        <section className="dev-card-static" style={{ minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, color: "#FAFAFA" }}>Live Registrations Feed</h3>
              <p style={{ margin: "4px 0 0 0", fontSize: "0.82rem", color: "#A1A1AA" }}>Recent customer forms submitted by Sales</p>
            </div>
          </div>

          <div className="hidden-mobile" style={{ overflowX: "auto" }}>
            <table className="dev-table" style={{ width: "100%", textAlign: "left", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ padding: "12px 14px", color: "#71717A", borderBottom: "1px solid #27272A", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Time</th>
                  <th style={{ padding: "12px 14px", color: "#71717A", borderBottom: "1px solid #27272A", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Customer</th>
                  <th style={{ padding: "12px 14px", color: "#71717A", borderBottom: "1px solid #27272A", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Paket</th>
                  <th style={{ padding: "12px 14px", color: "#71717A", borderBottom: "1px solid #27272A", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Status</th>
                  <th style={{ padding: "12px 14px", color: "#71717A", borderBottom: "1px solid #27272A", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Sales</th>
                </tr>
              </thead>
              <tbody>
                {recentSubmissions.map((sub: any) => (
                  <tr key={sub.id} style={{ borderBottom: "1px solid #18181B" }}>
                    <td style={{ padding: "12px 14px", color: "#A1A1AA", fontSize: "0.83rem", whiteSpace: "nowrap" }}>
                      {formatTime(sub.created_at)}
                    </td>
                    <td style={{ padding: "12px 14px", fontWeight: 600, color: "#FAFAFA", fontSize: "0.88rem" }}>{sub.nama_lengkap}</td>
                    <td style={{ padding: "12px 14px", color: "#D4D4D8", fontSize: "0.83rem" }}>{sub.paket_layanan || '-'}</td>
                    <td style={{ padding: "12px 14px" }}>
                      {sub.is_draft ? (
                        <span style={{ backgroundColor: "rgba(245, 158, 11, 0.12)", border: "1px solid rgba(245, 158, 11, 0.25)", color: "#FBBF24", padding: "3px 9px", borderRadius: "6px", fontSize: "0.74rem", fontWeight: 600 }}>
                          Draft
                        </span>
                      ) : (
                        <span style={{ backgroundColor: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.25)", color: "#34D399", padding: "3px 9px", borderRadius: "6px", fontSize: "0.74rem", fontWeight: 600 }}>
                          Selesai
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#A1A1AA", fontSize: "0.83rem" }}>{sub.user?.full_name || '-'}</td>
                  </tr>
                ))}
                {recentSubmissions.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "32px", color: "#71717A" }}>
                      Belum ada data registrasi pelanggan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (Zero Horizontal Scroll) */}
          <div className="hidden-desktop" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {recentSubmissions.length === 0 ? (
              <div style={{ textAlign: "center", padding: "24px", color: "#71717A", fontSize: "0.85rem" }}>
                Belum ada data registrasi pelanggan.
              </div>
            ) : (
              recentSubmissions.map((sub: any) => (
                <div key={sub.id} style={{ padding: "11px 12px", backgroundColor: "#09090B", borderRadius: "8px", border: "1px solid #27272A", display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                    <div style={{ fontWeight: 600, color: "#FAFAFA", fontSize: "0.88rem", wordBreak: "break-word", minWidth: 0, flex: 1 }}>
                      {sub.nama_lengkap || "Tanpa Nama"}
                    </div>
                    {sub.is_draft ? (
                      <span style={{ flexShrink: 0, backgroundColor: "rgba(245, 158, 11, 0.12)", border: "1px solid rgba(245, 158, 11, 0.25)", color: "#FBBF24", padding: "2px 8px", borderRadius: "6px", fontSize: "0.7rem", fontWeight: 600 }}>
                        Draft
                      </span>
                    ) : (
                      <span style={{ flexShrink: 0, backgroundColor: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.25)", color: "#34D399", padding: "2px 8px", borderRadius: "6px", fontSize: "0.7rem", fontWeight: 600 }}>
                        Selesai
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "6px", fontSize: "0.76rem", color: "#A1A1AA" }}>
                    <span>Paket: <strong style={{ color: "#E4E4E7" }}>{sub.paket_layanan || "-"}</strong></span>
                    <span>Sales: <strong style={{ color: "#E4E4E7" }}>{sub.user?.full_name || "-"}</strong></span>
                  </div>
                  <div style={{ fontSize: "0.72rem", color: "#71717A" }}>{formatTime(sub.created_at)}</div>
                </div>
              ))
            )}
          </div>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: "clamp(14px, 3vw, 20px)", minWidth: 0 }}>
        {/* EXPIRING LICENSES */}
        {expiringUsers && expiringUsers.length > 0 && (
          <section className="dev-card-static" style={{ border: "1px solid rgba(239, 68, 68, 0.35)", position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: '3px', backgroundColor: '#EF4444' }}></div>
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 600, color: "#F87171", display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} /> Lisensi Hampir Habis
              </h3>
              <p style={{ margin: "4px 0 0 0", fontSize: "0.82rem", color: "#FCA5A5" }}>Dalam 7 hari ke depan</p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {expiringUsers.map((u: any) => {
                const expiry = new Date(u.subscription_end_date);
                const diff = Math.ceil((expiry.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
                const isExpired = diff <= 0;
                
                return (
                  <div key={u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", backgroundColor: "#18181B", border: "1px solid #27272A", borderRadius: "8px" }}>
                    <div>
                      <div style={{ fontWeight: 600, color: "#FAFAFA", fontSize: "0.88rem" }}>{u.full_name}</div>
                      <div style={{ color: isExpired ? "#F87171" : "#FCA5A5", fontSize: "0.75rem", marginTop: "3px", fontWeight: isExpired ? 600 : 400 }}>
                        {isExpired ? 'Telah Berakhir!' : `Sisa ${diff} Hari (${expiry.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })})`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* RECENT USERS */}
        <section className="dev-card-static">
          <div style={{ marginBottom: "18px" }}>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 600, color: "#FAFAFA" }}>New Accounts</h3>
            <p style={{ margin: "4px 0 0 0", fontSize: "0.82rem", color: "#A1A1AA" }}>Recently registered employees</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {recentUsers.map((u: any) => (
              <div key={u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", backgroundColor: "#09090B", borderRadius: "8px", border: "1px solid #27272A" }}>
                <div>
                  <div style={{ fontWeight: 600, color: "#FAFAFA", fontSize: "0.9rem" }}>{u.full_name}</div>
                  <div style={{ color: "#71717A", fontSize: "0.75rem", marginTop: "3px" }}>{formatTime(u.created_at)}</div>
                </div>
                <span style={{ padding: "3px 8px", borderRadius: "6px", fontSize: "0.74rem", fontWeight: 600, backgroundColor: '#18181B', border: '1px solid #27272A', color: u.role === 'Leader' ? '#60A5FA' : u.role === 'Manager' || u.role === 'Developer' ? '#E4E4E7' : '#A1A1AA' }}>
                  {u.role}
                </span>
              </div>
            ))}
          </div>
        </section>
        </div>

      </div>
    </div>
  );
}
