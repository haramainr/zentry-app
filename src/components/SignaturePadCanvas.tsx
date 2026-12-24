"use client";

import React, { useEffect, useRef, useCallback } from "react";

export function normalizeSignatureSrc(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return `data:image/png;base64,${trimmed}`;
}

export function readSignatureFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) {
        reject(new Error("Gagal membaca file gambar tanda tangan."));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        const maxH = 360;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.src = result;
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

interface SignaturePadCanvasProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  height?: number;
  penColor?: string;
  strokeWidth?: number;
  placeholder?: string;
}

export default function SignaturePadCanvas({
  value,
  onChange,
  height = 200,
  penColor = "#0F172A",
  strokeWidth = 2.8,
  placeholder = "Tanda tangan di sini (klik & tahan mouse atau sentuh layar)",
}: SignaturePadCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isDrawingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const midPointRef = useRef<{ x: number; y: number } | null>(null);
  const dprRef = useRef<number>(1);
  const lastSyncedValueRef = useRef<string | null>(null);

  const drawSrcOntoCanvas = useCallback(
    (src: string) => {
      const canvas = canvasRef.current;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;
      const normalized = normalizeSignatureSrc(src);
      if (!normalized) return;

      const img = new Image();
      if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => {
        const currentCanvas = canvasRef.current;
        if (!currentCanvas) return;
        const ctx = currentCanvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, currentCanvas.width, currentCanvas.height);
        const pad = 10 * dprRef.current;
        const availW = Math.max(10, currentCanvas.width - pad * 2);
        const availH = Math.max(10, currentCanvas.height - pad * 2);
        const scale = Math.min(availW / img.width, availH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (currentCanvas.width - drawW) / 2;
        const dy = (currentCanvas.height - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
      };
      img.src = normalized;
    },
    []
  );

  // Sync canvas backing size with container width without losing existing signature
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;

      const dpr = Math.max(window.devicePixelRatio || 1, 1);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(height * dpr));

      if (canvas.width === nextW && canvas.height === nextH) return;

      // Preserve existing pixels if already drawn
      let snapshot: string | null = null;
      if (canvas.width > 0 && canvas.height > 0 && lastSyncedValueRef.current) {
        snapshot = lastSyncedValueRef.current;
      }

      dprRef.current = dpr;
      canvas.width = nextW;
      canvas.height = nextH;

      const restoreSrc = snapshot || value;
      if (restoreSrc) {
        drawSrcOntoCanvas(restoreSrc);
      }
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [height, value, drawSrcOntoCanvas]);

  // Sync external value changes (clear, upload, DB preload, or step restore)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!value) {
      lastSyncedValueRef.current = null;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    if (value === lastSyncedValueRef.current) return;
    lastSyncedValueRef.current = value;
    drawSrcOntoCanvas(value);
  }, [value, drawSrcOntoCanvas]);

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Ensure backing dimensions are initialized before first stroke
    if (canvas.width === 0 || canvas.height === 0) {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(window.devicePixelRatio || 1, 1);
      dprRef.current = dpr;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    }

    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;

    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    isDrawingRef.current = true;
    activePointerIdRef.current = e.pointerId;
    lastPointRef.current = pt;
    midPointRef.current = pt;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      const radius = (strokeWidth * dprRef.current) / 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = penColor;
      ctx.fill();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    e.preventDefault();

    const coalesced =
      typeof (e.nativeEvent as any).getCoalescedEvents === "function"
        ? ((e.nativeEvent as any).getCoalescedEvents() as PointerEvent[])
        : null;
    const events = coalesced && coalesced.length > 0 ? coalesced : [e.nativeEvent];

    ctx.strokeStyle = penColor;
    ctx.lineWidth = strokeWidth * dprRef.current;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const ev of events) {
      const pt = getCanvasPoint(ev.clientX, ev.clientY);
      if (!pt || !lastPointRef.current || !midPointRef.current) continue;

      const mid = {
        x: (lastPointRef.current.x + pt.x) / 2,
        y: (lastPointRef.current.y + pt.y) / 2,
      };
      ctx.beginPath();
      ctx.moveTo(midPointRef.current.x, midPointRef.current.y);
      ctx.quadraticCurveTo(lastPointRef.current.x, lastPointRef.current.y, mid.x, mid.y);
      ctx.stroke();

      lastPointRef.current = pt;
      midPointRef.current = mid;
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const canvas = canvasRef.current;
    if (canvas && lastPointRef.current && midPointRef.current) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.beginPath();
        ctx.moveTo(midPointRef.current.x, midPointRef.current.y);
        ctx.lineTo(lastPointRef.current.x, lastPointRef.current.y);
        ctx.strokeStyle = penColor;
        ctx.lineWidth = strokeWidth * dprRef.current;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }
    }

    isDrawingRef.current = false;
    activePointerIdRef.current = null;
    lastPointRef.current = null;
    midPointRef.current = null;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (canvas) {
      const dataUrl = canvas.toDataURL("image/png");
      lastSyncedValueRef.current = dataUrl;
      onChange(dataUrl);
    }
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: `${height}px`,
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      {!value && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            padding: "12px",
            textAlign: "center",
            fontSize: "0.8rem",
            color: "#94A3B8",
          }}
        >
          {placeholder}
        </div>
      )}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        style={{
          width: "100%",
          height: `${height}px`,
          display: "block",
          cursor: "crosshair",
          touchAction: "none",
        }}
      />
    </div>
  );
}
