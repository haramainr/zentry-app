"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Clock, CheckCircle2, Search, Filter,
  RotateCcw, MoreVertical, ChevronLeft, ChevronRight, FolderOpen,
  Globe, FileText, Check, Copy, ArrowUpRight, Edit, Trash2,
  SlidersHorizontal, ChevronDown, ChevronUp, Plus
} from "lucide-react";
import Select from "react-select";
import { PACKAGES_DATA } from "@/lib/packagesData";

function getSalesName(sub: any): string {
  if (sub.sales_name_manual) return sub.sales_name_manual;
  if (sub.vas) {
    try {
      const v = typeof sub.vas === 'string' ? JSON.parse(sub.vas) : sub.vas;
      if (v && v.salesNameManual) return v.salesNameManual;
    } catch {
      // ignore invalid json
    }
  }
  return "-";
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

  // Dropdown More Menu State
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, dateFilter, selectedPackages, selectedServices]);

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
    const pkgs = new Set<string>();

    if (PACKAGES_DATA) {
      Object.keys(PACKAGES_DATA).forEach(area => {
        const areaData = PACKAGES_DATA[area];
        let hasValidCategory = false;

        if (selectedPackages.Fiber && areaData['Fiber Reguler']) hasValidCategory = true;
        if (selectedPackages.Safe && areaData['Fiber Safe']) hasValidCategory = true;
        if (selectedPackages.Soho && areaData['Fiber Soho']) hasValidCategory = true;

        if (hasValidCategory) pkgs.add(area);
      });
    }

    submissionsData.forEach(sub => {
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
        const subDate = new Date(sub.created_at).toISOString().split('T')[0];
        matchDate = subDate === dateFilter;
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

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Apakah Anda yakin ingin menghapus data ini?')) return;

    try {
      const res = await fetch('/api/delete-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        setSubmissionsData(prev => prev.filter(sub => sub.id !== id));
        setActiveDropdownId(null);
      } else {
        alert('Gagal menghapus data: ' + data.error);
      }
    } catch {
      alert('Terjadi kesalahan saat menghapus data.');
    }
  };

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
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
        <Link
          href="/sales/form"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '9px 14px',
            borderRadius: '8px',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            fontSize: '0.82rem',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          <Plus size={15} />
          <span>Pendaftaran Baru</span>
        </Link>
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
          backgroundColor: '#E2E8F0',
          padding: '4px',
          borderRadius: '10px',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '4px',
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
                  padding: '8px 10px',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: active ? '#0F172A' : 'transparent',
                  color: active ? '#FFFFFF' : '#475569',
                  fontWeight: active ? 700 : 600,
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
                  backgroundColor: active ? 'rgba(255, 255, 255, 0.2)' : '#CBD5E1',
                  color: active ? '#FFFFFF' : '#1E293B',
                  fontSize: '0.72rem',
                  fontWeight: 700,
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
        overflow: 'hidden',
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
            <div className="hidden-mobile" style={{ overflowX: 'auto', width: '100%' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '820px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tanggal</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Nama Pelanggan</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Nama Sales</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Paket Layanan</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Sumber</th>
                    <th style={{ padding: '13px 16px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {currentData.map((sub, idx) => {
                    const isDraft = sub.is_draft === true;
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
                          {getSalesName(sub)}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.85rem', color: '#1E293B', fontWeight: 600 }}>
                          {getPackageLabel(sub)}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          {isDraft ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '5px',
                              padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700,
                              backgroundColor: '#FEF3C7', color: '#B45309',
                            }}>
                              <Clock size={13} />
                              <span>Draft</span>
                            </span>
                          ) : (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '5px',
                              padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700,
                              backgroundColor: '#DCFCE7', color: '#15803D',
                            }}>
                              <CheckCircle2 size={13} />
                              <span>Terkirim</span>
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: '0.82rem', color: '#64748B' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Globe size={14} color="#94A3B8" />
                            <span>Form Online</span>
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right', position: 'relative' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Link
                              href={`/sales/form?draft_id=${sub.id}`}
                              style={{
                                padding: '7px 14px', borderRadius: '7px',
                                backgroundColor: isDraft ? '#0F172A' : '#F8FAFC',
                                border: isDraft ? '1px solid #0F172A' : '1px solid #CBD5E1',
                                color: isDraft ? '#FFFFFF' : '#334155',
                                fontWeight: 600, fontSize: '0.8rem',
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px',
                              }}
                            >
                              <span>{isDraft ? 'Lanjutkan' : 'Lihat Detail'}</span>
                              {isDraft && <ArrowUpRight size={14} />}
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
                              <div style={{
                                position: 'absolute', right: '16px', top: '48px', zIndex: 50,
                                backgroundColor: '#FFFFFF', borderRadius: '10px',
                                border: '1px solid #E2E8F0', boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
                                padding: '6px', minWidth: '185px', textAlign: 'left',
                              }}>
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
                                  href={`/sales/form?draft_id=${sub.id}`}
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

                                <button
                                  type="button"
                                  onClick={(e) => handleDelete(e, sub.id)}
                                  style={{
                                    width: '100%', padding: '8px 12px', borderRadius: '6px',
                                    backgroundColor: 'transparent', border: 'none', color: '#EF4444',
                                    fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                  }}
                                >
                                  <Trash2 size={15} />
                                  <span>Hapus Data</span>
                                </button>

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
                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                          {formatSubmissionDate(sub.created_at)}
                        </div>
                      </div>
                      {isDraft ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0,
                          padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700,
                          backgroundColor: '#FEF3C7', color: '#B45309',
                        }}>
                          <Clock size={12} />
                          <span>Draft</span>
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0,
                          padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700,
                          backgroundColor: '#DCFCE7', color: '#15803D',
                        }}>
                          <CheckCircle2 size={12} />
                          <span>Terkirim</span>
                        </span>
                      )}
                    </div>

                    {/* Middle: Package & Sales */}
                    <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: '8px', padding: '8px 10px', fontSize: '0.8rem' }}>
                      <div style={{ fontWeight: 600, color: '#1E293B', lineHeight: 1.35 }}>
                        {getPackageLabel(sub)}
                      </div>
                      {salesName !== '-' && (
                        <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '3px' }}>
                          Sales: <strong style={{ color: '#334155' }}>{salesName}</strong>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Buttons */}
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <Link
                        href={`/sales/form?draft_id=${sub.id}`}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: '7px',
                          backgroundColor: isDraft ? '#0F172A' : '#F8FAFC',
                          border: isDraft ? '1px solid #0F172A' : '1px solid #CBD5E1',
                          color: isDraft ? '#FFFFFF' : '#0F172A',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                      >
                        <span>{isDraft ? 'Lanjutkan Draft' : 'Lihat / Edit'}</span>
                        <ArrowUpRight size={14} />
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

                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, sub.id)}
                        title="Hapus Data"
                        style={{
                          padding: '8px 10px',
                          borderRadius: '7px',
                          border: '1px solid #FECACA',
                          backgroundColor: '#FEF2F2',
                          color: '#DC2626',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div style={{
              padding: '14px 16px', borderTop: '1px solid #E2E8F0', backgroundColor: '#F8FAFC',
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
