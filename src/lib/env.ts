// Server-only env access. Never import from client components.
export function getEnv(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}
export class ConfigError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(`Missing configuration: ${missing.join(", ")}`);
    this.name = "ConfigError";
    this.missing = missing;
  }
}
export function requireEnv(...names: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const n of names) {
    const v = getEnv(n);
    if (v) out[n] = v;
    else missing.push(n);
  }
  if (missing.length) throw new ConfigError(missing);
  return out;
}
export function configStatus() {
  return {
    supabase: !!(getEnv("NEXT_PUBLIC_SUPABASE_URL") && (getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") || getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"))),
  };
}
