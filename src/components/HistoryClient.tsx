"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search, Filter,
  RotateCcw, MoreVertical, ChevronLeft, ChevronRight, FolderOpen,
  FileText, Check, Copy, Edit,
  SlidersHorizontal, ChevronDown, ChevronUp, Plus, Trash2
} from "lucide-react";
import Select from "react-select";

function getSalesName(sub: any): string | null {
  if (sub.sales_name_manual) return sub.sales_name_manual;
  if (sub.vas) {
    try {
      const v = typeof sub.vas === 'string' ? JSON.parse(sub.vas) : sub.vas;
      if (v && v.salesNameManual) return v.salesNameManual;
    } catch {
      // ignore invalid json
    }
  }
  return null;
}

function getFormHref(sub: any): string {
  return `/sales/${sub.is_jms ? 'jms' : 'form'}?draft_id=${sub.id}`;
}

function getRouteInfo(sub: any): { label: string; isJms: boolean } {
  const isJms = Boolean(sub.is_jms);
  if (isJms) {
    return { label: sub.area || 'Area PIK', isJms: true };
  }
  return { label: sub.area && sub.area !== 'Regular FS' ? sub.area : 'Regular', isJms: false };
}

function getPackageLabel(sub: any): string {
  const promoPrefix = sub.promo ? `${sub.promo} ` : '';
  const serviceName =
    sub.paket_layanan === 'Fiber'
      ? 'CBN Fiber'
      : sub.paket_layanan === 'Safe'
        ? 'CBN Fiber Safe'
        : sub.paket_layanan === 'Soho'
          ? 'CBN Fiber Pro'
          : sub.paket_layanan || '-';
  const specSuffix = sub.paket_spec ? ` - ${sub.paket_spec}` : '';
  return `${promoPrefix}${serviceName}${specSuffix}`;
}

function formatSubmissionDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getJakartaDateKey(dateStr: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(dateStr));
}

