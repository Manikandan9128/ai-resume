"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Search, Bookmark, ClipboardList, Settings, Sparkles, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/resume", label: "Resume Analysis", icon: FileText },
  { href: "/discover", label: "Job Discovery", icon: Search },
  { href: "/saved", label: "Saved Jobs", icon: Bookmark },
  { href: "/applications", label: "Applications", icon: ClipboardList },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ email }: { email: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5"><div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white"><Sparkles size={16} /></div><span className="font-semibold">JobMatch AI</span></div>
      <nav className="flex-1 space-y-1 px-3">{NAV.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + "/");
        return <Link key={href} href={href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition", active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100")}><Icon size={17} />{label}</Link>;
      })}</nav>
      <div className="border-t border-slate-200 p-4">
        <div className="mb-2 truncate text-xs text-slate-500">{email}</div>
        <form action="/auth/signout" method="post"><button className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"><LogOut size={15} />Sign out</button></form>
      </div>
    </div>
  );
  return (<>
    <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
      <span className="font-semibold">JobMatch AI</span><button aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></div>
    {open && <div className="fixed inset-0 z-20 bg-white pt-12 lg:hidden">{nav}</div>}
    <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-slate-200 bg-white lg:block">{nav}</aside>
  </>);
}
