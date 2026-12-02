"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Trophy,
  Clock,
  FileText,
  Layers,
  Search,
  PlusCircle,
  AlertTriangle,
  ArrowUpRight,
  Users,
  Building,
  Activity,
  CheckCircle2,
} from "lucide-react";
import {
  formatNumber,
  formatThaiDate,
  getStatusMeta,
} from "@/lib/constants";

interface DashboardData {
  kpis: {
    totalProjects: number;
    specInCount: number;
    quotingCount: number;
    wonCount: number;
    lostCount: number;
    winRate: number;
    totalSqm: number;
    totalSheets: number;
    totalSpecItems: number;
  };
  statusBreakdown: {
    status: string;
    label: string;
    shortLabel: string;
    count: number;
  }[];
  specifierLeaderboard: {
    name: string;
    total: number;
    won: number;
    quoting: number;
    sqm: number;
  }[];
  topModels: { model: string; count: number; sqm: number }[];
  topArchitects: { name: string; count: number; won: number }[];
  recentProjects: {
    id: string;
    projectCode: string;
    reportedDate: string;
    projectName: string;
    specifierNames: string;
    architectCompany: string | null;
    status: string;
    specItems: { modelName: string }[];
  }[];
  recentActivities: {
    id: string;
    action: string;
    message: string;
    authorName: string;
    createdAt: string;
    project: { id: string; projectCode: string; projectName: string };
  }[];
}

