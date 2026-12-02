"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  PlusCircle,
  FileSpreadsheet,
  Users,
  LogOut,
  Building2,
  Menu,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { getRoleMeta } from "@/lib/constants";

interface AppShellProps {
  user: SessionUser;
  children: React.ReactNode;
}

export default function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const roleMeta = getRoleMeta(user.role);

  const navItems = [
    { href: "/", label: "ภาพรวม (Dashboard)", shortLabel: "ภาพรวม", icon: LayoutDashboard },
    { href: "/projects", label: "รายชื่อโครงการวางสเปค", shortLabel: "โครงการ", icon: FolderKanban },
    { href: "/projects/new", label: "แจ้งวางสเปคใหม่", shortLabel: "แจ้งสเปค", icon: PlusCircle, highlight: true },
    { href: "/import", label: "นำเข้าไฟล์ Excel", shortLabel: "นำเข้า", icon: FileSpreadsheet },
    ...(user.role === "ADMIN"
      ? [{ href: "/users", label: "จัดการผู้ใช้งาน & สิทธิ์", shortLabel: "ผู้ใช้", icon: Users }]
      : []),
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    if (href === "/projects") {
      return pathname === "/projects" || (pathname.startsWith("/projects/") && pathname !== "/projects/new");
    }
    return pathname.startsWith(href);
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-white border-r border-slate-800">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-600/30 shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base tracking-tight truncate">
              V&amp;P Spec Tracker
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              ระบบโครงการวางสเปค
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : item.highlight
                    ? "text-amber-300 hover:bg-slate-800 hover:text-amber-200"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {user.displayName}
              </div>
              <span
                className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${roleMeta.badge}`}
              >
                {roleMeta.label}
              </span>
            </div>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 h-14 flex items-center justify-between shadow-sm">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm">V&amp;P Spec Tracker</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-300 max-w-[110px] truncate">
            {user.displayName}
          </span>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-lg hover:bg-slate-800"
            aria-label="เปิดเมนู"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-down Menu */}
      {mobileMenuOpen && (
        <div className="no-print lg:hidden fixed inset-x-0 top-14 z-20 bg-slate-900 border-b border-slate-800 px-4 py-3 shadow-xl space-y-1">
          <div className="pb-2 mb-2 border-b border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">{user.displayName}</div>
              <div className="text-xs text-slate-400">{roleMeta.label}</div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-rose-300 hover:text-rose-200 px-3 py-1.5 rounded-lg bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                  active
                    ? "bg-blue-600 text-white"
                    : "text-slate-200 hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 flex items-center justify-around h-16 px-2 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-lg text-[11px] font-medium ${
                active ? "text-blue-600" : "text-slate-500"
              }`}
            >
              <Icon className={`w-5 h-5 ${item.highlight && !active ? "text-blue-600" : ""}`} />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
