import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_MAP_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'maps.google.com',
  'www.google.com',
  'google.com',
  'maps.apple.com',
]);

function extractCoordsFromText(text: string): { lat: number; lng: number } | null {
  if (!text) return null;
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {}

  // 1. Google Maps !3d<lat>!4d<lng> pattern (most accurate pin location)
  const bangMatch = decoded.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (bangMatch) {
    const lat = parseFloat(bangMatch[1]);
    const lng = parseFloat(bangMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. @lat,lng pattern in Google Maps URLs
  const atMatch = decoded.match(/@(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. Query params or /search/lat,+lng
  const queryMatch = decoded.match(/(?:[?&](?:q|query|ll|sll|center)=|\/search\/)(-?\d+\.\d+)(?:,|\s|\+)+\+?(-?\d+\.\d+)/i);
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 4. Plain "lat, lng" or "lat lng" text anywhere
  const plainMatch = decoded.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s+]+\s*\+?(-?\d{1,3}\.\d{3,})/);
  if (plainMatch) {
    const lat = parseFloat(plainMatch[1]);
    const lng = parseFloat(plainMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0].replace(/[),.;]+$/, '') : null;
}

async function resolveMapUrl(rawUrl: string): Promise<{ finalUrl: string; htmlBody: string }> {
  let currentUrl = rawUrl;
  let htmlBody = '';

  for (let hop = 0; hop < 5; hop++) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch {
      break;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') break;
    if (!ALLOWED_MAP_HOSTS.has(parsed.hostname.toLowerCase())) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      const location = res.headers.get('location');
      if (location && res.status >= 300 && res.status < 400) {
        currentUrl = new URL(location, parsed).toString();
        const coordsInLoc = extractCoordsFromText(currentUrl);
        if (coordsInLoc) break;
        continue;
      }

      htmlBody = await res.text();
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  return { finalUrl: currentUrl, htmlBody };
}

function formatArcGisAddress(addr: any): string {
  if (!addr) return '';
  let street = (addr.Address || addr.ShortLabel || addr.PlaceName || '').trim();
  const addNum = (addr.AddNum || '').toString().trim();

  if (street && addNum) {
    const escapedNum = addNum.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const trailingNumRegex = new RegExp(`\\s+${escapedNum}$`);
    if (trailingNumRegex.test(street)) {
      street = street.replace(trailingNumRegex, ` No.${addNum}`);
    } else if (!street.includes(addNum)) {
      street = `${street} No.${addNum}`;
    }
  }
  if (/^Jalan\s+/i.test(street)) {
    street = street.replace(/^Jalan\s+/i, 'Jl. ');
  }

  const neighborhood = (addr.Neighborhood || '').trim();
  const sector = (addr.Sector || '').trim();
  const city = (addr.City || '').trim();
  const subregion = (addr.Subregion || '').trim();
  const region = (addr.Region || '').trim();
  const postal = (addr.Postal || '').trim();

  const kecLabel = city && subregion && city.toLowerCase() !== subregion.toLowerCase()
    ? `Kec. ${city}`
    : city;

  const dedupe = (arr: string[]) => arr.filter((v, i) => v && arr.indexOf(v) === i);
  const line1Parts = dedupe([street, neighborhood || sector]);
  const line2Parts = dedupe([kecLabel, subregion]);
  const line3Parts = dedupe([region ? (postal ? `${region} ${postal}` : region) : postal]);

  const lines = [
    line1Parts.join(', '),
    line2Parts.join(', '),
    line3Parts.join(' '),
  ].filter(Boolean);

  return lines.join('\n') || addr.Match_addr || addr.LongLabel || '';
}

async function fetchArcGisReverse(lat: number, lng: number, featureTypes?: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const extra = featureTypes ? `&featureTypes=${encodeURIComponent(featureTypes)}` : '';
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${encodeURIComponent(lng)},${encodeURIComponent(lat)}&langCode=id&f=json${extra}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return '';
    const json = await res.json();
    if (json?.error || !json?.address) return '';
    return formatArcGisAddress(json.address);
  } catch {
    clearTimeout(timer);
    return '';
  }
}

function formatIndonesianAddress(data: any): string {
  const addr = data?.address || {};
  const streetParts = [addr.road, addr.house_number].filter(Boolean).join(' ');
  const neighbourhood = addr.neighbourhood || addr.hamlet || '';
  const village = addr.suburb || addr.village || addr.quarter || addr.city_district || '';
  const district = addr.city_district && addr.city_district !== village ? addr.city_district : (addr.county || '');
  const city = addr.city || addr.town || addr.municipality || addr.regency || '';
  const state = addr.state || '';
  const postcode = addr.postcode || '';

  const line1Parts = [streetParts || addr.amenity || addr.building || neighbourhood, village].filter(Boolean);
  const line2Parts = [district, city, state, postcode].filter(Boolean);

  // Deduplicate adjacent identical segments
  const dedupe = (arr: string[]) => arr.filter((v, i) => v && arr.indexOf(v) === i);
  const line1 = dedupe(line1Parts).join(', ');
  const line2 = dedupe(line2Parts).join(', ');

  if (line1 && line2) return `${line1}\n${line2}`;
  if (line1) return line1;
  if (line2) return line2;
  return data?.display_name || '';
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawInput = typeof body?.input === 'string' ? body.input.trim() : '';

    let coords: { lat: number; lng: number } | null = null;
    if (typeof body?.lat === 'number' && typeof body?.lng === 'number' && isValidLatLng(body.lat, body.lng)) {
      coords = { lat: body.lat, lng: body.lng };
    } else if (rawInput) {
      coords = extractCoordsFromText(rawInput);

      if (!coords) {
        const url = extractFirstUrl(rawInput);
        if (url) {
          let host = '';
          try {
            host = new URL(url).hostname.toLowerCase();
          } catch {}
          if (!ALLOWED_MAP_HOSTS.has(host)) {
            return NextResponse.json(
              { error: 'Link harus berasal dari Google Maps / ShareLoc WA (maps.app.goo.gl atau google.com/maps), atau tempel langsung angka koordinatnya.' },
              { status: 400 }
            );
          }

          const { finalUrl, htmlBody } = await resolveMapUrl(url);
          coords = extractCoordsFromText(finalUrl) || extractCoordsFromText(htmlBody);
        }
      }
    }

    if (!coords) {
      return NextResponse.json(
        { error: 'Koordinat tidak ditemukan. Pastikan link Google Maps / ShareLoc WA valid atau tempel koordinat (contoh: -6.2088, 106.8456).' },
        { status: 400 }
      );
    }

    let address = await fetchArcGisReverse(coords.lat, coords.lng, 'PointAddress,StreetAddress');
    if (!address) {
      address = await fetchArcGisReverse(coords.lat, coords.lng);
    }

    if (!address) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(coords.lat)}&lon=${encodeURIComponent(coords.lng)}&zoom=18&addressdetails=1&accept-language=id`;
        const geoRes = await fetch(nomUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'ZentryX-Timestamp/1.0 (https://www.zentryxera.site)',
            'Accept': 'application/json',
          },
        });
        clearTimeout(timer);

        if (geoRes.ok) {
          const geoJson = await geoRes.json();
          address = formatIndonesianAddress(geoJson);
        }
      } catch (geoErr) {
        console.error('Reverse geocode error:', geoErr);
      }
    }

    return NextResponse.json({
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6)),
      coordString: `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
      address,
    });
  } catch (err: any) {
    console.error('Geocode route error:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal memproses lokasi.' },
      { status: 500 }
    );
  }
}