export default function HistoryClient({ initialSubmissions }: { initialSubmissions: any[] }) {
  const [submissionsData, setSubmissionsData] = useState<any[]>(initialSubmissions);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [dateFilter, setDateFilter] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [selectedPackages, setSelectedPackages] = useState({
    Fiber: true,
    Safe: true,
    Soho: true
  });
  const [selectedServices, setSelectedServices] = useState<{ value: string; label: string }[]>([]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Dropdown More Menu & Delete State
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, dateFilter, selectedPackages, selectedServices]);

  useEffect(() => {
    if (!activeDropdownId) return;
    const handleClose = () => setActiveDropdownId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDropdownId(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeDropdownId]);

  const handlePackageToggle = (pkg: 'Fiber' | 'Safe' | 'Soho') => {
    setSelectedPackages(prev => ({
      ...prev,
      [pkg]: !prev[pkg]
    }));
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setStatusFilter("Semua");
    setDateFilter("");
    setSelectedPackages({ Fiber: true, Safe: true, Soho: true });
    setSelectedServices([]);
    setCurrentPage(1);
  };

  const allAvailableServices = useMemo(() => {
    const promoValues = new Set<string>();

    submissionsData.forEach(sub => {
      let matchCat = true;
      if (sub.paket_layanan === 'Fiber') matchCat = selectedPackages.Fiber;
      else if (sub.paket_layanan === 'Safe') matchCat = selectedPackages.Safe;
      else if (sub.paket_layanan === 'Soho') matchCat = selectedPackages.Soho;

      if (matchCat) {
        promoValues.add(sub.promo || 'Lainnya');
      }
    });

    return Array.from(promoValues).map(p => ({
      value: p,
      label: p === 'NAB' ? 'Regular FS (NAB)' : p,
    }));
  }, [submissionsData, selectedPackages]);

  const filteredSubmissions = useMemo(() => {
    return submissionsData.filter((sub) => {
      const matchName = sub.nama_lengkap
        ? sub.nama_lengkap.toLowerCase().includes(searchTerm.toLowerCase()) || sub.id.toLowerCase().includes(searchTerm.toLowerCase())
        : searchTerm === "" || sub.id.toLowerCase().includes(searchTerm.toLowerCase());

      let matchStatus = true;
      if (statusFilter === "Draft") {
        matchStatus = sub.is_draft === true;
      } else if (statusFilter === "Terkirim") {
        matchStatus = sub.is_draft === false;
      }

      let matchDate = true;
      if (dateFilter) {
        matchDate = getJakartaDateKey(sub.created_at) === dateFilter;
      }

      let matchPackage = true;
      if (sub.paket_layanan === 'Fiber' && !selectedPackages.Fiber) matchPackage = false;
      if (sub.paket_layanan === 'Safe' && !selectedPackages.Safe) matchPackage = false;
      if (sub.paket_layanan === 'Soho' && !selectedPackages.Soho) matchPackage = false;

      let matchService = true;
      if (selectedServices.length > 0) {
        const promoVal = sub.promo || 'Lainnya';
        matchService = selectedServices.some(s => s.value === promoVal);
      }

      return matchName && matchStatus && matchDate && matchPackage && matchService;
    });
  }, [submissionsData, searchTerm, statusFilter, dateFilter, selectedPackages, selectedServices]);

  const counts = useMemo(() => {
    const total = submissionsData.length;
    const terkirim = submissionsData.filter(s => !s.is_draft).length;
    const draft = submissionsData.filter(s => s.is_draft).length;
    return { total, terkirim, draft };
  }, [submissionsData]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / pageSize));
  const currentData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSubmissions.slice(start, start + pageSize);
  }, [filteredSubmissions, currentPage, pageSize]);

  const activeAdvancedFilterCount =
    (dateFilter ? 1 : 0) +
    (!selectedPackages.Fiber || !selectedPackages.Safe || !selectedPackages.Soho ? 1 : 0) +
    (selectedServices.length > 0 ? 1 : 0);

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteDraft = async (e: React.MouseEvent, sub: any) => {
    e.stopPropagation();
    if (!sub.is_draft || deletingId) return;
    const label = sub.nama_lengkap || 'Tanpa Nama';
    if (!window.confirm(`Hapus draft atas nama "${label}"? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }

    setDeletingId(sub.id);
    try {
      const res = await fetch('/api/delete-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sub.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.error || 'Gagal menghapus draft.');
        return;
      }
      setSubmissionsData(prev => prev.filter(item => item.id !== sub.id));
      setActiveDropdownId(null);
    } catch {
      alert('Terjadi kesalahan jaringan saat menghapus draft.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 28px)', backgroundColor: '#F8FAFC', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: '16px' }}>

      {/* Header Section */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid #E2E8F0' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.6rem)', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.4px' }}>
            Riwayat &amp; Draft
          </h1>
          <p className="hidden-mobile" style={{ fontSize: '0.88rem', color: '#64748B', margin: 0, marginTop: '3px', fontWeight: 500 }}>
            Kelola pendaftaran pelanggan dan lanjutkan draft tersimpan.
          </p>
        </div>
        <div className="mobile-grid-2" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Link
            href="/sales/form"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '8px',
              backgroundColor: '#0F172A',
              border: '1px solid #0F172A',
              color: '#FFFFFF',
              fontSize: '0.82rem',
              fontWeight: 600,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <Plus size={15} />
            <span>Form Regular</span>
          </Link>
          <Link
            href="/sales/jms"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              color: '#0F172A',
              fontSize: '0.82rem',
              fontWeight: 600,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <Plus size={15} />
            <span>Form Area PIK</span>
          </Link>
        </div>
      </header>

      {/* Search + Collapsible Filter Card */}
      <div style={{
        background: '#FFFFFF',
        borderRadius: '10px',
        border: '1px solid #E2E8F0',
        padding: 'clamp(12px, 2.5vw, 18px)',
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        {/* Top Row: Search + Mobile Toggle / Filter Button */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 0 }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Cari nama pelanggan atau ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                height: '42px',
                paddingLeft: '38px',
                paddingRight: '12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                fontSize: '0.9rem',
                color: '#0F172A',
                outline: 'none'
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters(prev => !prev)}
            style={{
              height: '42px',
              padding: '0 12px',
              borderRadius: '8px',
              border: `1px solid ${showAdvancedFilters || activeAdvancedFilterCount > 0 ? '#0F172A' : '#CBD5E1'}`,
              backgroundColor: showAdvancedFilters ? '#0F172A' : '#F8FAFC',
              color: showAdvancedFilters ? '#FFFFFF' : '#334155',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              flexShrink: 0,
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Filter{activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}</span>
            {showAdvancedFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {(searchTerm || statusFilter !== 'Semua' || activeAdvancedFilterCount > 0) && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                height: '42px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#475569',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                flexShrink: 0,
              }}
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Expandable Advanced Filters */}
        {showAdvancedFilters && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '12px', borderTop: '1px solid #F1F5F9' }}>
            <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '5px', textTransform: 'uppercase' }}>
                  Status
                </label>
                <div style={{ position: 'relative' }}>
                  <Filter size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none' }} />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{
                      width: '100%', height: '42px', paddingLeft: '36px', paddingRight: '28px',
                      borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF',
                      fontSize: '0.88rem', color: '#0F172A', outline: 'none', cursor: 'pointer', fontWeight: 500
                    }}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Draft">Draft (Belum Dikirim)</option>
                    <option value="Terkirim">Terkirim</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '5px', textTransform: 'uppercase' }}>
                  Tanggal Pendaftaran
                </label>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  style={{
                    width: '100%', height: '42px', padding: '0 12px',
                    borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF',
                    fontSize: '0.88rem', color: dateFilter ? '#0F172A' : '#64748B', outline: 'none', fontWeight: 500
                  }}
                />
              </div>
            </div>

            <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr', gap: '12px', alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>
                  Kategori Paket
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {[
                    { key: 'Fiber' as const, label: 'CBN Fiber' },
                    { key: 'Safe' as const, label: 'Fiber Safe' },
                    { key: 'Soho' as const, label: 'Fiber Pro' }
                  ].map((item) => {
                    const active = selectedPackages[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handlePackageToggle(item.key)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '6px',
                          padding: '7px 11px', borderRadius: '8px',
                          border: `1px solid ${active ? '#0F172A' : '#CBD5E1'}`,
                          backgroundColor: active ? '#F1F5F9' : '#FFFFFF',
                          color: active ? '#0F172A' : '#64748B',
                          fontSize: '0.8rem', fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{
                          width: '15px', height: '15px', borderRadius: '4px',
                          backgroundColor: active ? '#0F172A' : '#FFFFFF',
                          border: `1px solid ${active ? '#0F172A' : '#CBD5E1'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF'
                        }}>
                          {active && <Check size={10} strokeWidth={3} />}
                        </div>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>
                  Layanan / Servis Spesifik
                </label>
                <Select
                  instanceId="history-services-filter"
                  isMulti
                  name="services"
                  options={allAvailableServices}
                  className="basic-multi-select"
                  classNamePrefix="select"
                  placeholder="Semua Layanan..."
                  value={selectedServices}
                  onChange={(newValue) => setSelectedServices(newValue as any)}
                  styles={{
                    control: (base, state) => ({
                      ...base,
                      minHeight: '42px',
                      borderColor: state.isFocused ? '#0F172A' : '#CBD5E1',
                      borderRadius: '8px',
                      boxShadow: 'none',
                      backgroundColor: '#FFFFFF'
                    }),
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Segmented Control & Result Count */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div className="mobile-full-width" style={{
          backgroundColor: '#F1F5F9',
          border: '1px solid #E2E8F0',
          padding: '3px',
          borderRadius: '9px',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '3px',
          minWidth: '280px',
        }}>
          {[
            { id: 'Semua', label: 'Semua', count: counts.total },
            { id: 'Terkirim', label: 'Terkirim', count: counts.terkirim },
            { id: 'Draft', label: 'Draft', count: counts.draft }
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: active ? '1px solid #E2E8F0' : '1px solid transparent',
                  backgroundColor: active ? '#FFFFFF' : 'transparent',
                  boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.05)' : 'none',
                  color: active ? '#0F172A' : '#64748B',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{tab.label}</span>
                <span style={{
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  backgroundColor: active ? '#F1F5F9' : '#E2E8F0',
                  color: active ? '#0F172A' : '#475569',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                }}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 500 }}>
          Menampilkan <strong style={{ color: '#0F172A' }}>{filteredSubmissions.length}</strong> data
        </div>
      </div>

      {/* Main Content Card */}
      <div style={{
        background: '#FFFFFF',
        borderRadius: '10px',
        border: '1px solid #E2E8F0',
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {filteredSubmissions.length === 0 ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#F1F5F9',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8',
            }}>
              <FolderOpen size={30} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0, marginBottom: '4px' }}>Belum Ada Data Pendaftaran</h3>
              <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0, maxWidth: '380px', lineHeight: 1.45 }}>
                Tidak ada data yang cocok dengan filter saat ini.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                marginTop: '4px', padding: '9px 16px', borderRadius: '8px',
                backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1',
                color: '#334155', fontWeight: 600, fontSize: '0.82rem',
                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
              }}
            >
              <RotateCcw size={15} />
              <span>Atur Ulang Filter</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden-mobile" style={{ overflowX: activeDropdownId ? 'visible' : 'auto', width: '100%' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '820px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', borderTopLeftRadius: '10px' }}>Tanggal</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Nama Pelanggan</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Nama Sales</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Paket Layanan</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Jalur / Area</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right', borderTopRightRadius: '10px' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {currentData.map((sub, idx) => {
                    const isDraft = sub.is_draft === true;
                    const salesName = getSalesName(sub);
                    const routeInfo = getRouteInfo(sub);
                    const formHref = getFormHref(sub);
                    const openUpward = idx >= currentData.length - 2 && currentData.length > 2;
                    return (
                      <tr
                        key={sub.id}
                        style={{
                          borderBottom: idx === currentData.length - 1 ? 'none' : '1px solid #F1F5F9',
                          backgroundColor: '#FFFFFF'
                        }}
                      >
                        <td style={{ padding: '14px 16px', fontSize: '0.84rem', color: '#475569', whiteSpace: 'nowrap' }}>
                          {formatSubmissionDate(sub.created_at)}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.88rem', fontWeight: 700, color: '#0F172A' }}>
                          {sub.nama_lengkap || <span style={{ color: '#94A3B8', fontStyle: 'italic', fontWeight: 500 }}>Tanpa Nama</span>}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>
                          {salesName || <span style={{ color: '#94A3B8', fontStyle: 'italic', fontWeight: 400 }}>Belum diisi</span>}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.85rem', color: '#1E293B', fontWeight: 600 }}>
                          {getPackageLabel(sub)}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          {isDraft ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '6px',
                              padding: '3px 9px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600,
                              backgroundColor: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A',
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#D97706' }} />
                              <span>Draft</span>
                            </span>
                          ) : (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '6px',
                              padding: '3px 9px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600,
                              backgroundColor: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0',
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16A34A' }} />
                              <span>Terkirim</span>
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.82rem', whiteSpace: 'nowrap', fontWeight: routeInfo.isJms ? 600 : 500, color: routeInfo.isJms ? '#1D4ED8' : '#475569' }}>
                          {routeInfo.label}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right', position: 'relative' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Link
                              href={formHref}
                              style={{
                                padding: '6px 13px', borderRadius: '6px',
                                backgroundColor: isDraft ? '#F1F5F9' : '#FFFFFF',
                                border: isDraft ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                                color: isDraft ? '#0F172A' : '#475569',
                                fontWeight: 600, fontSize: '0.8rem',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {isDraft ? 'Lanjutkan' : 'Lihat Detail'}
                            </Link>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDropdownId(activeDropdownId === sub.id ? null : sub.id);
                              }}
                              style={{
                                width: '34px', height: '34px', borderRadius: '7px',
                                backgroundColor: activeDropdownId === sub.id ? '#E2E8F0' : 'transparent',
                                border: '1px solid transparent', color: '#475569', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}
                              title="Opsi Lainnya"
                            >
                              <MoreVertical size={17} />
                            </button>

                            {activeDropdownId === sub.id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  position: 'absolute',
                                  right: '16px',
                                  ...(openUpward ? { bottom: '46px' } : { top: '48px' }),
                                  zIndex: 50,
                                  backgroundColor: '#FFFFFF', borderRadius: '10px',
                                  border: '1px solid #E2E8F0', boxShadow: '0 10px 25px rgba(0, 0, 0, 0.12)',
                                  padding: '6px', minWidth: '195px', textAlign: 'left',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => handleCopyId(e, sub.id)}
                                  style={{
                                    width: '100%', padding: '8px 12px', borderRadius: '6px',
                                    backgroundColor: 'transparent', border: 'none', color: '#334155',
                                    fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                  }}
                                >
                                  {copiedId === sub.id ? <Check size={15} color="#10B981" /> : <Copy size={15} />}
                                  <span>{copiedId === sub.id ? "ID Tersalin!" : "Salin ID"}</span>
                                </button>

                                <Link
                                  href={formHref}
                                  style={{
                                    width: '100%', padding: '8px 12px', borderRadius: '6px',
                                    backgroundColor: 'transparent', color: '#334155',
                                    fontSize: '0.82rem', fontWeight: 600,
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                    textDecoration: 'none',
                                  }}
                                >
                                  <Edit size={15} />
                                  <span>Revisi / Edit Data</span>
                                </Link>

                                {sub.pdf_url && (
                                  <a
                                    href={sub.pdf_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      width: '100%', padding: '8px 12px', borderRadius: '6px',
                                      backgroundColor: 'transparent', color: '#0F172A',
                                      fontSize: '0.82rem', fontWeight: 600,
                                      display: 'flex', alignItems: 'center', gap: '8px',
                                      textDecoration: 'none',
                                    }}
                                  >
                                    <FileText size={15} />
                                    <span>Lihat Bukti PDF</span>
                                  </a>
                                )}

                                {isDraft && (
                                  <>
                                    <div style={{ height: '1px', backgroundColor: '#F1F5F9', margin: '4px 0' }} />
                                    <button
                                      type="button"
                                      disabled={deletingId === sub.id}
                                      onClick={(e) => handleDeleteDraft(e, sub)}
                                      style={{
                                        width: '100%', padding: '8px 12px', borderRadius: '6px',
                                        backgroundColor: 'transparent', border: 'none', color: '#DC2626',
                                        fontSize: '0.82rem', fontWeight: 600,
                                        cursor: deletingId === sub.id ? 'wait' : 'pointer',
                                        display: 'flex', alignItems: 'center', gap: '8px',
                                        opacity: deletingId === sub.id ? 0.6 : 1,
                                      }}
                                    >
                                      <Trash2 size={15} />
                                      <span>{deletingId === sub.id ? 'Menghapus...' : 'Hapus Draft'}</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (Zero Horizontal Scroll) */}
            <div className="hidden-desktop">
              {currentData.map((sub, idx) => {
                const isDraft = sub.is_draft === true;
                const salesName = getSalesName(sub);
                const routeInfo = getRouteInfo(sub);
                const formHref = getFormHref(sub);
                return (
                  <div
                    key={sub.id}
                    style={{
                      padding: '14px',
                      borderBottom: idx === currentData.length - 1 ? 'none' : '1px solid #E2E8F0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    {/* Top: Customer Name + Status Badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#0F172A', wordBreak: 'break-word' }}>
                          {sub.nama_lengkap || <span style={{ color: '#94A3B8', fontStyle: 'italic', fontWeight: 500 }}>Tanpa Nama</span>}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{formatSubmissionDate(sub.created_at)}</span>
                          <span>&middot;</span>
                          <span style={{ fontWeight: routeInfo.isJms ? 600 : 500, color: routeInfo.isJms ? '#1D4ED8' : '#475569' }}>
                            {routeInfo.label}
                          </span>
                        </div>
                      </div>
                      {isDraft ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0,
                          padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600,
                          backgroundColor: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A',
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#D97706' }} />
                          <span>Draft</span>
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0,
                          padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600,
                          backgroundColor: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0',
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#16A34A' }} />
                          <span>Terkirim</span>
                        </span>
                      )}
                    </div>

                    {/* Middle: Package & Sales */}
                    <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '7px', padding: '8px 10px', fontSize: '0.8rem' }}>
                      <div style={{ fontWeight: 600, color: '#1E293B', lineHeight: 1.35 }}>
                        {getPackageLabel(sub)}
                      </div>
                      {salesName && (
                        <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '3px' }}>
                          Sales: <strong style={{ color: '#334155' }}>{salesName}</strong>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Buttons */}
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <Link
                        href={formHref}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: '6px',
                          backgroundColor: isDraft ? '#F1F5F9' : '#FFFFFF',
                          border: isDraft ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                          color: isDraft ? '#0F172A' : '#475569',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isDraft ? 'Lanjutkan Draft' : 'Lihat / Edit'}
                      </Link>

                      <button
                        type="button"
                        onClick={(e) => handleCopyId(e, sub.id)}
                        title="Salin ID Submission"
                        style={{
                          padding: '8px 10px',
                          borderRadius: '7px',
                          border: `1px solid ${copiedId === sub.id ? '#10B981' : '#CBD5E1'}`,
                          backgroundColor: copiedId === sub.id ? '#ECFDF5' : '#FFFFFF',
                          color: copiedId === sub.id ? '#059669' : '#475569',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        {copiedId === sub.id ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedId === sub.id ? 'Tersalin' : 'ID'}</span>
                      </button>

                      {sub.pdf_url && (
                        <a
                          href={sub.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Lihat PDF"
                          style={{
                            padding: '8px 10px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: '#FFFFFF',
                            color: '#0F172A',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textDecoration: 'none',
                          }}
                        >
                          <FileText size={14} />
                        </a>
                      )}

                      {isDraft && (
                        <button
                          type="button"
                          disabled={deletingId === sub.id}
                          onClick={(e) => handleDeleteDraft(e, sub)}
                          title="Hapus Draft"
                          style={{
                            padding: '8px 10px',
                            borderRadius: '7px',
                            border: '1px solid #FECACA',
                            backgroundColor: '#FEF2F2',
                            color: '#DC2626',
                            cursor: deletingId === sub.id ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: deletingId === sub.id ? 0.6 : 1,
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div style={{
              padding: '14px 16px', borderTop: '1px solid #E2E8F0', backgroundColor: '#F8FAFC',
              borderBottomLeftRadius: '10px', borderBottomRightRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px'
            }}>
              <div style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 500 }}>
                <strong style={{ color: '#0F172A' }}>{(currentPage - 1) * pageSize + 1}</strong>–<strong style={{ color: '#0F172A' }}>{Math.min(currentPage * pageSize, filteredSubmissions.length)}</strong> dari <strong style={{ color: '#0F172A' }}>{filteredSubmissions.length}</strong> data
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <select
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                  style={{
                    height: '34px', padding: '0 10px', borderRadius: '7px',
                    border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF',
                    fontSize: '0.8rem', fontWeight: 600, color: '#334155',
                    cursor: 'pointer', outline: 'none'
                  }}
                >
                  <option value={10}>10 / hal</option>
                  <option value={25}>25 / hal</option>
                  <option value={50}>50 / hal</option>
                </select>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    style={{
                      width: '34px', height: '34px', borderRadius: '7px',
                      border: '1px solid #CBD5E1', backgroundColor: currentPage === 1 ? '#F1F5F9' : '#FFFFFF',
                      color: currentPage === 1 ? '#94A3B8' : '#334155', cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    title="Halaman Sebelumnya"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {[...Array(totalPages)].map((_, i) => {
                    const pageNum = i + 1;
                    if (pageNum === 1 || pageNum === totalPages || (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)) {
                      const active = pageNum === currentPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          style={{
                            minWidth: '34px', height: '34px', padding: '0 10px', borderRadius: '7px',
                            border: active ? '1px solid #0F172A' : '1px solid #CBD5E1',
                            backgroundColor: active ? '#0F172A' : '#FFFFFF',
                            color: active ? '#FFFFFF' : '#334155',
                            fontWeight: active ? 700 : 600, fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          {pageNum}
                        </button>
                      );
                    } else if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                      return <span key={pageNum} style={{ color: '#94A3B8', padding: '0 3px', fontSize: '0.8rem' }}>...</span>;
                    }
                    return null;
                  })}

                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    style={{
                      width: '34px', height: '34px', borderRadius: '7px',
                      border: '1px solid #CBD5E1', backgroundColor: currentPage === totalPages ? '#F1F5F9' : '#FFFFFF',
                      color: currentPage === totalPages ? '#94A3B8' : '#334155', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    title="Halaman Berikutnya"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

    </div>
  );
}
