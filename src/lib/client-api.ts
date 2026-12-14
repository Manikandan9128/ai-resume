export class ApiError extends Error { constructor(public status: number, message: string, public body?: any) { super(message); } }
export async function api<T = any>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, { ...rest, headers: json ? { "Content-Type": "application/json", ...rest.headers } : rest.headers, body: json ? JSON.stringify(json) : rest.body });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`, body);
  return body as T;
}
