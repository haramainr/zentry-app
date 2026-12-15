import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const z = Number(searchParams.get('z'));
  const x = Number(searchParams.get('x'));
  const y = Number(searchParams.get('y'));

  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 1 || z > 19) {
    return NextResponse.json({ error: 'Invalid tile coordinates' }, { status: 400 });
  }

  const maxTile = Math.pow(2, z);
  const wrappedX = ((x % maxTile) + maxTile) % maxTile;
  if (y < 0 || y >= maxTile) {
    return NextResponse.json({ error: 'Tile Y out of range' }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const tileUrl = `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`;
    const res = await fetch(tileUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ZentryX-Timestamp/1.0 (https://www.zentryxera.site)',
        'Accept': 'image/png,image/*;q=0.8',
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to load map tile' }, { status: 502 });
    }

    const arrayBuffer = await res.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    clearTimeout(timer);
    return NextResponse.json({ error: 'Map tile timeout' }, { status: 504 });
  }
}
