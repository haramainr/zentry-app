"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  Download,
  Search,
  RefreshCw,
  FileSpreadsheet,
  Calendar,
  Filter,
  Trash2,
  UploadCloud,
} from "lucide-react";

interface ExportRow {
  id: string;
  created_at: string;
  waktu_generate: string;
  is_draft: boolean;
  nama_lengkap: string;
  nik: string;
  tanggal_lahir: string;
  alamat: string;
  no_hp: string;
  username: string;
  service: string;
  nama_sales: string;
  nama_tl: string;
}

function toWibDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function DeveloperExportClient() {
  const todayStr = toWibDateStr(new Date());
  const firstDayMonthStr = (() => {
    const d = new Date();
    return toWibDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
  })();
  const sevenDaysAgoStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toWibDateStr(d);
  })();

  const [rows, setRows] = useState<ExportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [includeDrafts, setIncludeDrafts] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTl, setSelectedTl] = useState("Semua");
  const [selectedSales, setSelectedSales] = useState("Semua");

  const fetchExportRows = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (includeDrafts) params.set("includeDrafts", "true");

      const res = await fetch(`/api/admin/export-submissions?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memuat data.");
      }
      setRows(Array.isArray(data.rows) ? data.rows : []);
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, includeDrafts]);

  useEffect(() => {
    fetchExportRows();
  }, [fetchExportRows]);

  const tlOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.nama_tl && r.nama_tl !== "-") set.add(r.nama_tl);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const salesOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.nama_sales && r.nama_sales !== "-") set.add(r.nama_sales);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedTl !== "Semua" && r.nama_tl !== selectedTl) return false;
      if (selectedSales !== "Semua" && r.nama_sales !== selectedSales) return false;
      if (!q) return true;
      return (
        r.nama_lengkap.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.no_hp.toLowerCase().includes(q) ||
        r.username.toLowerCase().includes(q) ||
        r.service.toLowerCase().includes(q) ||
        r.alamat.toLowerCase().includes(q) ||
        r.nama_sales.toLowerCase().includes(q) ||
        r.nama_tl.toLowerCase().includes(q) ||
        (r.waktu_generate || "").toLowerCase().includes(q)
      );
    });
  }, [rows, searchTerm, selectedTl, selectedSales]);

  const applyPreset = (preset: "all" | "today" | "7d" | "month") => {
    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "today") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "7d") {
      setStartDate(sevenDaysAgoStr);
      setEndDate(todayStr);
    } else {
      setStartDate(firstDayMonthStr);
      setEndDate(todayStr);
    }
  };

  const activePreset =
    !startDate && !endDate
      ? "all"
      : startDate === todayStr && endDate === todayStr
        ? "today"
        : startDate === sevenDaysAgoStr && endDate === todayStr
          ? "7d"
          : startDate === firstDayMonthStr && endDate === todayStr
            ? "month"
            : "custom";

  const handleDownloadExcel = () => {
    if (filteredRows.length === 0) {
      alert("Tidak ada data untuk di-export.");
      return;
    }

    const excelData = filteredRows.map((r) => ({
      "Nama Lengkap": r.nama_lengkap,
      Username: r.username,
      Service: r.service,
      NIK: r.nik,
      "Tanggal Lahir": r.tanggal_lahir,
      Alamat: r.alamat,
      "No HP": r.no_hp,
      "Nama Sales": r.nama_sales,
      "Nama TL": r.nama_tl,
      "Waktu Generate": r.waktu_generate,
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Enforce string type on NIK, No HP, and Waktu Generate cells
    for (let rowIdx = 1; rowIdx <= filteredRows.length; rowIdx++) {
      const nikCell = worksheet[XLSX.utils.encode_cell({ r: rowIdx, c: 3 })];
      if (nikCell) nikCell.t = "s";
      const phoneCell = worksheet[XLSX.utils.encode_cell({ r: rowIdx, c: 6 })];
      if (phoneCell) phoneCell.t = "s";
      const genTimeCell = worksheet[XLSX.utils.encode_cell({ r: rowIdx, c: 9 })];
      if (genTimeCell) genTimeCell.t = "s";
    }

    worksheet["!cols"] = [
      { wch: 28 }, // Nama Lengkap
      { wch: 24 }, // Username
      { wch: 20 }, // Service
      { wch: 20 }, // NIK
      { wch: 15 }, // Tanggal Lahir
      { wch: 48 }, // Alamat
      { wch: 18 }, // No HP
      { wch: 24 }, // Nama Sales
      { wch: 24 }, // Nama TL
      { wch: 19 }, // Waktu Generate
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data Pelanggan");

    const dateSuffix = startDate || endDate ? `${startDate || "awal"}_sd_${endDate || "akhir"}` : todayStr;
    XLSX.writeFile(workbook, `Tarikan_Data_ZentryX_${dateSuffix}.xlsx`);
  };

  const handleDeleteRow = async (row: ExportRow) => {
    const label = row.nama_lengkap || "(Tanpa Nama)";
    if (!confirm(`Hapus permanen riwayat "${label}" (Sales: ${row.nama_sales})? Tindakan ini tidak bisa dibatalkan.`)) {
      return;
    }

    setDeletingId(row.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/delete-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Gagal menghapus riwayat.");
      }
      setRows((prev) => prev.filter((item) => item.id !== row.id));
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan saat menghapus riwayat.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSyncToSheets = async () => {
    if (filteredRows.length === 0) {
      alert("Tidak ada data untuk dikirim.");
      return;
    }

    if (
      !confirm(
        `Kirim ${filteredRows.length} data yang tampil saat ini ke Google Sheet? Data yang sudah pernah masuk (Submission ID sama) otomatis dilewati agar tidak duplikat.`
      )
    ) {
      return;
    }

    setSyncingSheets(true);
    setErrorMsg(null);
    setSyncNotice(null);
    try {
      const res = await fetch("/api/admin/sync-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: filteredRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim data ke Google Sheet.");
      }

      const added = Number(data.added) || 0;
      const skipped = Number(data.skipped) || 0;
      setSyncNotice(
        `Sinkronisasi Google Sheet selesai: ${added} data baru ditambahkan${
          skipped > 0 ? `, ${skipped} data sudah ada & dilewati.` : "."
        }`
      );
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengirim data ke Google Sheet.");
    } finally {
      setSyncingSheets(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: "clamp(14px, 3vw, 28px)", color: "#FAFAFA" }}>
      {/* Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", marginBottom: "20px" }}>
        <div>
          <h1 className="h2" style={{ color: "#FAFAFA", margin: 0, fontSize: "clamp(1.25rem, 4vw, 1.65rem)" }}>
            Tarikan Data Excel
          </h1>
          <p style={{ color: "#A1A1AA", margin: "4px 0 0 0", fontSize: "0.86rem" }}>
            Export data pendaftaran yang sudah di-generate ke format Excel (.xlsx).
          </p>
        </div>

        <div className="mobile-full-width" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={fetchExportRows}
            disabled={loading || syncingSheets}
            style={{
              flex: "1 1 110px",
              padding: "9px 14px",
              borderRadius: "8px",
              border: "1px solid #27272A",
              backgroundColor: "#18181B",
              color: "#E4E4E7",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: loading || syncingSheets ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
            }}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSyncToSheets}
            disabled={loading || syncingSheets || filteredRows.length === 0}
            style={{
              flex: "1 1 180px",
              padding: "9px 14px",
              borderRadius: "8px",
              border: "1px solid rgba(59, 130, 246, 0.45)",
              backgroundColor: filteredRows.length === 0 ? "#18181B" : "rgba(59, 130, 246, 0.16)",
              color: filteredRows.length === 0 ? "#71717A" : "#93C5FD",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: loading || syncingSheets || filteredRows.length === 0 ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
            }}
          >
            <UploadCloud size={15} />
            <span>{syncingSheets ? "Mengirim..." : `Kirim ke Google Sheet (${filteredRows.length})`}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={loading || syncingSheets || filteredRows.length === 0}
            style={{
              flex: "1 1 170px",
              padding: "9px 16px",
              borderRadius: "8px",
              border: "none",
              backgroundColor: filteredRows.length === 0 ? "#27272A" : "#10B981",
              color: filteredRows.length === 0 ? "#71717A" : "#052E16",
              fontSize: "0.84rem",
              fontWeight: 700,
              cursor: loading || filteredRows.length === 0 ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "7px",
            }}
          >
            <Download size={15} />
            <span>Download Excel ({filteredRows.length})</span>
          </button>
        </div>
      </header>

      {/* Filter Panel */}
      <div
        style={{
          backgroundColor: "#111114",
          border: "1px solid #27272A",
          borderRadius: "10px",
          padding: "clamp(12px, 2.5vw, 18px)",
          marginBottom: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        {/* Row 1: Date Presets & Search */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.76rem", color: "#A1A1AA", fontWeight: 600, marginRight: "4px" }}>
              <Calendar size={14} /> Periode:
            </span>
            {[
              { key: "all", label: "Semua" },
              { key: "today", label: "Hari Ini" },
              { key: "7d", label: "7 Hari" },
              { key: "month", label: "Bulan Ini" },
            ].map((p) => {
              const active = activePreset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyPreset(p.key as any)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "6px",
                    border: `1px solid ${active ? "#FAFAFA" : "#27272A"}`,
                    backgroundColor: active ? "#FAFAFA" : "#18181B",
                    color: active ? "#09090B" : "#D4D4D8",
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.8rem", color: "#D4D4D8", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={includeDrafts}
              onChange={(e) => setIncludeDrafts(e.target.checked)}
            />
            <span>Sertakan Draft (Belum Generate)</span>
          </label>
        </div>

        {/* Row 2: Custom Date Range + TL + Sales + Search */}
        <div className="grid-mobile-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "10px", paddingTop: "10px", borderTop: "1px solid #18181B" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.72rem", color: "#71717A", marginBottom: "4px", fontWeight: 600 }}>Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: "7px", border: "1px solid #27272A", backgroundColor: "#09090B", color: "#FAFAFA", fontSize: "0.82rem", colorScheme: "dark" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.72rem", color: "#71717A", marginBottom: "4px", fontWeight: 600 }}>Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: "7px", border: "1px solid #27272A", backgroundColor: "#09090B", color: "#FAFAFA", fontSize: "0.82rem", colorScheme: "dark" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.72rem", color: "#71717A", marginBottom: "4px", fontWeight: 600 }}>Filter Nama TL</label>
            <select
              value={selectedTl}
              onChange={(e) => setSelectedTl(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: "7px", border: "1px solid #27272A", backgroundColor: "#09090B", color: "#FAFAFA", fontSize: "0.82rem" }}
            >
              <option value="Semua">Semua TL</option>
              {tlOptions.map((tl) => (
                <option key={tl} value={tl}>{tl}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.72rem", color: "#71717A", marginBottom: "4px", fontWeight: 600 }}>Filter Nama Sales</label>
            <select
              value={selectedSales}
              onChange={(e) => setSelectedSales(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: "7px", border: "1px solid #27272A", backgroundColor: "#09090B", color: "#FAFAFA", fontSize: "0.82rem" }}
            >
              <option value="Semua">Semua Sales</option>
              {salesOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.72rem", color: "#71717A", marginBottom: "4px", fontWeight: 600 }}>Cari Cepat</label>
            <div style={{ position: "relative" }}>
              <Search size={14} color="#71717A" style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                placeholder="Nama, NIK, No HP, Alamat..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ width: "100%", padding: "8px 10px 8px 30px", borderRadius: "7px", border: "1px solid #27272A", backgroundColor: "#09090B", color: "#FAFAFA", fontSize: "0.82rem" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Info Summary Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px", fontSize: "0.8rem", color: "#A1A1AA" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <FileSpreadsheet size={15} color="#34D399" />
          <span>
            Kolom Excel: <strong style={{ color: "#E4E4E7" }}>Nama Lengkap, Username, Service, NIK, Tanggal Lahir, Alamat, No HP (62...), Nama Sales, Nama TL, Waktu Generate</strong>
          </span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <Filter size={13} />
          <span>Menampilkan <strong style={{ color: "#FAFAFA" }}>{filteredRows.length}</strong> data</span>
        </div>
      </div>

      {syncNotice && (
        <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(16, 185, 129, 0.35)", backgroundColor: "rgba(16, 185, 129, 0.1)", color: "#6EE7B7", fontSize: "0.85rem", marginBottom: "14px" }}>
          {syncNotice}
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(239, 68, 68, 0.35)", backgroundColor: "rgba(239, 68, 68, 0.1)", color: "#FCA5A5", fontSize: "0.85rem", marginBottom: "14px" }}>
          {errorMsg}
        </div>
      )}

      {/* Preview Container */}
      <div style={{ backgroundColor: "#111114", border: "1px solid #27272A", borderRadius: "10px", overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#A1A1AA", fontSize: "0.88rem" }}>
            Memuat data pendaftaran...
          </div>
        ) : filteredRows.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#71717A", fontSize: "0.88rem" }}>
            Tidak ada data yang cocok dengan filter saat ini.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden-mobile table-responsive">
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", color: "#FAFAFA", minWidth: "900px" }}>
                <thead>
                  <tr style={{ backgroundColor: "#0C0C0E", borderBottom: "1px solid #27272A" }}>
                    <th style={{ padding: "12px 14px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Nama Lengkap</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Username</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Service</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>NIK</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Tgl Lahir</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Alamat</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>No HP (62)</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Nama Sales</th>
                    <th style={{ padding: "12px 14px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase" }}>Nama TL</th>
                    <th style={{ padding: "12px 12px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase", whiteSpace: "nowrap" }}>Waktu Generate</th>
                    <th style={{ padding: "12px 14px", fontSize: "0.74rem", fontWeight: 700, color: "#71717A", textTransform: "uppercase", textAlign: "right" }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      style={{
                        borderBottom: idx === filteredRows.length - 1 ? "none" : "1px solid #18181B",
                      }}
                    >
                      <td style={{ padding: "11px 14px", fontSize: "0.84rem", fontWeight: 600, color: "#FAFAFA" }}>
                        {row.nama_lengkap}
                        {row.is_draft && (
                          <span style={{ marginLeft: "6px", fontSize: "0.68rem", padding: "1px 6px", borderRadius: "4px", backgroundColor: "#27272A", color: "#FBBF24" }}>
                            Draft
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.8rem", color: "#93C5FD", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {row.username}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.8rem", color: "#E4E4E7", whiteSpace: "nowrap", fontWeight: 500 }}>
                        {row.service}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.8rem", color: "#D4D4D8", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {row.nik}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.8rem", color: "#D4D4D8", whiteSpace: "nowrap" }}>
                        {row.tanggal_lahir}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.79rem", color: "#A1A1AA", maxWidth: "280px", lineHeight: 1.4 }}>
                        {row.alamat}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.8rem", color: "#34D399", fontFamily: "monospace", whiteSpace: "nowrap", fontWeight: 600 }}>
                        {row.no_hp}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.82rem", color: "#E4E4E7" }}>
                        {row.nama_sales}
                      </td>
                      <td style={{ padding: "11px 14px", fontSize: "0.82rem", color: "#D4D4D8" }}>
                        {row.nama_tl}
                      </td>
                      <td style={{ padding: "11px 12px", fontSize: "0.78rem", color: "#A1A1AA", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {row.waktu_generate}
                      </td>
                      <td style={{ padding: "11px 14px", textAlign: "right", whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row)}
                          disabled={deletingId === row.id}
                          title="Hapus Riwayat"
                          style={{
                            padding: "5px 10px",
                            borderRadius: "6px",
                            border: "1px solid rgba(239, 68, 68, 0.35)",
                            backgroundColor: "rgba(239, 68, 68, 0.12)",
                            color: "#FCA5A5",
                            fontSize: "0.74rem",
                            fontWeight: 600,
                            cursor: deletingId === row.id ? "not-allowed" : "pointer",
                            opacity: deletingId === row.id ? 0.5 : 1,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <Trash2 size={13} />
                          <span>{deletingId === row.id ? "Menghapus..." : "Hapus"}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="hidden-desktop">
              {filteredRows.map((row, idx) => (
                <div
                  key={row.id}
                  style={{
                    padding: "14px",
                    borderBottom: idx === filteredRows.length - 1 ? "none" : "1px solid #27272A",
                    display: "flex",
                    flexDirection: "column",
                    gap: "7px",
                    fontSize: "0.8rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontWeight: 700, color: "#FAFAFA", fontSize: "0.9rem" }}>{row.nama_lengkap}</span>
                    <span style={{ fontFamily: "monospace", color: "#34D399", fontWeight: 600, fontSize: "0.78rem" }}>{row.no_hp}</span>
                  </div>
                  <div style={{ color: "#93C5FD", fontSize: "0.76rem", fontFamily: "monospace" }}>
                    Username: {row.username} &bull; <span style={{ color: "#E4E4E7", fontFamily: "inherit" }}>{row.service}</span>
                  </div>
                  <div style={{ color: "#A1A1AA", fontSize: "0.76rem", fontFamily: "monospace" }}>
                    NIK: {row.nik} &bull; Lahir: {row.tanggal_lahir}
                  </div>
                  <div style={{ color: "#71717A", fontSize: "0.74rem", fontFamily: "monospace" }}>
                    Generate: {row.waktu_generate} WIB
                  </div>
                  <div style={{ color: "#D4D4D8", fontSize: "0.78rem", lineHeight: 1.4 }}>
                    {row.alamat}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "6px", borderTop: "1px solid #18181B", fontSize: "0.75rem", color: "#A1A1AA" }}>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <span>Sales: <strong style={{ color: "#FAFAFA" }}>{row.nama_sales}</strong></span>
                      <span>TL: <strong style={{ color: "#FAFAFA" }}>{row.nama_tl}</strong></span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row)}
                      disabled={deletingId === row.id}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "6px",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                        backgroundColor: "rgba(239, 68, 68, 0.12)",
                        color: "#FCA5A5",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        cursor: deletingId === row.id ? "not-allowed" : "pointer",
                        opacity: deletingId === row.id ? 0.5 : 1,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <Trash2 size={12} />
                      <span>{deletingId === row.id ? "Menghapus..." : "Hapus"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
