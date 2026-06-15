import { NextRequest, NextResponse } from "next/server";

// Simple in-memory cache (per server process)
const CACHE_TTL_MS = 60_000; // 60s
const cache = new Map<string, { t: number; data: any }>();

function keyFor(text: string, lang: string) {
  return `${lang}\n${text}`;
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let text = "";
    let language = "en-US";

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const body = await req.text();
      const params = new URLSearchParams(body);
      text = params.get("text") || "";
      language = params.get("language") || language;
    } else if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      text = body.text || "";
      language = body.language || language;
    } else {
      // Fallback: try to parse as text/form regardless
      const body = await req.text();
      const params = new URLSearchParams(body);
      text = params.get("text") || "";
      language = params.get("language") || language;
    }

    const cacheKey = keyFor(text, language);
    const now = Date.now();
    const hit = cache.get(cacheKey);
    if (hit && now - hit.t < CACHE_TTL_MS) {
      return NextResponse.json(hit.data, { status: 200, headers: { "x-cache": "hit" } });
    }

    const upstreamParams = new URLSearchParams();
    upstreamParams.set("text", text);
    upstreamParams.set("language", language);

    const res = await fetch("https://api.languagetool.org/v2/check", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: upstreamParams.toString(),
    });

    const data = await res.json().catch(() => ({ matches: [] }));
    if (!res.ok) {
      return NextResponse.json({ matches: [], error: `upstream:${res.status}` }, { status: 200, headers: { "x-cache": "miss" } });
    }

    cache.set(cacheKey, { t: now, data });
    return NextResponse.json(data, { status: 200, headers: { "x-cache": "miss" } });
  } catch (e: any) {
    return NextResponse.json({ matches: [], error: e?.message || "proxy_error" }, { status: 200 });
  }
}
