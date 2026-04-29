const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function apiFetch<T>(
  path: string,
  apiKey?: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const json = await res.json();

  if (!json.success) {
    throw new Error(json.error?.message ?? "API error");
  }

  return json.data as T;
}

// ── Dashboard-level aggregation queries ─────────────────────────
// These hit the API as a platform admin (no per-agent key needed for demo)

export async function getHealth() {
  const res = await fetch(`${API_URL}/health`, { cache: "no-store" });
  return res.json();
}