interface DuplicateMatch {
  id: string;
  projectCode: string;
  projectName: string;
  specifierNames: string;
  quoterName: string | null;
  architectCompany: string | null;
  status: string;
  reportedDate: string;
  models: string[];
  specPrices: string[];
  matchReasons: string[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Quick credit / duplicate checker
  const [checkQuery, setCheckQuery] = useState("");
  const [checking, setChecking] = useState(false);
  const [matches, setMatches] = useState<DuplicateMatch[] | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleQuickCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!checkQuery.trim()) {
      setMatches(null);
      return;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/projects/check-duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: checkQuery,
          architectCompany: checkQuery,
          siteLocation: checkQuery,
          ownerName: checkQuery,
        }),
      });
      const json = await res.json();
      setMatches(json.matches || []);
    } finally {
      setChecking(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-slate-200 rounded-lg w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  const maxModelCount = Math.max(...data.topModels.map((m) => m.count), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            ภาพรวมโครงการวางสเปค (Dashboard)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ติดตามสถานะงานวางสเปค เครดิตทีม และรุ่นสินค้ายอดนิยมแบบเรียลไทม์
          </p>
        </div>
        <Link
          href="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-medium shadow-sm transition"
        >
          <PlusCircle className="w-4 h-4" />
          แจ้งโครงการวางสเปคใหม่
        </Link>
      </div>

      {/* Quick Duplicate / Credit Check Bar */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 rounded-2xl p-4 sm:p-5 text-white shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-200 mb-2">
          <Search className="w-4 h-4" />
          <span>เช็คโครงการซ้ำ &amp; ตรวจสอบเครดิตผู้วางสเปคด่วน</span>
        </div>
        <form onSubmit={handleQuickCheck} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={checkQuery}
            onChange={(e) => setCheckQuery(e.target.value)}
            placeholder="พิมพ์ชื่อโครงการ, สถานที่, เจ้าของงาน หรือ บ.ออกแบบ เช่น มหิดล, ปตท., A49, DWP..."
            className="flex-1 rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <button
            type="submit"
            disabled={checking}
            className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold px-5 py-2.5 text-sm transition cursor-pointer shrink-0"
          >
            {checking ? "กำลังค้นหา..." : "ตรวจสอบเครดิต"}
          </button>
        </form>

        {matches !== null && (
          <div className="mt-4">
            {matches.length === 0 ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 text-sm">
                <div className="flex items-center gap-2 text-emerald-100">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                  <span>
                    ยังไม่พบโครงการที่ตรงกับ &ldquo;{checkQuery}&rdquo; — สามารถแจ้งลงทะเบียนวางสเปคใหม่ได้
                  </span>
                </div>
                <Link
                  href={`/projects/new?name=${encodeURIComponent(checkQuery)}`}
                  className="text-xs font-semibold bg-emerald-400 text-slate-950 px-3 py-1.5 rounded-lg hover:bg-emerald-300 shrink-0"
                >
                  แจ้งวางสเปคเลย →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  <span>พบโครงการที่ใกล้เคียง {matches.length} รายการ (กรุณาเช็คเครดิตและราคาก่อนเสนอ)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {matches.map((m) => {
                    const st = getStatusMeta(m.status);
                    return (
                      <Link
                        key={m.id}
                        href={`/projects/${m.id}`}
                        className="block rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm text-white line-clamp-1">
                            {m.projectName}
                          </div>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0">
                            {st.shortLabel}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs text-blue-100 flex flex-wrap gap-x-3 gap-y-1">
                          <span>ผู้วางสเปค: <strong className="text-amber-300">{m.specifierNames}</strong></span>
                          {m.architectCompany && <span>บ.ออกแบบ: {m.architectCompany}</span>}
                          {m.specPrices.length > 0 && (
                            <span>ราคาวางสเปค: <strong className="text-emerald-300">{m.specPrices.join(", ")}</strong></span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-300">
                          รุ่น: {m.models.join(", ")} • {m.matchReasons.join(" / ")}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-slate-500">
              โครงการทั้งหมด
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {formatNumber(data.kpis.totalProjects)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            รวม {formatNumber(data.kpis.totalSpecItems)} รายการสเปค
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-slate-500">
              วางสเปค / กำลังเสนอราคา
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {formatNumber(data.kpis.specInCount + data.kpis.quotingCount)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            วางสเปค {data.kpis.specInCount} • เสนอราคา {data.kpis.quotingCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-slate-500">
              ปิดการขาย (Win)
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-700">
              {formatNumber(data.kpis.wonCount)}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              Win {data.kpis.winRate}%
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            หลุดสเปค {data.kpis.lostCount} โครงการ
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-slate-500">
              ปริมาณรวมที่ระบุ
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {formatNumber(data.kpis.totalSqm)}
            <span className="text-sm font-medium text-slate-500 ml-1">ตร.ม.</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            และ {formatNumber(data.kpis.totalSheets)} แผ่น
          </div>
        </div>
      </div>

      {/* Pipeline Status Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            สถานะโครงการใน Pipeline
          </h2>
          <Link
            href="/projects"
            className="text-xs text-blue-600 hover:underline flex items-center gap-1"
          >
            ดูทั้งหมด <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {data.statusBreakdown.map((item) => {
            const meta = getStatusMeta(item.status);
            return (
              <Link
                key={item.status}
                href={`/projects?status=${item.status}`}
                className="rounded-xl border border-slate-200 hover:border-blue-300 p-3 transition bg-slate-50/50 hover:bg-white"
              >
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  <span className="text-xs font-medium text-slate-600 truncate">
                    {item.shortLabel}
                  </span>
                </div>
                <div className="mt-1.5 text-xl font-bold text-slate-900">
                  {item.count}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Two-Column Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Specifier Credit Leaderboard */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              เครดิตผู้วางสเปค (Specifier Leaderboard)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2 font-medium">ผู้วางสเปค</th>
                  <th className="pb-2 font-medium text-right">โครงการ</th>
                  <th className="pb-2 font-medium text-right">เสนอราคา</th>
                  <th className="pb-2 font-medium text-right">ได้ขาย (Win)</th>
                  <th className="pb-2 font-medium text-right">พท. (ตร.ม.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.specifierLeaderboard.map((row) => (
                  <tr key={row.name} className="hover:bg-slate-50">
                    <td className="py-2.5 font-medium text-slate-800">
                      <Link
                        href={`/projects?specifier=${encodeURIComponent(row.name)}`}
                        className="hover:text-blue-600"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="py-2.5 text-right font-semibold text-slate-900">
                      {row.total}
                    </td>
                    <td className="py-2.5 text-right text-purple-700">
                      {row.quoting}
                    </td>
                    <td className="py-2.5 text-right">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                        {row.won}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-slate-600">
                      {row.sqm > 0 ? formatNumber(Math.round(row.sqm)) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Models */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">
              รุ่นสินค้าที่วางสเปคบ่อยที่สุด
            </h2>
          </div>
          <div className="space-y-3">
            {data.topModels.map((m) => (
              <Link
                key={m.model}
                href={`/projects?model=${encodeURIComponent(m.model)}`}
                className="block group"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-800 group-hover:text-blue-600">
                    {m.model}
                  </span>
                  <span className="text-slate-500">
                    {m.count} รายการ
                    {m.sqm > 0 ? ` • ${formatNumber(Math.round(m.sqm))} ตร.ม.` : ""}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all"
                    style={{
                      width: `${Math.max(10, Math.round((m.count / maxModelCount) * 100))}%`,
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Projects + Top Architects / Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Projects */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              โครงการแจ้งวางสเปคล่าสุด
            </h2>
            <Link
              href="/projects"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              ดูทั้งหมด →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentProjects.map((p) => {
              const st = getStatusMeta(p.status);
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {p.projectCode}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatThaiDate(p.reportedDate)}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-slate-900 truncate mt-1">
                      {p.projectName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-2">
                      <span>ผู้วางสเปค: {p.specifierNames}</span>
                      {p.architectCompany && <span>• {p.architectCompany}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md max-w-[140px] truncate">
                      {p.specItems.map((i) => i.modelName).join(", ")}
                    </span>
                    <span
                      className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${st.color}`}
                    >
                      {st.shortLabel}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Architects & Recent Activity */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Building className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                บริษัทออกแบบหลัก
              </h2>
            </div>
            <div className="space-y-2">
              {data.topArchitects.slice(0, 6).map((a) => (
                <div
                  key={a.name}
                  className="flex items-center justify-between text-xs py-1"
                >
                  <span className="text-slate-700 truncate pr-2">{a.name}</span>
                  <span className="font-semibold text-slate-900 shrink-0">
                    {a.count} งาน
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                ความเคลื่อนไหวล่าสุด
              </h2>
            </div>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {data.recentActivities.slice(0, 6).map((act) => (
                <Link
                  key={act.id}
                  href={`/projects/${act.project.id}`}
                  className="block text-xs border-l-2 border-blue-200 pl-3 hover:border-blue-500 transition"
                >
                  <div className="font-medium text-slate-800 line-clamp-1">
                    {act.project.projectName}
                  </div>
                  <div className="text-slate-600 line-clamp-2 mt-0.5">
                    {act.message}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {act.authorName} • {formatThaiDate(act.createdAt)}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
