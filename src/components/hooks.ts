"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client-api";

export function useResume() {
  const [data, setData] = useState<any>(undefined);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try { setData(await api("/api/resume")); setError(null); } catch (e) { setError((e as Error).message); setData(null); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading: data === undefined, error, reload, setData };
}
export const fmtDate = (d?: string | null) => {
  if (!d) return null;
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  return days <= 0 ? "Today" : days === 1 ? "1 day ago" : days < 30 ? `${days} days ago` : new Date(d).toLocaleDateString();
};
