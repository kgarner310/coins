import { env } from "@/lib/env";
import numistaFixture from "@/fixtures/numista-us-cents.json";

/**
 * Thin Numista v3 client: text search + type detail. No image search (paid
 * tier), no catalog mirroring (their terms restrict redistribution and
 * long-lived caching).
 *
 * The free tier is ~2,000 requests/month, so a short-TTL in-process cache
 * keeps a scanning session from burning quota on repeated queries.
 */

export interface NumistaSearchType {
  id: number;
  title: string;
  category?: string;
  issuer?: { code?: string; name?: string };
  min_year?: number;
  max_year?: number;
  obverse_thumbnail?: string;
  reverse_thumbnail?: string;
}

export interface NumistaSideDetail {
  description?: string;
  lettering?: string;
}

export interface NumistaTypeDetail {
  id: number;
  title: string;
  issuer?: { code?: string; name?: string };
  min_year?: number;
  max_year?: number;
  value?: { text?: string };
  obverse?: NumistaSideDetail;
  reverse?: NumistaSideDetail;
  mints?: { id?: number; name?: string }[];
  composition?: { text?: string };
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map<string, { at: number; data: unknown }>();

function cacheGet<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.data as T;
}

function cacheSet(key: string, data: unknown): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), data });
}

export function isConfigured(): boolean {
  return env.demoMode || Boolean(env.numistaApiKey);
}

async function request<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = env.numistaApiKey;
  if (!key) throw new Error("NUMISTA_API_KEY is not set.");
  const url = new URL(`${env.numistaBaseUrl}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const cacheKey = url.toString();
  const cached = cacheGet<T>(cacheKey);
  if (cached !== undefined) return cached;

  const res = await fetch(url, { headers: { "Numista-API-Key": key } });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`Numista ${path} failed: HTTP ${res.status} ${body}`);
  }
  const data = (await res.json()) as T;
  cacheSet(cacheKey, data);
  return data;
}

export async function search(
  query: string,
  opts: { issuer?: string; count?: number } = {},
): Promise<NumistaSearchType[]> {
  if (env.demoMode) {
    return numistaFixture.types as NumistaSearchType[];
  }
  const params: Record<string, string> = {
    q: query,
    category: "coin",
    count: String(opts.count ?? 20),
    lang: "en",
  };
  if (opts.issuer) params.issuer = opts.issuer;
  const data = await request<{ count?: number; types?: NumistaSearchType[] }>("/types", params);
  return data.types ?? [];
}

export async function getType(id: number): Promise<NumistaTypeDetail> {
  if (env.demoMode) {
    const detail = (numistaFixture.details as Record<string, NumistaTypeDetail>)[String(id)];
    if (!detail) throw new Error(`No fixture detail for Numista type ${id}`);
    return detail;
  }
  return request<NumistaTypeDetail>(`/types/${id}`, { lang: "en" });
}

/** Detail fetch that degrades to null instead of failing the whole pipeline. */
export async function getTypeSafe(id: number): Promise<NumistaTypeDetail | null> {
  try {
    return await getType(id);
  } catch (err) {
    console.warn(`numista.getType(${id}) failed:`, err instanceof Error ? err.message : err);
    return null;
  }
}
