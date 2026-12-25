"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import ExportExcelButton from "@/components/ExportExcelButton";
import { PACKAGES_DATA } from "@/lib/packagesData";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Calendar,
  Users,
  FileEdit,
  Wallet,
  FilePlus2,
  Camera,
  History,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import GlobalFilter from './GlobalFilter';

const COLORS = ['#0F172A', '#0284C7', '#059669', '#D97706', '#4F46E5', '#DC2626', '#0D9488', '#475569'];

function toLocalDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortDate(dateStr: string) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatRowDateTime(dateStr: string) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SalesDashboardClient({
  submissions,
  role,
  currentUserId,
  usersList
}: {
  submissions: any[];
  role?: string;
  currentUserId?: string;
  usersList?: any[];
}) {
  const todayStr = toLocalDateStr(new Date());
  const firstDayOfMonthStr = (() => {
    const now = new Date();
    return toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
  })();
  const sevenDaysAgoStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toLocalDateStr(d);
  })();

  const [startDate, setStartDate] = useState(firstDayOfMonthStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [showFilters, setShowFilters] = useState(false);

  const [selectedPackages, setSelectedPackages] = useState({
    Fiber: true,
    Safe: true,
    Soho: true
  });
  const [selectedServices, setSelectedServices] = useState<{ value: string; label: string }[]>([]);

  const handlePackageToggle = (pkg: string) => {
    setSelectedPackages(prev => ({
      ...prev,
      [pkg as keyof typeof prev]: !prev[pkg as keyof typeof prev]
    }));
  };

  const applyDatePreset = (preset: 'today' | '7d' | 'month' | 'all') => {
    if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === '7d') {
      setStartDate(sevenDaysAgoStr);
      setEndDate(todayStr);
    } else if (preset === 'month') {
      setStartDate(firstDayOfMonthStr);
      setEndDate(todayStr);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const activePreset =
    startDate === todayStr && endDate === todayStr
      ? 'today'
      : startDate === sevenDaysAgoStr && endDate === todayStr
        ? '7d'
        : startDate === firstDayOfMonthStr && endDate === todayStr
          ? 'month'
          : !startDate && !endDate
            ? 'all'
            : 'custom';

  const getFullPackageName = (sub: any) => {
    const paketName =
      sub.paket_layanan === 'Fiber'
        ? 'CBN Fiber'
        : sub.paket_layanan === 'Safe'
          ? 'CBN Fiber Safe'
          : sub.paket_layanan === 'Soho'
            ? 'CBN Fiber Pro'
            : sub.paket_layanan;
    let promoName = sub.promo || '';
    if (promoName === 'NAB') promoName = 'Regular FS';
    return `${promoName ? promoName + ' ' : ''}${paketName}${sub.paket_spec ? ' - ' + sub.paket_spec : ''}`;
  };

  const allAvailableServices = useMemo(() => {
    const pkgs = new Set<string>();

    if (PACKAGES_DATA) {
      Object.keys(PACKAGES_DATA).forEach(area => {
        const areaData = PACKAGES_DATA[area];
        let hasValidCategory = false;

        if (selectedPackages.Fiber && areaData['Fiber Reguler']) hasValidCategory = true;
        if (selectedPackages.Safe && areaData['Fiber Safe']) hasValidCategory = true;
        if (selectedPackages.Soho && areaData['Fiber Soho']) hasValidCategory = true;

        if (hasValidCategory) {
          pkgs.add(area);
        }
      });
    }

    submissions.forEach(sub => {
      let matchCat = false;
      if (sub.paket_layanan === 'Fiber' && selectedPackages.Fiber) matchCat = true;
      if (sub.paket_layanan === 'Safe' && selectedPackages.Safe) matchCat = true;
      if (sub.paket_layanan === 'Soho' && selectedPackages.Soho) matchCat = true;

      if (matchCat) {
        let p = sub.promo || 'Lainnya';
        if (p === 'NAB') p = 'Regular FS';
        pkgs.add(p);
      }
    });

    return Array.from(pkgs).map(p => ({ value: p, label: p }));
  }, [submissions, selectedPackages]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter(sub => {
      const subDate = toLocalDateStr(new Date(sub.created_at));
      if (startDate && subDate < startDate) return false;
      if (endDate && subDate > endDate) return false;

      if (sub.paket_layanan === 'Fiber' && !selectedPackages.Fiber) return false;
      if (sub.paket_layanan === 'Safe' && !selectedPackages.Safe) return false;
      if (sub.paket_layanan === 'Soho' && !selectedPackages.Soho) return false;

      if (selectedServices.length > 0) {
        const promoVal = sub.promo || 'Lainnya';
        if (!selectedServices.some(s => s.value === promoVal)) return false;
      }

      return true;
    });
  }, [submissions, startDate, endDate, selectedPackages, selectedServices]);

  const sentSubmissions = filteredSubmissions.filter(s => !s.is_draft);
  const draftSubmissions = filteredSubmissions.filter(s => s.is_draft);

  const getStatusMeta = (sub: any) => {
    if (sub.is_draft) {
      return { label: 'Draft', bg: '#FEF3C7', color: '#B45309' };
    }
    const raw = (sub.status_pemasangan || 'Pending').toLowerCase();
    if (raw === 'terlaksana' || raw === 'aktif' || raw === 'gol') {
      return { label: sub.status_pemasangan || 'Terlaksana', bg: '#DCFCE7', color: '#15803D' };
    }
    if (raw === 'batal' || raw === 'cancel' || raw === 'reject') {
      return { label: sub.status_pemasangan || 'Batal', bg: '#FEE2E2', color: '#B91C1C' };
    }
    return { label: 'Pending', bg: '#F1F5F9', color: '#334155' };
  };

  const completedCount = useMemo(
    () => sentSubmissions.filter(s => ['terlaksana', 'aktif', 'gol'].includes((s.status_pemasangan || '').toLowerCase())).length,
    [sentSubmissions]
  );
  const pendingCount = useMemo(
    () => sentSubmissions.filter(s => {
      const st = (s.status_pemasangan || 'pending').toLowerCase();
      return st !== 'terlaksana' && st !== 'aktif' && st !== 'gol' && st !== 'batal' && st !== 'cancel' && st !== 'reject';
    }).length,
    [sentSubmissions]
  );

  const allTimeSentCount = useMemo(
    () => submissions.filter(s => !s.is_draft).length,
    [submissions]
  );
  const todaySentCount = useMemo(
    () => submissions.filter(s => !s.is_draft && toLocalDateStr(new Date(s.created_at)) === todayStr).length,
    [submissions, todayStr]
  );

  const tickerItems = useMemo(() => [
    `Hari ini: ${todaySentCount} terkirim · Periode ini: ${sentSubmissions.length} terkirim (${completedCount} terlaksana, ${pendingCount} pending), ${draftSubmissions.length} draft`,
    `Area PIK 1 JMS, PIK 2 JMS, dan Golf Island menggunakan menu Khusus Area PIK`,
    `Pastikan NIK 16 digit, nama lengkap, dan tanggal lahir sesuai e-KTP`,
    `Gunakan username unik agar tidak terkendala revisi`,
    `Sertakan Timestamp Foto untuk kelengkapan bukti lokasi pemasangan`,
  ], [todaySentCount, sentSubmissions.length, completedCount, pendingCount, draftSubmissions.length]);

  const totalRevenue = sentSubmissions.reduce((sum, current) => sum + Number(current.biaya_total || 0), 0);
  const avgRevenue = sentSubmissions.length > 0 ? Math.round(totalRevenue / sentSubmissions.length) : 0;

  const activePackagesCount = Object.values(selectedPackages).filter(Boolean).length;
  const isSingleCategory = activePackagesCount === 1;
  const isSingleService = selectedServices.length === 1;
  const isLineChart = isSingleCategory || isSingleService;

  const pieSource = sentSubmissions.length > 0 ? sentSubmissions : filteredSubmissions;

  const pieData = useMemo(() => {
    if (isLineChart) return [];

    const counts: Record<string, number> = {};
    pieSource.forEach(sub => {
      const name = getFullPackageName(sub);
      counts[name] = (counts[name] || 0) + 1;
    });

    return Object.keys(counts)
      .map((name, index) => ({
        name,
        value: counts[name],
        color: COLORS[index % COLORS.length]
      }))
      .sort((a, b) => b.value - a.value);
  }, [pieSource, isLineChart]);

  // Daily submission bar chart (last 14 days within filter or recent window)
  const dailyTrendData = useMemo(() => {
    const endD = endDate ? new Date(endDate) : new Date();
    const startD = startDate ? new Date(startDate) : (() => {
      const d = new Date(endD);
      d.setDate(d.getDate() - 13);
      return d;
    })();

    // Cap chart window at last 14 days so bars stay legible
    const diffDays = Math.ceil((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const effectiveStart = diffDays > 14 ? (() => {
      const d = new Date(endD);
      d.setDate(d.getDate() - 13);
      return d;
    })() : startD;

    const map: Record<string, { date: string; rawDate: string; terkirim: number; draft: number }> = {};
    const cur = new Date(effectiveStart);
    let guard = 0;
    while (cur <= endD && guard < 31) {
      const raw = toLocalDateStr(cur);
      map[raw] = {
        date: cur.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        rawDate: raw,
        terkirim: 0,
        draft: 0,
      };
      cur.setDate(cur.getDate() + 1);
      guard++;
    }

    filteredSubmissions.forEach(sub => {
      const raw = toLocalDateStr(new Date(sub.created_at));
      if (map[raw]) {
        if (sub.is_draft) map[raw].draft += 1;
        else map[raw].terkirim += 1;
      }
    });

    return Object.values(map);
  }, [filteredSubmissions, startDate, endDate]);

  const lineKeys = useMemo(() => {
    if (!isLineChart) return [];
    const keys = new Set<string>();
    filteredSubmissions.forEach(sub => keys.add(getFullPackageName(sub)));
    return Array.from(keys);
  }, [filteredSubmissions, isLineChart]);

  const lineData = useMemo(() => {
    if (!isLineChart) return [];

    const days: any[] = [];
    if (!startDate || !endDate) return [];

    const currentDate = new Date(startDate);
    const end = new Date(endDate);

    let safeGuard = 0;
    while (currentDate <= end && safeGuard < 366) {
      const dateStr = currentDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const dayObj: any = { date: dateStr, rawDate: toLocalDateStr(currentDate) };
      lineKeys.forEach(k => { dayObj[k] = 0; });
      days.push(dayObj);

      currentDate.setDate(currentDate.getDate() + 1);
      safeGuard++;
    }

    filteredSubmissions.forEach(sub => {
      const rawDate = toLocalDateStr(new Date(sub.created_at));
      const dayItem = days.find(d => d.rawDate === rawDate);
      if (dayItem) {
        const name = getFullPackageName(sub);
        dayItem[name]++;
      }
    });

    return days;
  }, [filteredSubmissions, isLineChart, startDate, endDate, lineKeys]);

  const customFilterCount = (activePackagesCount < 3 ? 1 : 0) + (selectedServices.length > 0 ? 1 : 0);

  return (
    <>
      {/* Running Text Ticker */}
      <div
        className="zentry-ticker-wrap"
        style={{
          display: 'flex',
          alignItems: 'center',
          height: '34px',
          backgroundColor: '#F8FAFC',
          borderRadius: '8px',
          overflow: 'hidden',
          marginBottom: '14px',
          border: '1px solid #E2E8F0',
        }}
        title="Arahkan kursor atau tahan untuk menjeda"
      >
        <div
          style={{
            flexShrink: 0,
            height: '100%',
            padding: '0 12px',
            backgroundColor: '#F1F5F9',
            borderRight: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            fontSize: '0.72rem',
            fontWeight: 700,
            color: '#334155',
          }}
        >
          Info
        </div>
        <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
          <div className="zentry-ticker-track">
            {[...tickerItems, ...tickerItems].map((text, idx) => (
              <span
                key={idx}
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  color: '#475569',
                  paddingRight: '28px',
                }}
              >
                {text}
                <span style={{ color: '#CBD5E1', marginLeft: '28px' }}>|</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile-First 2x2 Quick Actions (Memudahkan Sales di HP tanpa scroll jauh) */}
      <div className="hidden-desktop mobile-grid-2" style={{ gap: '8px', marginBottom: '14px' }}>
        <Link
          href="/sales/form"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '11px 12px',
            borderRadius: '9px',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '0.8rem',
          }}
        >
          <FilePlus2 size={16} color="#FFFFFF" style={{ flexShrink: 0 }} />
          <span style={{ lineHeight: 1.2 }}>Form Regular</span>
        </Link>
        <Link
          href="/sales/jms"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '11px 12px',
            borderRadius: '9px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #CBD5E1',
            color: '#0F172A',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '0.8rem',
          }}
        >
          <MapPin size={16} color="#0F172A" style={{ flexShrink: 0 }} />
          <span style={{ lineHeight: 1.2 }}>Khusus Area PIK</span>
        </Link>
        <Link
          href="/timestamp"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '10px 12px',
            borderRadius: '9px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            color: '#334155',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '0.78rem',
          }}
        >
          <Camera size={15} color="#475569" style={{ flexShrink: 0 }} />
          <span>Timestamp Foto</span>
        </Link>
        <Link
          href="/sales/history"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '10px 12px',
            borderRadius: '9px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            color: '#334155',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '0.78rem',
          }}
        >
          <History size={15} color="#475569" style={{ flexShrink: 0 }} />
          <span>Riwayat &amp; Draft</span>
        </Link>
      </div>

      {/* Toolbar: Quick Date Presets + Expandable Advanced Filter + Export */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        marginBottom: showFilters ? '12px' : '16px',
        backgroundColor: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: '10px',
        padding: '10px 14px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#64748B', fontWeight: 600, marginRight: '4px' }}>
            <Calendar size={14} />
            <span>{startDate || endDate ? `${formatShortDate(startDate)} – ${formatShortDate(endDate)}` : 'Semua Waktu'}</span>
          </div>
          {[
            { key: 'today', label: 'Hari Ini' },
            { key: '7d', label: '7 Hari' },
            { key: 'month', label: 'Bulan Ini' },
            { key: 'all', label: 'Semua' },
          ].map((item) => {
            const active = activePreset === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => applyDatePreset(item.key as any)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  border: `1px solid ${active ? '#0F172A' : '#E2E8F0'}`,
                  backgroundColor: active ? '#0F172A' : '#F8FAFC',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowFilters(prev => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '7px',
              border: `1px solid ${showFilters || customFilterCount > 0 ? '#0F172A' : '#CBD5E1'}`,
              backgroundColor: showFilters ? '#0F172A' : '#FFFFFF',
              color: showFilters ? '#FFFFFF' : '#0F172A',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <SlidersHorizontal size={13} />
            <span>Filter Lanjutan{customFilterCount > 0 ? ` (${customFilterCount})` : ''}</span>
            {showFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {role && currentUserId && usersList && (
            <ExportExcelButton role={role as any} currentUserId={currentUserId} usersList={usersList} />
          )}
        </div>
      </div>

      {/* Expandable Global Filters */}
      {showFilters && (
        <GlobalFilter
          startDate={startDate} setStartDate={setStartDate}
          endDate={endDate} setEndDate={setEndDate}
          selectedPackages={selectedPackages} handlePackageToggle={handlePackageToggle}
          allAvailableServices={allAvailableServices} selectedServices={selectedServices} setSelectedServices={setSelectedServices}
        />
      )}

      {/* 4-Card KPI Summary Strip (2x2 on mobile, 4-col on desktop) */}
      <div className="mobile-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '18px' }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(12px, 2.5vw, 16px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '4px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B' }}>
              Terkirim
            </span>
            <Users size={14} color="#94A3B8" />
          </div>
          <div style={{ fontSize: 'clamp(1.25rem, 4vw, 1.55rem)', fontWeight: 700, color: '#0F172A', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
            {sentSubmissions.length}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '6px', display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
            <span>Hari ini: <strong style={{ color: '#0F172A' }}>{todaySentCount}</strong></span>
            <Link href="/sales/history" style={{ color: '#334155', fontWeight: 600, textDecoration: 'none' }}>Lihat riwayat</Link>
          </div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(12px, 2.5vw, 16px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '4px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B' }}>
              Draft
            </span>
            <FileEdit size={14} color="#94A3B8" />
          </div>
          <div style={{ fontSize: 'clamp(1.25rem, 4vw, 1.55rem)', fontWeight: 700, color: '#0F172A', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
            {draftSubmissions.length}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '6px' }}>
            {draftSubmissions.length > 0 ? (
              <Link
                href={draftSubmissions[0]?.id ? `/sales/form?draft_id=${draftSubmissions[0].id}` : '/sales/history'}
                style={{ color: '#334155', fontWeight: 600, textDecoration: 'none' }}
              >
                Lanjutkan draft
              </Link>
            ) : (
              <span>Tidak ada draft</span>
            )}
          </div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(12px, 2.5vw, 16px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '4px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B' }}>
              Nilai Transaksi
            </span>
            <Wallet size={14} color="#94A3B8" />
          </div>
          <div style={{ fontSize: 'clamp(1.05rem, 3.6vw, 1.45rem)', fontWeight: 700, color: '#0F172A', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', wordBreak: 'break-word' }}>
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(totalRevenue)}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '6px', wordBreak: 'break-word' }}>
            Rata-rata: <strong style={{ color: '#0F172A' }}>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(avgRevenue)}</strong>
          </div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(12px, 2.5vw, 16px)', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '4px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B' }}>
              Status Pemasangan
            </span>
            <CheckCircle2 size={14} color="#94A3B8" />
          </div>
          <div style={{ fontSize: 'clamp(1.25rem, 4vw, 1.55rem)', fontWeight: 700, color: '#0F172A', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
            {completedCount}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '6px', display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
            <span>Terlaksana</span>
            <span>Pending: <strong style={{ color: '#0F172A' }}>{pendingCount}</strong></span>
          </div>
        </div>
      </div>

      {/* Row 2: Daily Activity Chart + Package Composition */}
      <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: '16px', marginBottom: '18px', alignItems: 'stretch' }}>
        {/* Left: Tren Input Harian */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>
              Grafik Aktivitas Harian
            </h3>
            <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>
              14 hari terakhir
            </span>
          </div>
          <div style={{ padding: '14px 16px 10px 8px', flex: 1, minHeight: '220px' }}>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={dailyTrendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={{ stroke: '#E2E8F0' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '0.8rem' }}
                  labelStyle={{ fontWeight: 700, color: '#0F172A' }}
                />
                <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
                <Bar dataKey="terkirim" name="Terkirim" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="draft" name="Draft" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Komposisi Paket */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>
              Komposisi Paket
            </h3>
            <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>
              {pieSource.length} data
            </span>
          </div>

          <div style={{ padding: '14px 16px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {filteredSubmissions.length === 0 ? (
              <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '0.82rem' }}>
                Belum ada data pada periode ini
              </div>
            ) : isLineChart ? (
              <div style={{ height: '210px', width: '100%', minWidth: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#0F172A' }}
                    />
                    <Legend verticalAlign="top" height={30} />
                    {lineKeys.map((key, i) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        name={key}
                        stroke={COLORS[i % COLORS.length]}
                        strokeWidth={2.5}
                        dot={{ r: 3.5, strokeWidth: 2 }}
                        activeDot={{ r: 5, strokeWidth: 2 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', width: '132px', height: '132px', flexShrink: 0, margin: '0 auto' }}>
                  <PieChart width={132} height={132}>
                    <Pie
                      data={pieData}
                      cx={66}
                      cy={66}
                      innerRadius={40}
                      outerRadius={58}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`${value} Pelanggan`, 'Jumlah']}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 6px 16px rgba(0,0,0,0.08)' }}
                    />
                  </PieChart>
                  <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center',
                    pointerEvents: 'none'
                  }}>
                    <div style={{ fontSize: '1.2rem', color: '#0F172A', fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                      {pieSource.length}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>Total</div>
                  </div>
                </div>

                <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '190px', overflowY: 'auto' }}>
                  {pieData.map((entry, idx) => {
                    const totalCount = pieSource.length || 1;
                    const percentage = Math.round((entry.value / totalCount) * 100);
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', color: '#334155', fontWeight: 500, minWidth: 0 }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: entry.color, flexShrink: 0, marginTop: '4px' }} />
                            <span style={{ lineHeight: 1.35 }}>{entry.name}</span>
                          </div>
                          <div style={{ fontWeight: 700, color: '#0F172A', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                            {entry.value} ({percentage}%)
                          </div>
                        </div>
                        <div style={{ width: '100%', height: '5px', backgroundColor: '#F1F5F9', borderRadius: '99px', overflow: 'hidden' }}>
                          <div style={{ width: `${percentage}%`, height: '100%', backgroundColor: entry.color, borderRadius: '99px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Recent Submissions Table (Full-width cleanly without duplicate shortcut list) */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>
              Daftar Pendaftaran Terbaru
            </h3>
            <Link
              href="/sales/history"
              style={{
                color: '#334155',
                fontSize: '0.78rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Lihat semua
            </Link>
          </div>

          {filteredSubmissions && filteredSubmissions.length > 0 ? (
            <>
              {/* Desktop Table */}
              <div className="hidden-mobile" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '520px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
                      <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Pelanggan</th>
                      <th style={{ padding: '10px 12px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Paket & Promo</th>
                      <th style={{ padding: '10px 12px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Waktu</th>
                      <th style={{ padding: '10px 12px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                      <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubmissions.slice(0, 8).map((sub, idx, arr) => (
                      <tr
                        key={sub.id}
                        style={{
                          borderBottom: idx === arr.length - 1 ? 'none' : '1px solid #F1F5F9',
                        }}
                      >
                        <td style={{ padding: '11px 16px', fontSize: '0.84rem', fontWeight: 700, color: '#0F172A' }}>
                          <Link href={`/sales/form?draft_id=${sub.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                            {sub.nama_lengkap || 'Tanpa Nama'}
                          </Link>
                        </td>
                        <td style={{ padding: '11px 12px', fontSize: '0.8rem', color: '#475569' }}>
                          {getFullPackageName(sub)}
                        </td>
                        <td style={{ padding: '11px 12px', fontSize: '0.78rem', color: '#64748B', whiteSpace: 'nowrap' }}>
                          {formatRowDateTime(sub.created_at)}
                        </td>
                        <td style={{ padding: '11px 12px' }}>
                          {(() => {
                            const badge = getStatusMeta(sub);
                            return (
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  backgroundColor: badge.bg,
                                  color: badge.color,
                                }}
                              >
                                {badge.label}
                              </span>
                            );
                          })()}
                        </td>
                        <td style={{ padding: '11px 16px', fontSize: '0.82rem', fontWeight: 700, color: '#0F172A', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                          {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(sub.biaya_total || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Card List (Zero Horizontal Scroll) */}
              <div className="hidden-desktop" style={{ display: 'flex', flexDirection: 'column' }}>
                {filteredSubmissions.slice(0, 8).map((sub, idx, arr) => (
                  <Link
                    key={sub.id}
                    href={`/sales/form?draft_id=${sub.id}`}
                    style={{
                      display: 'block',
                      padding: '12px 14px',
                      borderBottom: idx === arr.length - 1 ? 'none' : '1px solid #F1F5F9',
                      textDecoration: 'none',
                      color: 'inherit',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0F172A', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sub.nama_lengkap || 'Tanpa Nama'}
                      </span>
                      {(() => {
                        const badge = getStatusMeta(sub);
                        return (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              flexShrink: 0,
                              backgroundColor: badge.bg,
                              color: badge.color,
                            }}
                          >
                            {badge.label}
                          </span>
                        );
                      })()}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.35, marginBottom: '6px' }}>
                      {getFullPackageName(sub)}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                      <span style={{ color: '#94A3B8' }}>{formatRowDateTime(sub.created_at)}</span>
                      <span style={{ fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>
                        {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(sub.biaya_total || 0))}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: '#94A3B8', fontSize: '0.84rem' }}>
              Belum ada pendaftaran pada periode ini.
            </div>
          )}
      </div>
    </>
  );
}
