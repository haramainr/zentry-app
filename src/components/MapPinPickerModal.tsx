"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { X, Check, LocateFixed, Loader2, MapPin } from "lucide-react";

interface MapPinPickerModalProps {
  initialLat?: number;
  initialLng?: number;
  onConfirm: (coords: { lat: number; lng: number }) => void;
  onClose: () => void;
}

const DEFAULT_LAT = -6.2088;
const DEFAULT_LNG = 106.8456;

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "",
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    html: `
      <div style="width:34px;height:42px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 6px rgba(15,23,42,0.38));">
        <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 1C7.716 1 1 7.716 1 16C1 26.8 16 39 16 39C16 39 31 26.8 31 16C31 7.716 24.284 1 16 1Z" fill="#0284C7" stroke="#FFFFFF" stroke-width="2.5"/>
          <circle cx="16" cy="15.5" r="5" fill="#FFFFFF"/>
        </svg>
      </div>
    `,
  });
}

export default function MapPinPickerModal({
  initialLat,
  initialLng,
  onConfirm,
  onClose,
}: MapPinPickerModalProps) {
  const hasInitial =
    typeof initialLat === "number" &&
    Number.isFinite(initialLat) &&
    typeof initialLng === "number" &&
    Number.isFinite(initialLng);

  const startLat = hasInitial ? initialLat : DEFAULT_LAT;
  const startLng = hasInitial ? initialLng : DEFAULT_LNG;

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number }>({
    lat: startLat,
    lng: startLng,
  });
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: hasInitial ? 17 : 13,
      zoomControl: true,
    });

    L.tileLayer("/api/map-tile?z={z}&x={x}&y={y}", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    const marker = L.marker([startLat, startLng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      setSelectedCoords({ lat: pos.lat, lng: pos.lng });
      setGpsError(null);
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      setSelectedCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
      setGpsError(null);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, [hasInitial, startLat, startLng]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const handleJumpToGps = () => {
    if (!navigator.geolocation) {
      setGpsError("Browser tidak mendukung GPS.");
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setSelectedCoords(next);
        if (markerRef.current && mapInstanceRef.current) {
          markerRef.current.setLatLng([next.lat, next.lng]);
          mapInstanceRef.current.setView([next.lat, next.lng], 17, { animate: true });
        }
        setLocatingGps(false);
      },
      () => {
        setGpsError("Izin GPS ditolak atau lokasi tidak terdeteksi.");
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Titik Lokasi di Peta"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "12px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "760px",
          height: "min(86vh, 640px)",
          backgroundColor: "#FFFFFF",
          borderRadius: "14px",
          boxShadow: "0 20px 50px rgba(15, 23, 42, 0.3)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          border: "1px solid #E2E8F0",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            backgroundColor: "#F8FAFC",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            <MapPin size={18} color="#0284C7" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#0F172A", lineHeight: 1.2 }}>
                Pilih Titik Lokasi di Peta
              </div>
              <div style={{ fontSize: "0.75rem", color: "#64748B", marginTop: "2px" }}>
                Tap peta atau geser pin biru ke titik rumah pelanggan
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup peta"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              border: "1px solid #CBD5E1",
              backgroundColor: "#FFFFFF",
              color: "#475569",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Map Canvas */}
        <div style={{ position: "relative", flex: 1, minHeight: "280px", backgroundColor: "#E2E8F0" }}>
          <div ref={mapContainerRef} style={{ width: "100%", height: "100%" }} />

          <button
            type="button"
            onClick={handleJumpToGps}
            disabled={locatingGps}
            style={{
              position: "absolute",
              right: "12px",
              bottom: "16px",
              zIndex: 1000,
              backgroundColor: "#FFFFFF",
              color: "#0F172A",
              border: "1px solid #CBD5E1",
              borderRadius: "10px",
              padding: "8px 12px",
              fontSize: "0.78rem",
              fontWeight: 700,
              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.18)",
              cursor: locatingGps ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            {locatingGps ? <Loader2 size={14} className="animate-spin" color="#0284C7" /> : <LocateFixed size={14} color="#0284C7" />}
            <span>{locatingGps ? "Mencari GPS..." : "Ke Lokasi Saya"}</span>
          </button>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "12px 16px",
            borderTop: "1px solid #E2E8F0",
            backgroundColor: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: 600 }}>
              Koordinat Terpilih
            </div>
            <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "#0F172A", fontFamily: "monospace" }}>
              {selectedCoords.lat.toFixed(6)}, {selectedCoords.lng.toFixed(6)}
            </div>
            {gpsError && (
              <div style={{ fontSize: "0.74rem", color: "#DC2626", marginTop: "2px" }}>
                {gpsError}
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "9px 14px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                color: "#334155",
                fontSize: "0.82rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => onConfirm(selectedCoords)}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "1px solid #0369A1",
                backgroundColor: "#0284C7",
                color: "#FFFFFF",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 6px rgba(2, 132, 199, 0.28)",
              }}
            >
              <Check size={15} />
              <span>Gunakan Titik Ini</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
