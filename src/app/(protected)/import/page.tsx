"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { formatThaiDate, getStatusMeta } from "@/lib/constants";

interface PreviewRecord {
  sourceRow: number;
  reportedDate: string;
  projectName: string;
  specifierNames: string;
  quoterName?: string;
  architectCompany?: string;
  status: string;
  specItems: { modelName: string; quantityText?: string; specPriceText?: string }[];
  attachments: { title: string; url: string }[];
  isDuplicateName: boolean;
}

export default function ImportExcelPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [previewData, setPreviewData] = useState<{
    totalParsed: number;
    newCount: number;
    duplicateCount: number;
    preview: PreviewRecord[];
  } | null>(null);
  const [importResult, setImportResult] = useState<{
    inserted: number;
    skipped: number;
    totalParsed: number;
  } | null>(null);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError("");
    setImportResult(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/import-excel?preview=1", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "ไม่สามารถอ่านไฟล์ Excel ได้");
      } else {
        setPreviewData(json);
      }
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmImport() {
    if (!file) return;
    setError("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/import-excel", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "นำเข้าไม่สำเร็จ");
      } else {
        setImportResult(json);
        setPreviewData(null);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          นำเข้าข้อมูลจากไฟล์ Excel (.xlsx)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          รองรับโครงสร้างไฟล์ <code className="bg-slate-200 px-1.5 py-0.5 rounded text-xs">รายชื่อโครงการ.xlsx</code> โดยจะแปลงวันที่ พ.ศ./ค.ศ. รวมรายการหลายรุ่นในโครงการเดียวกัน และดึงลิงก์ Google Drive ให้อัตโนมัติ
        </p>
      </div>

      {/* Upload Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <form onSubmit={handlePreview} className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 cursor-pointer bg-slate-50/70 transition">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div className="text-sm font-semibold text-slate-800">
              {file ? file.name : "คลิกเพื่อเลือกไฟล์ Excel (.xlsx)"}
            </div>
            <div className="text-xs text-slate-500">
              ระบบจะตรวจสอบและแสดงตัวอย่างก่อนบันทึกจริง (ข้ามโครงการที่มีชื่อซ้ำในฐานข้อมูลให้อัตโนมัติ)
            </div>
            <input
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setPreviewData(null);
                setImportResult(null);
                setError("");
              }}
            />
          </label>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!file || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {loading ? "กำลังวิเคราะห์ไฟล์..." : "ตรวจสอบข้อมูลก่อนนำเข้า (Preview)"}
            </button>
          </div>
        </form>
      </div>

      {/* Import Success */}
      {importResult && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-900">
                นำเข้าข้อมูลสำเร็จ!
              </div>
              <div className="text-sm text-emerald-800 mt-0.5">
                เพิ่มโครงการใหม่ <strong>{importResult.inserted}</strong> รายการ • ข้ามรายการที่ซ้ำ{" "}
                <strong>{importResult.skipped}</strong> รายการ (จากทั้งหมด {importResult.totalParsed} โครงการในไฟล์)
              </div>
            </div>
          </div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold shrink-0"
          >
            ดูรายชื่อโครงการ <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Preview Table */}
      {previewData && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ผลการตรวจสอบข้อมูล ({previewData.totalParsed} โครงการ)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                รายการใหม่ที่จะนำเข้า:{" "}
                <strong className="text-emerald-700">{previewData.newCount}</strong> •
                รายการที่มีอยู่แล้ว (จะถูกข้าม):{" "}
                <strong className="text-amber-700">{previewData.duplicateCount}</strong>
              </p>
            </div>
            <button
              onClick={handleConfirmImport}
              disabled={loading || previewData.newCount === 0}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              {loading
                ? "กำลังนำเข้า..."
                : `ยืนยันนำเข้า ${previewData.newCount} โครงการใหม่`}
            </button>
          </div>

          <div className="overflow-x-auto max-h-[480px] overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 text-left">แถว</th>
                  <th className="py-2.5 px-3 text-left">วันที่แจ้ง</th>
                  <th className="py-2.5 px-3 text-left">ชื่อโครงการ</th>
                  <th className="py-2.5 px-3 text-left">รุ่นสินค้า</th>
                  <th className="py-2.5 px-3 text-left">ผู้วางสเปค</th>
                  <th className="py-2.5 px-3 text-left">สถานะ</th>
                  <th className="py-2.5 px-3 text-center">การนำเข้า</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.preview.map((row) => {
                  const st = getStatusMeta(row.status);
                  return (
                    <tr
                      key={row.sourceRow}
                      className={row.isDuplicateName ? "bg-amber-50/50 text-slate-400" : ""}
                    >
                      <td className="py-2 px-3 font-mono">{row.sourceRow}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {formatThaiDate(row.reportedDate)}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-800 max-w-xs truncate">
                        {row.projectName}
                      </td>
                      <td className="py-2 px-3">
                        {row.specItems.map((i) => i.modelName).join(", ")}
                      </td>
                      <td className="py-2 px-3">{row.specifierNames}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] ${st.color}`}
                        >
                          {st.shortLabel}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        {row.isDuplicateName ? (
                          <span className="text-amber-700 font-medium">ซ้ำ (ข้าม)</span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">นำเข้าใหม่</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
