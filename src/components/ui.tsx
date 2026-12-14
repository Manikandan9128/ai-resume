"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Button({ variant = "primary", size = "md", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" | "danger"; size?: "sm" | "md" }) {
  const v = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm",
    outline: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-white border border-red-200 text-red-600 hover:bg-red-50",
  }[variant];
  return <button {...p} className={cn("inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-indigo-500", size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm", v, className)} />;
}
export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) =>
  <div {...p} className={cn("rounded-xl border border-slate-200 bg-white shadow-sm", className)} />;
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  <input ref={ref} {...p} className={cn("h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100", className)} />);
Input.displayName = "Input";
export const Select = ({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) =>
  <select {...p} className={cn("h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500", className)} />;
export const Textarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) =>
  <textarea {...p} className={cn("w-full rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100", className)} />;
export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) =>
  <label {...p} className={cn("mb-1.5 block text-xs font-medium text-slate-600", className)} />;

const tones = {
  slate: "bg-slate-100 text-slate-700", green: "bg-emerald-50 text-emerald-700 ring-emerald-200", red: "bg-red-50 text-red-700 ring-red-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200", indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200", blue: "bg-sky-50 text-sky-700 ring-sky-200",
};
export const Badge = ({ tone = "slate", className, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) =>
  <span {...p} className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ring-transparent", tones[tone], className)} />;

export const Skeleton = ({ className }: { className?: string }) =>
  <div className={cn("relative overflow-hidden rounded-md bg-slate-200/70 before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.4s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/60 before:to-transparent", className)} />;

export const Spinner = ({ className }: { className?: string }) =>
  <svg className={cn("h-4 w-4 animate-spin", className)} viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" /><path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>;

export const Progress = ({ value }: { value: number }) =>
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} /></div>;

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "md" | "lg" }) {
  const tone = score >= 80 ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : score >= 60 ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-100 text-slate-600 ring-slate-200";
  return <div className={cn("flex flex-col items-center justify-center rounded-xl ring-1 ring-inset", tone, size === "lg" ? "h-20 w-20" : "h-14 w-14")}>
    <span className={cn("font-semibold leading-none", size === "lg" ? "text-2xl" : "text-lg")}>{score}%</span>
    <span className="mt-0.5 text-[10px] uppercase tracking-wide opacity-70">match</span></div>;
}

export function Empty({ title, children, icon }: { title: string; children?: React.ReactNode; icon?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/50 px-6 py-14 text-center">
    {icon && <div className="mb-3 text-slate-400">{icon}</div>}
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    {children && <div className="mt-1.5 max-w-md text-sm text-slate-500">{children}</div>}</div>;
}
export const ErrorBox = ({ children }: { children: React.ReactNode }) =>
  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{children}</div>;

export function Chips({ items, tone = "slate", max }: { items: string[]; tone?: keyof typeof tones; max?: number }) {
  const shown = max ? items.slice(0, max) : items;
  return <div className="flex flex-wrap gap-1.5">{shown.map((s) => <Badge key={s} tone={tone}>{s}</Badge>)}
    {max && items.length > max && <Badge>+{items.length - max}</Badge>}</div>;
}
export const PageHeader = ({ title, desc, actions }: { title: string; desc?: string; actions?: React.ReactNode }) =>
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>{desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}</div>{actions}</div>;
