"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  PlusCircle,
  Download,
  Paperclip,
  ExternalLink,
  X,
  Building2,
  UserCheck,
  Calendar,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
} from "lucide-react";
import {
  PROJECT_STATUSES,
  formatThaiDate,
  getStatusMeta,
} from "@/lib/constants";

interface SpecItem {
  id: string;
  modelName: string;
  application: string | null;
  materialFinish: string | null;
  quantity: number | null;
  unit: string;
  quantityText: string | null;
  specPrice: number | null;
  specPriceText: string | null;
}

interface Attachment {
  id: string;
  kind: string;
  title: string;
  url: string | null;
}

interface ProjectRow {
  id: string;
  projectCode: string;
  reportedDate: string;
  projectName: string;
  ownerName: string | null;
  siteLocation: string | null;
  specifierNames: string;
  quoterName: string | null;
  architectCompany: string | null;
  contractorWon: string | null;
  competitors: string | null;
  status: string;
  specItems: SpecItem[];
  attachments: Attachment[];
}

function ProjectsListContent() {
  const searchParams = useSearchParams();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [facets, setFacets] = useState<{
    specifiers: string[];
    quoters: string[];
    years: string[];
  }>({ specifiers: [], quoters: [], years: [] });
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "ALL");
  const [specifier, setSpecifier] = useState(
    searchParams.get("specifier") || "ALL"
  );
  const [year, setYear] = useState(searchParams.get("year") || "ALL");
  const [model, setModel] = useState(searchParams.get("model") || "");
  const [sort, setSort] = useState<"date_desc" | "date_asc">(
    searchParams.get("sort") === "date_asc" ? "date_asc" : "date_desc"
  );

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status && status !== "ALL") params.set("status", status);
    if (specifier && specifier !== "ALL") params.set("specifier", specifier);
    if (year && year !== "ALL") params.set("year", year);
    if (model.trim()) params.set("model", model.trim());
    params.set("sort", sort);

    try {
      const res = await fetch(`/api/projects?${params.toString()}`);
      const json = await res.json();
      setProjects(json.projects || []);
      setTotalCount(json.totalCount || 0);
      if (json.facets) setFacets(json.facets);
    } finally {
      setLoading(false);
    }
  }, [q, status, specifier, year, model, sort]);

  useEffect(() => {
    const t = setTimeout(fetchProjects, 200);
    return () => clearTimeout(t);
  }, [fetchProjects]);

  function getExportUrl() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status && status !== "ALL") params.set("status", status);
    if (specifier && specifier !== "ALL") params.set("specifier", specifier);
    if (model.trim()) params.set("model", model.trim());
    params.set("sort", sort);
    return `/api/export-excel?${params.toString()}`;
  }

  function clearFilters() {
    setQ("");
    setStatus("ALL");
    setSpecifier("ALL");
    setYear("ALL");
    setModel("");
  }

  const hasActiveFilters =
    q || status !== "ALL" || specifier !== "ALL" || year !== "ALL" || model;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            รายชื่อโครงการวางสเปค
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            แสดง {projects.length} จากทั้งหมด {totalCount} โครงการ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getExportUrl()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2.5 text-sm font-medium transition"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Export Excel (.xlsx)
          </a>
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-medium shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            แจ้งวางสเปคใหม่
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาชื่อโครงการ, บ.ออกแบบ, ผรม., สถานที่, คู่เทียบ..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">ทุกสถานะ</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={specifier}
              onChange={(e) => setSpecifier(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">ผู้วางสเปคทุกคน</option>
              {facets.specifiers.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="กรองรุ่น เช่น XS-43"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-1">
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">ทุกปี</option>
              {facets.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">เรียงตามวันที่:</span>
            <button
              type="button"
              onClick={() =>
                setSort((prev) =>
                  prev === "date_desc" ? "date_asc" : "date_desc"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 px-3 py-1.5 text-xs font-medium transition cursor-pointer"
            >
              {sort === "date_desc" ? (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 text-blue-600" />
                  ล่าสุด → เก่าสุด
                </>
              ) : (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5 text-blue-600" />
                  เก่าสุด → ล่าสุด
                </>
              )}
            </button>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> ล้างตัวกรองทั้งหมด
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 bg-slate-200 rounded-2xl" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <p className="text-slate-500 text-sm">
            ไม่พบโครงการที่ตรงกับเงื่อนไขการค้นหา
          </p>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="mt-3 text-sm text-blue-600 font-medium hover:underline cursor-pointer"
            >
              แสดงโครงการทั้งหมด
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          setSort((prev) =>
                            prev === "date_desc" ? "date_asc" : "date_desc"
                          )
                        }
                        className="inline-flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                        title="คลิกเพื่อสลับการเรียงลำดับตามวันที่"
                      >
                        วันที่ / รหัส
                        {sort === "date_desc" ? (
                          <ArrowDownWideNarrow className="w-3.5 h-3.5 text-blue-600" />
                        ) : (
                          <ArrowUpNarrowWide className="w-3.5 h-3.5 text-blue-600" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-left font-semibold">ชื่อโครงการ &amp; บ.ออกแบบ</th>
                    <th className="py-3 px-4 text-left font-semibold">รุ่นสินค้า / ปริมาณ / ราคาวางสเปค</th>
                    <th className="py-3 px-4 text-left font-semibold">ผู้วางสเปค / เสนอราคา</th>
                    <th className="py-3 px-4 text-left font-semibold">ผรม.ที่ได้ขาย</th>
                    <th className="py-3 px-4 text-center font-semibold">เอกสาร</th>
                    <th className="py-3 px-4 text-center font-semibold">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((p) => {
                    const st = getStatusMeta(p.status);
                    const driveAtt = p.attachments.find((a) => a.kind === "DRIVE_LINK" && a.url);
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-blue-50/30 transition align-top"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-medium text-slate-800">
                            {formatThaiDate(p.reportedDate)}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {p.projectCode}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <Link
                            href={`/projects/${p.id}`}
                            className="font-semibold text-slate-900 hover:text-blue-600 line-clamp-2"
                          >
                            {p.projectName}
                          </Link>
                          {p.architectCompany && (
                            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              <span className="truncate">{p.architectCompany}</span>
                            </div>
                          )}
                          {p.siteLocation && (
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {p.siteLocation}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="space-y-1.5">
                            {p.specItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center gap-1.5 text-xs"
                              >
                                <span className="font-semibold bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md">
                                  {item.modelName}
                                </span>
                                {(item.quantityText || item.quantity) && (
                                  <span className="text-slate-600">
                                    {item.quantityText || `${item.quantity} ${item.unit}`}
                                  </span>
                                )}
                                {(item.specPriceText || item.specPrice) && (
                                  <span className="text-emerald-700 font-medium bg-emerald-50 px-1.5 py-0.5 rounded">
                                    ฿{item.specPriceText || item.specPrice}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-medium text-blue-700 text-xs">
                            {p.specifierNames}
                          </div>
                          {p.quoterName && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              เสนอราคา: {p.quoterName}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[160px]">
                          {p.contractorWon ? (
                            <span className="font-medium text-emerald-700">
                              {p.contractorWon}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {p.attachments.length > 0 ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/projects/${p.id}#attachments`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-lg"
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                                {p.attachments.length}
                              </Link>
                              {driveAtt?.url && (
                                <a
                                  href={driveAtt.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="เปิด Google Drive"
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded-lg"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <Link
                            href={`/projects/${p.id}`}
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${st.color}`}
                          >
                            {st.shortLabel}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden space-y-3">
            {projects.map((p) => {
              const st = getStatusMeta(p.status);
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="block bg-white rounded-2xl border border-slate-200 p-4 shadow-xs active:scale-[0.99] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                        {p.projectCode}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatThaiDate(p.reportedDate)}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${st.color}`}
                    >
                      {st.shortLabel}
                    </span>
                  </div>

                  <h3 className="font-semibold text-slate-900 mt-2 line-clamp-2">
                    {p.projectName}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {p.specItems.map((item) => (
                      <span
                        key={item.id}
                        className="text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md font-medium"
                      >
                        {item.modelName}
                        {item.quantityText || item.quantity
                          ? ` (${item.quantityText || `${item.quantity} ${item.unit}`})`
                          : ""}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1 text-blue-700 font-medium">
                      <UserCheck className="w-3.5 h-3.5" />
                      {p.specifierNames}
                    </div>
                    {p.architectCompany && (
                      <div className="truncate max-w-[180px] text-slate-500">
                        {p.architectCompany}
                      </div>
                    )}
                    {p.attachments.length > 0 && (
                      <div className="flex items-center gap-1 text-slate-500">
                        <Paperclip className="w-3.5 h-3.5" />
                        {p.attachments.length}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">
          กำลังโหลดรายชื่อโครงการ...
        </div>
      }
    >
      <ProjectsListContent />
    </Suspense>
  );
}
