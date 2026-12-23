"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Camera,
  Upload,
  MapPin,
  Map as MapIcon,
  Clock,
  Download,
  Share2,
  Copy,
  Check,
  Loader2,
  Search,
  RotateCcw,
  Image as ImageIcon,
  AlertCircle,
  LocateFixed,
} from 'lucide-react';

const MapPinPickerModal = dynamic(() => import('@/components/MapPinPickerModal'), {
  ssr: false,
});

type StampSize = 'small' | 'medium' | 'large';
type StampStyle = 'timemark' | 'compact';

const BULAN_ID_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const BULAN_ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getCurrentDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getCurrentTimeStr(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mi}:${ss}`;
}

function parseCoords(raw: string): { lat: number; lng: number } | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)$/);
  if (!m) return null;
  const lat = parseFloat(m[1]);
  const lng = parseFloat(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

function formatDegCoords(raw: string): string {
  const parsed = parseCoords(raw);
  if (!parsed) return raw.trim();
  const latDir = parsed.lat < 0 ? 'S' : 'N';
  const lngDir = parsed.lng < 0 ? 'W' : 'E';
  return `Koordinat: ${Math.abs(parsed.lat).toFixed(6)}°${latDir}, ${Math.abs(parsed.lng).toFixed(6)}°${lngDir}`;
}

function parseDateParts(dateStr: string): { dayNum: number; monthFull: string; monthShort: string; year: number; dayName: string } | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  return {
    dayNum: d,
    monthFull: BULAN_ID_FULL[m - 1] || String(m),
    monthShort: BULAN_ID_SHORT[m - 1] || String(m),
    year: y,
    dayName: HARI_ID[dt.getDay()] || '',
  };
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const result: string[] = [];

  for (const raw of rawLines) {
    const words = raw.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const MAX_PHOTO_EDGE = 1080;

function scaleToMaxEdge(width: number, height: number, maxEdge: number = MAX_PHOTO_EDGE) {
  if (Math.max(width, height) <= maxEdge) {
    return { width, height };
  }
  const ratio = maxEdge / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function drawSourceToCanvas(source: CanvasImageSource, rawW: number, rawH: number): HTMLCanvasElement {
  const { width, height } = scaleToMaxEdge(rawW, rawH);
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) throw new Error('Browser gagal menyiapkan kanvas foto.');
  ctx.drawImage(source, 0, 0, width, height);
  return offscreen;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca data foto.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca data foto dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

async function decodePhotoToLightweightCanvas(file: File): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp =
        file.size > 1_200_000
          ? await createImageBitmap(file, { resizeWidth: MAX_PHOTO_EDGE, resizeQuality: 'high' }).catch(() =>
              createImageBitmap(file)
            )
          : await createImageBitmap(file);
      try {
        return drawSourceToCanvas(bmp, bmp.width, bmp.height);
      } finally {
        bmp.close?.();
      }
    } catch {
      // Lanjut ke fallback Image / FileReader
    }
  }

  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(blobUrl);
    return drawSourceToCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  } catch {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(dataUrl);
    return drawSourceToCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function buildMiniMapCanvas(lat: number, lng: number, zoom: number = 16): Promise<HTMLCanvasElement | null> {
  const n = Math.pow(2, zoom);
  const xt = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yt = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const px = xt * 256;
  const py = yt * 256;
  const size = 240;
  const half = size / 2;

  const minTx = Math.floor((px - half) / 256);
  const maxTx = Math.floor((px + half) / 256);
  const minTy = Math.floor((py - half) / 256);
  const maxTy = Math.floor((py + half) / 256);

  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, size, size);

  const tileJobs: Promise<void>[] = [];
  let loadedCount = 0;

  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      tileJobs.push(
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(done, 5000);
          img.onload = () => {
            const dx = tx * 256 - (px - half);
            const dy = ty * 256 - (py - half);
            ctx.drawImage(img, dx, dy);
            loadedCount++;
            done();
          };
          img.onerror = done;
          img.src = `/api/map-tile?z=${zoom}&x=${tx}&y=${ty}`;
        })
      );
    }
  }

  await Promise.all(tileJobs);
  if (loadedCount === 0) return null;

  // Soft radar/location halo in center
  const cx = half;
  const cy = half;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 46, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.closePath();
  const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46);
  coneGrad.addColorStop(0, 'rgba(34, 197, 94, 0.45)');
  coneGrad.addColorStop(1, 'rgba(34, 197, 94, 0.05)');
  ctx.fillStyle = coneGrad;
  ctx.fill();

  // Blue map pin drop
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 11, Math.PI * 0.82, Math.PI * 2.18);
  ctx.lineTo(cx, cy + 2);
  ctx.closePath();
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // White inner dot of pin
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  return offscreen;
}

export default function TimestampPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [miniMapCanvas, setMiniMapCanvas] = useState<HTMLCanvasElement | null>(null);

  const [nowInit] = useState(() => new Date());
  const [dateValue, setDateValue] = useState(() => getCurrentDateStr(nowInit));
  const [timeValue, setTimeValue] = useState(() => getCurrentTimeStr(nowInit));
  const [showSeconds, setShowSeconds] = useState(false);

  const [shareLocInput, setShareLocInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [addressText, setAddressText] = useState('');
  const [coordText, setCoordText] = useState('');
  const [showCoords, setShowCoords] = useState(true);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [customNote, setCustomNote] = useState('');

  const [textSize, setTextSize] = useState<StampSize>('medium');
  const [stampStyle, setStampStyle] = useState<StampStyle>('timemark');

  const [coordCopied, setCoordCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    setImageLoading(true);
    setImageError(null);
    try {
      const resizedCanvas = await decodePhotoToLightweightCanvas(file);
      setSourceCanvas(resizedCanvas);
    } catch (err: any) {
      setSourceCanvas(null);
      const isHeic = /heic|heif/i.test(file.type || file.name || '');
      setImageError(
        isHeic
          ? 'Format foto kamera HP (HEIC) tidak didukung browser ini. Ubah pengaturan kamera ke JPEG/Kompatibel atau pilih foto lain.'
          : err?.message || 'Foto dari kamera gagal diproses. Coba ulangi atau pilih dari Galeri.'
      );
    } finally {
      setImageLoading(false);
      inputEl.value = '';
    }
  };

  // Fetch mini-map tile whenever valid coordinates exist and mini-map toggle is enabled
  useEffect(() => {
    if (!showMiniMap) {
      setMiniMapCanvas(null);
      return;
    }
    const parsed = parseCoords(coordText);
    if (!parsed) {
      setMiniMapCanvas(null);
      return;
    }
    let cancelled = false;
    buildMiniMapCanvas(parsed.lat, parsed.lng, 16).then((mapCanvas) => {
      if (!cancelled) setMiniMapCanvas(mapCanvas);
    });
    return () => {
      cancelled = true;
    };
  }, [coordText, showMiniMap]);

  const handleResetToNow = () => {
    const d = new Date();
    setDateValue(getCurrentDateStr(d));
    setTimeValue(getCurrentTimeStr(d));
  };

  const resolveLocation = useCallback(async (payload: { input?: string; lat?: number; lng?: number }) => {
    setLookupLoading(true);
    setLookupStatus(null);
    try {
      const res = await fetch('/api/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupStatus({ type: 'error', text: data.error || 'Gagal mencari alamat dari lokasi tersebut.' });
        return;
      }
      if (data.coordString) {
        setCoordText(data.coordString);
      }
      if (data.address) {
        setAddressText(data.address);
        setLookupStatus({ type: 'success', text: 'Koordinat, peta mini & alamat berhasil terisi otomatis.' });
      } else {
        setLookupStatus({
          type: 'success',
          text: 'Koordinat berhasil diambil, namun nama jalan tidak tersedia. Silakan ketik alamat secara manual.',
        });
      }
    } catch {
      setLookupStatus({ type: 'error', text: 'Terjadi gangguan koneksi saat mengambil alamat.' });
    } finally {
      setLookupLoading(false);
    }
  }, []);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setLookupStatus({ type: 'error', text: 'Browser tidak mendukung GPS.' });
      return;
    }
    setLookupLoading(true);
    setLookupStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolveLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLookupLoading(false);
        setLookupStatus({ type: 'error', text: 'Izin lokasi ditolak atau GPS tidak aktif di HP.' });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleShareLocPaste = (val: string) => {
    setShareLocInput(val);
    const trimmed = val.trim();
    if (!trimmed) return;
    const looksLikeMapUrl = /https?:\/\/(maps\.app\.goo\.gl|goo\.gl|maps\.google\.|www\.google\.com\/maps|maps\.apple\.com)/i.test(trimmed);
    const looksLikeCoords = /^-?\d{1,2}\.\d{3,}\s*[,;\s]\s*-?\d{1,3}\.\d{3,}$/.test(trimmed);
    if (looksLikeMapUrl || looksLikeCoords) {
      resolveLocation({ input: trimmed });
    }
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceCanvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetW = sourceCanvas.width;
    const targetH = sourceCanvas.height;

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

    const minDim = Math.min(targetW, targetH);
    const margin = Math.max(18, Math.round(minDim * 0.032));

    // 1. Mini-Map in Top-Left corner (no CBN Fiber logo!)
    if (showMiniMap && miniMapCanvas) {
      const mapSize = Math.max(110, Math.round(minDim * 0.24));
      const mapRadius = Math.max(8, Math.round(mapSize * 0.06));
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = Math.max(6, Math.round(mapSize * 0.06));
      ctx.shadowOffsetY = 3;

      drawRoundedRectPath(ctx, margin, margin, mapSize, mapSize, mapRadius);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.save();
      drawRoundedRectPath(ctx, margin, margin, mapSize, mapSize, mapRadius);
      ctx.clip();
      ctx.drawImage(miniMapCanvas, margin, margin, mapSize, mapSize);
      ctx.restore();

      // Subtle white border around mini-map
      drawRoundedRectPath(ctx, margin, margin, mapSize, mapSize, mapRadius);
      ctx.lineWidth = Math.max(2, Math.round(mapSize * 0.015));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.stroke();
      ctx.restore();
    }

    const sizeMult = textSize === 'small' ? 0.025 : textSize === 'large' ? 0.036 : 0.03;
    const bodySize = Math.max(15, Math.round(minDim * sizeMult));
    const bodyLineH = Math.round(bodySize * 1.32);
    const maxTextW = Math.round(targetW * 0.84);

    const tParts = (timeValue || '00:00:00').split(':');
    const hh = (tParts[0] || '00').padStart(2, '0');
    const mi = (tParts[1] || '00').padStart(2, '0');
    const ss = (tParts[2] || '00').padStart(2, '0');
    const timeDisplay = showSeconds ? `${hh}:${mi}:${ss}` : `${hh}:${mi}`;

    const dParts = parseDateParts(dateValue);
    const fullDateLine = dParts ? `${dParts.dayNum} ${dParts.monthFull} ${dParts.year}` : dateValue;
    const dayLine = dParts ? dParts.dayName : '';

    ctx.font = `500 ${bodySize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
    const bodyLines: string[] = [];
    if (addressText.trim()) {
      bodyLines.push(...wrapTextLines(ctx, addressText, maxTextW));
    }
    if (showCoords && coordText.trim()) {
      bodyLines.push(formatDegCoords(coordText));
    }
    if (customNote.trim()) {
      bodyLines.push(...wrapTextLines(ctx, customNote, maxTextW));
    }

    if (stampStyle === 'timemark') {
      const timeSize = Math.round(bodySize * 2.55);
      const dateMetaSize = Math.round(bodySize * 1.05);
      const dateMetaGap = Math.round(dateMetaSize * 1.32);
      const headerGap = Math.round(bodySize * 0.55);

      const bodyHeight = bodyLines.length * bodyLineH;
      const headerHeight = timeSize;
      const totalBlockH = headerHeight + (bodyLines.length > 0 ? headerGap + bodyHeight : 0);

      // Soft dark scrim across bottom edge so white text stays crisp
      const scrimHeight = Math.min(targetH * 0.45, totalBlockH + margin * 2.2);
      const grad = ctx.createLinearGradient(0, targetH - scrimHeight, 0, targetH);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, targetH - scrimHeight, targetW, scrimHeight);

      const bottomY = targetH - margin;
      const bodyStartY = bottomY - Math.max(0, bodyLines.length - 1) * bodyLineH;
      const headerBaselineY = bodyLines.length > 0
        ? bodyStartY - bodySize - headerGap
        : bottomY;

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = Math.max(4, Math.round(bodySize * 0.25));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 1.5;

      // Big Time (left)
      ctx.font = `600 ${timeSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(timeDisplay, margin, headerBaselineY);
      const timeWidth = ctx.measureText(timeDisplay).width;

      // Vertical bar separator
      const barGap = Math.round(bodySize * 0.45);
      const barX = margin + timeWidth + barGap;
      const barTop = headerBaselineY - Math.round(timeSize * 0.76);
      const barH = Math.round(timeSize * 0.8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fillRect(barX, barTop, Math.max(2, Math.round(bodySize * 0.1)), barH);

      // Date & Day stacked right of vertical bar
      const metaX = barX + Math.round(bodySize * 0.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${dateMetaSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
      const metaTopY = barTop + Math.round(dateMetaSize * 0.85);
      ctx.fillText(fullDateLine, metaX, metaTopY);
      if (dayLine) {
        ctx.fillText(dayLine, metaX, metaTopY + dateMetaGap);
      }

      // Address + Coordinate lines underneath
      ctx.font = `500 ${bodySize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
      bodyLines.forEach((line, idx) => {
        ctx.fillText(line, margin, bodyStartY + idx * bodyLineH);
      });

      ctx.restore();
    } else {
      // Compact single-block style
      const compactTime = dParts ? `${dParts.dayNum} ${dParts.monthShort} ${dParts.year} ${timeDisplay}` : timeDisplay;
      const allLines = [compactTime, ...bodyLines];
      const startY = targetH - margin - (allLines.length - 1) * bodyLineH;

      ctx.save();
      ctx.font = `600 ${bodySize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = Math.max(3, Math.round(bodySize * 0.22));
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1.5;

      allLines.forEach((line, idx) => {
        const y = startY + idx * bodyLineH;
        ctx.lineWidth = Math.max(1.5, bodySize * 0.08);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.strokeText(line, margin, y);
        ctx.fillText(line, margin, y);
      });
      ctx.restore();
    }
  }, [sourceCanvas, miniMapCanvas, showMiniMap, dateValue, timeValue, showSeconds, addressText, coordText, showCoords, customNote, textSize, stampStyle]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const getFileName = () => {
    const cleanDate = dateValue.replace(/-/g, '') || 'foto';
    const cleanTime = timeValue.replace(/:/g, '') || '000000';
    return `Timestamp_${cleanDate}_${cleanTime}.jpg`;
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsExporting(true);
    setShareHint(null);
    canvas.toBlob(
      (blob) => {
        setIsExporting(false);
        if (!blob) {
          setImageError('Gagal membuat file JPG dari preview. Coba muat ulang foto.');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = getFileName();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      'image/jpeg',
      0.9
    );
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsExporting(true);
    setShareHint(null);
    canvas.toBlob(
      async (blob) => {
        setIsExporting(false);
        if (!blob) {
          setImageError('Gagal menyiapkan foto untuk dibagikan.');
          return;
        }
        const file = new File([blob], getFileName(), { type: 'image/jpeg' });
        if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Foto Timestamp',
            });
            return;
          } catch (err: any) {
            if (err?.name === 'AbortError') return;
          }
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = getFileName();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setShareHint('Browser desktop tidak mendukung share langsung—foto sudah otomatis diunduh agar siap dikirim ke WhatsApp.');
      },
      'image/jpeg',
      0.9
    );
  };

  const handleCopyCoords = () => {
    if (!coordText.trim()) return;
    navigator.clipboard.writeText(coordText.trim());
    setCoordCopied(true);
    setTimeout(() => setCoordCopied(false), 2000);
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 32px)', backgroundColor: '#F8FAFC', minHeight: '100%' }}>
      <header style={{ marginBottom: 'clamp(16px, 3vw, 24px)' }}>
        <h1 style={{ fontSize: 'clamp(1.25rem, 4vw, 1.75rem)', fontWeight: 800, color: '#0F172A', margin: 0 }}>
          Timestamp Foto
        </h1>
        <p style={{ fontSize: 'clamp(0.825rem, 2.5vw, 0.95rem)', color: '#64748B', margin: '4px 0 0 0', lineHeight: 1.45 }}>
          Tambahkan waktu, peta lokasi, &amp; alamat otomatis pada foto kiriman pelanggan (dari ShareLoc WA) maupun foto lapangan.
        </p>
      </header>

      <div className="timestamp-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1fr)', gap: '20px', alignItems: 'start' }}>
        {/* Left Column: Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          {/* Step 1: Pilih Foto */}
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px 18px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ImageIcon size={16} color="#0F172A" />
              <span>1. Pilih Foto Pelanggan / Lapangan</span>
            </div>
            <div className="mobile-grid-2" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <label
                htmlFor="timestamp-gallery-input"
                style={{
                  flex: 1,
                  minWidth: '150px',
                  background: '#0F172A',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '11px 14px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: imageLoading ? 'not-allowed' : 'pointer',
                  opacity: imageLoading ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <Upload size={16} />
                <span>Pilih dari Galeri</span>
              </label>
              <label
                htmlFor="timestamp-camera-input"
                style={{
                  flex: 1,
                  minWidth: '140px',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '11px 14px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: imageLoading ? 'not-allowed' : 'pointer',
                  opacity: imageLoading ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <Camera size={16} />
                <span>Ambil Kamera</span>
              </label>
            </div>
            <input
              id="timestamp-gallery-input"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ position: 'fixed', top: '-9999px', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
            />
            <input
              id="timestamp-camera-input"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              style={{ position: 'fixed', top: '-9999px', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
            />
          </div>

          {/* Step 2: Lokasi Otomatis dari ShareLoc */}
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px 18px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={16} color="#0284C7" />
                <span>2. Lokasi &amp; Alamat Otomatis</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setIsMapPickerOpen(true)}
                  disabled={lookupLoading}
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    color: '#0F172A',
                    padding: '7px 12px',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: lookupLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!lookupLoading) e.currentTarget.style.background = '#F8FAFC';
                  }}
                  onMouseLeave={(e) => {
                    if (!lookupLoading) e.currentTarget.style.background = '#FFFFFF';
                  }}
                >
                  <MapIcon size={14} color="#0284C7" />
                  <span>Pilih di Peta</span>
                </button>
                <button
                  type="button"
                  onClick={handleUseMyGps}
                  disabled={lookupLoading}
                  style={{
                    background: lookupLoading ? '#38BDF8' : '#0284C7',
                    border: '1px solid #0369A1',
                    color: '#FFFFFF',
                    padding: '7px 12px',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: lookupLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!lookupLoading) e.currentTarget.style.background = '#0369A1';
                  }}
                  onMouseLeave={(e) => {
                    if (!lookupLoading) e.currentTarget.style.background = '#0284C7';
                  }}
                >
                  <LocateFixed size={14} />
                  <span>Pakai GPS Saya</span>
                </button>
              </div>
            </div>

            <div className="input-group" style={{ marginBottom: '12px' }}>
              <label className="input-label" style={{ fontSize: '0.78rem' }}>
                Tempel ShareLoc WA / Link Google Maps / Koordinat
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  className="input-field"
                  value={shareLocInput}
                  onChange={(e) => handleShareLocPaste(e.target.value)}
                  placeholder="https://maps.app.goo.gl/... atau -6.2088, 106.8456"
                  style={{ flex: 1, fontSize: '0.85rem' }}
                />
                <button
                  type="button"
                  onClick={() => resolveLocation({ input: shareLocInput })}
                  disabled={lookupLoading || !shareLocInput.trim()}
                  style={{
                    background: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0 14px',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    cursor: lookupLoading || !shareLocInput.trim() ? 'not-allowed' : 'pointer',
                    opacity: !shareLocInput.trim() ? 0.5 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                  }}
                >
                  {lookupLoading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                  <span>{lookupLoading ? 'Cari...' : 'Cari'}</span>
                </button>
              </div>
              {lookupStatus && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    fontSize: '0.78rem',
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '6px',
                    background: lookupStatus.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                    border: `1px solid ${lookupStatus.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
                    color: lookupStatus.type === 'success' ? '#047857' : '#B91C1C',
                  }}
                >
                  {lookupStatus.type === 'success' ? <Check size={14} style={{ marginTop: '2px', flexShrink: 0 }} /> : <AlertCircle size={14} style={{ marginTop: '2px', flexShrink: 0 }} />}
                  <span>{lookupStatus.text}</span>
                </div>
              )}
            </div>

            <div className="input-group" style={{ marginBottom: '12px' }}>
              <label className="input-label" style={{ fontSize: '0.78rem' }}>
                Alamat di Foto <span style={{ color: '#64748B', fontWeight: 400 }}>(otomatis terisi &amp; bisa diedit)</span>
              </label>
              <textarea
                className="input-field"
                rows={3}
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                placeholder={'Contoh:\nJl. Kakatua 2 No.24, RT.004/RW.013,\nJatibening, Kec. Pd. Gede, Kota Bks,\nJawa Barat 17412'}
                style={{ fontSize: '0.85rem', lineHeight: 1.45, resize: 'vertical' }}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap', gap: '8px' }}>
                <label className="input-label" style={{ fontSize: '0.78rem', margin: 0 }}>
                  Koordinat (Lat, Long)
                </label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: '#475569', cursor: 'pointer' }}>
                    <input type="checkbox" checked={showMiniMap} onChange={(e) => setShowMiniMap(e.target.checked)} />
                    <span>Peta Mini</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: '#475569', cursor: 'pointer' }}>
                    <input type="checkbox" checked={showCoords} onChange={(e) => setShowCoords(e.target.checked)} />
                    <span>Teks Koordinat</span>
                  </label>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  className="input-field"
                  value={coordText}
                  onChange={(e) => setCoordText(e.target.value)}
                  placeholder="-6.267348, 106.952382"
                  style={{ flex: 1, fontSize: '0.85rem' }}
                />
                {coordText.trim() && (
                  <button
                    type="button"
                    onClick={handleCopyCoords}
                    title="Salin koordinat untuk ditempel ke Form"
                    style={{
                      background: coordCopied ? '#ECFDF5' : '#F8FAFC',
                      border: `1px solid ${coordCopied ? '#10B981' : '#CBD5E1'}`,
                      color: coordCopied ? '#059669' : '#334155',
                      borderRadius: '8px',
                      padding: '0 12px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      flexShrink: 0,
                    }}
                  >
                    {coordCopied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{coordCopied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Step 3: Waktu & Tampilan */}
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px 18px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#0F172A" />
                <span>3. Tanggal, Jam &amp; Gaya Cap</span>
              </div>
              <button
                type="button"
                onClick={handleResetToNow}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  color: '#334155',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <RotateCcw size={12} />
                <span>Waktu Sekarang</span>
              </button>
            </div>

            <div className="mobile-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label className="input-label" style={{ fontSize: '0.76rem' }}>Tanggal</label>
                <input type="date" className="input-field" value={dateValue} onChange={(e) => setDateValue(e.target.value)} style={{ width: '100%', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label className="input-label" style={{ fontSize: '0.76rem' }}>Jam</label>
                <input type="time" step="1" className="input-field" value={timeValue} onChange={(e) => setTimeValue(e.target.value)} style={{ width: '100%', fontSize: '0.85rem' }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#475569', cursor: 'pointer' }}>
                <input type="checkbox" checked={showSeconds} onChange={(e) => setShowSeconds(e.target.checked)} />
                <span>Tampilkan detik</span>
              </label>
            </div>

            <div className="input-group" style={{ marginBottom: '12px' }}>
              <label className="input-label" style={{ fontSize: '0.76rem' }}>Catatan Tambahan / Label <span style={{ color: '#64748B', fontWeight: 400 }}>(Opsional)</span></label>
              <input
                type="text"
                className="input-field"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Kosongkan agar terlihat natural"
                style={{ fontSize: '0.84rem' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label className="input-label" style={{ fontSize: '0.73rem' }}>Ukuran Teks</label>
                <select className="input-field" value={textSize} onChange={(e) => setTextSize(e.target.value as StampSize)} style={{ width: '100%', fontSize: '0.8rem', padding: '7px 8px' }}>
                  <option value="small">Kecil</option>
                  <option value="medium">Sedang</option>
                  <option value="large">Besar</option>
                </select>
              </div>
              <div>
                <label className="input-label" style={{ fontSize: '0.73rem' }}>Gaya Cap</label>
                <select className="input-field" value={stampStyle} onChange={(e) => setStampStyle(e.target.value as StampStyle)} style={{ width: '100%', fontSize: '0.8rem', padding: '7px 8px' }}>
                  <option value="timemark">Lengkap (Jam Besar + Peta)</option>
                  <option value="compact">Ringkas (1 Blok)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (Top on Mobile): Live Preview & Export */}
        <div className="timestamp-preview-card" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px 18px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)', position: 'sticky', top: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A' }}>Preview Hasil</span>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#059669', background: '#ECFDF5', padding: '2px 8px', borderRadius: '9999px' }}>
              Real-Time
            </span>
          </div>

          {imageError && (
            <div style={{ marginBottom: '12px', padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '0.8rem', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{imageError}</span>
            </div>
          )}

          {imageLoading ? (
            <div
              style={{
                border: '2px dashed #CBD5E1',
                borderRadius: '10px',
                background: '#F8FAFC',
                padding: '48px 20px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <Loader2 size={28} color="#0284C7" className="animate-spin" />
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>Memproses foto kamera...</div>
              <div style={{ fontSize: '0.78rem', color: '#64748B', maxWidth: '260px', lineHeight: 1.45 }}>
                Menyesuaikan resolusi foto agar ringan &amp; cepat tampil di HP Anda.
              </div>
            </div>
          ) : sourceCanvas ? (
            <>
              <div style={{ background: '#0F172A', borderRadius: '10px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', maxHeight: '540px' }}>
                <canvas
                  ref={canvasRef}
                  style={{ maxWidth: '100%', maxHeight: '540px', width: 'auto', height: 'auto', display: 'block' }}
                />
              </div>

              {shareHint && (
                <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '8px', background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1E40AF', fontSize: '0.78rem' }}>
                  {shareHint}
                </div>
              )}

              <div className="mobile-grid-2" style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={handleShare}
                  disabled={isExporting}
                  style={{
                    flex: 1,
                    background: '#10B981',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: isExporting ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
                  }}
                >
                  <Share2 size={16} />
                  <span>Bagikan / WA</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isExporting}
                  style={{
                    flex: 1,
                    background: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: isExporting ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <Download size={16} />
                  <span>Simpan JPG</span>
                </button>
              </div>
            </>
          ) : (
            <label
              htmlFor="timestamp-gallery-input"
              style={{
                border: '2px dashed #CBD5E1',
                borderRadius: '10px',
                background: '#F8FAFC',
                padding: '48px 20px',
                textAlign: 'center',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#E2E8F0', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ImageIcon size={24} />
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>Belum ada foto dipilih</div>
              <div style={{ fontSize: '0.78rem', color: '#64748B', maxWidth: '260px', lineHeight: 1.45 }}>
                Klik di sini untuk memilih foto dari galeri HP Anda atau gunakan tombol di bawah.
              </div>
            </label>
          )}
        </div>
      </div>

      {isMapPickerOpen && (() => {
        const parsedCurrent = parseCoords(coordText);
        return (
          <MapPinPickerModal
            initialLat={parsedCurrent?.lat}
            initialLng={parsedCurrent?.lng}
            onConfirm={({ lat, lng }) => {
              setIsMapPickerOpen(false);
              setCoordText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
              resolveLocation({ lat, lng });
            }}
            onClose={() => setIsMapPickerOpen(false)}
          />
        );
      })()}
    </div>
  );
}
