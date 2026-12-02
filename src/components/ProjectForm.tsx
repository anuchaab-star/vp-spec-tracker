"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  AlertTriangle,
  ExternalLink,
  Save,
  Link2,
  Upload,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import {
  APPLICATION_SUGGESTIONS,
  ATTACHMENT_CATEGORIES,
  PROJECT_STATUSES,
  UNIT_OPTIONS,
  VP_MODEL_SUGGESTIONS,
  formatThaiDate,
  getStatusMeta,
} from "@/lib/constants";

export interface SpecItemFormRow {
  modelName: string;
  application: string;
  materialFinish: string;
  thickness: string;
  quantity: string;
  unit: string;
  specPriceText: string;
  notes: string;
}

export interface ProjectFormInitialData {
  id?: string;
  reportedDate?: string;
  projectName?: string;
  projectDescription?: string;
  ownerName?: string;
  siteLocation?: string;
  installYear?: string;
  specifierNames?: string;
  quoterName?: string;
  architectCompany?: string;
  architectContact?: string;
  contractorInquiry?: string;
  contractorWon?: string;
  competitors?: string;
  status?: string;
  estimatedValue?: string;
  notes?: string;
  specItems?: SpecItemFormRow[];
}

interface DuplicateMatch {
  id: string;
  projectCode: string;
  projectName: string;
  specifierNames: string;
  architectCompany: string | null;
  status: string;
  reportedDate: string;
  models: string[];
  specPrices: string[];
  matchReasons: string[];
}

const TEAM_SPECIFIER_CHIPS = [
  "คุณเก่ง",
  "คุณแบงค์",
  "คุณวิ",
  "คุณโอ๋",
  "คุณตาล",
  "คุณปู",
  "คุณยุ",
  "คุณต่าย",
  "คุณน้ำ",
  "SCG",
];

const EMPTY_SPEC_ITEM: SpecItemFormRow = {
  modelName: "",
  application: "",
  materialFinish: "",
  thickness: "",
  quantity: "",
  unit: "ตร.ม.",
  specPriceText: "",
  notes: "",
};

export default function ProjectForm({
  mode,
  initialData,
  defaultSpecifierName,
  onSaved,
}: {
  mode: "create" | "edit";
  initialData?: ProjectFormInitialData;
  defaultSpecifierName?: string;
  onSaved?: (projectId: string) => void;
}) {
  const router = useRouter();
  const todayISO = new Date().toISOString().slice(0, 10);

  const [reportedDate, setReportedDate] = useState(
    initialData?.reportedDate
      ? initialData.reportedDate.slice(0, 10)
      : todayISO
  );
  const [projectName, setProjectName] = useState(initialData?.projectName || "");
  const [projectDescription, setProjectDescription] = useState(
    initialData?.projectDescription || ""
  );
  const [ownerName, setOwnerName] = useState(initialData?.ownerName || "");
  const [siteLocation, setSiteLocation] = useState(
    initialData?.siteLocation || ""
  );
  const [installYear, setInstallYear] = useState(initialData?.installYear || "");
  const [specifierNames, setSpecifierNames] = useState(
    initialData?.specifierNames || defaultSpecifierName || ""
  );
  const [quoterName, setQuoterName] = useState(initialData?.quoterName || "");
  const [architectCompany, setArchitectCompany] = useState(
    initialData?.architectCompany || ""
  );
  const [architectContact, setArchitectContact] = useState(
    initialData?.architectContact || ""
  );
  const [contractorInquiry, setContractorInquiry] = useState(
    initialData?.contractorInquiry || ""
  );
  const [contractorWon, setContractorWon] = useState(
    initialData?.contractorWon || ""
  );
  const [competitors, setCompetitors] = useState(initialData?.competitors || "");
  const [status, setStatus] = useState(initialData?.status || "SPEC_IN");
  const [estimatedValue, setEstimatedValue] = useState(
    initialData?.estimatedValue || ""
  );
  const [notes, setNotes] = useState(initialData?.notes || "");

  const [specItems, setSpecItems] = useState<SpecItemFormRow[]>(
    initialData?.specItems && initialData.specItems.length > 0
      ? initialData.specItems
      : [{ ...EMPTY_SPEC_ITEM }]
  );

  // Initial attachments (only in create mode; edit mode manages attachments directly on detail page)
  const [driveLinks, setDriveLinks] = useState<
    { title: string; url: string; category: string }[]
  >([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  // Real-time duplicate checking
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [checkingDup, setCheckingDup] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const hasQuery =
      projectName.trim().length >= 2 ||
      architectCompany.trim().length >= 3 ||
      siteLocation.trim().length >= 3 ||
      ownerName.trim().length >= 3;

    if (!hasQuery) {
      setDuplicates([]);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingDup(true);
      try {
        const res = await fetch("/api/projects/check-duplicate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectName,
            architectCompany,
            siteLocation,
            ownerName,
            excludeId: initialData?.id,
          }),
        });
        const json = await res.json();
        setDuplicates(json.matches || []);
      } catch {
        // ignore transient error
      } finally {
        setCheckingDup(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [projectName, architectCompany, siteLocation, ownerName, initialData?.id]);

  function toggleSpecifierChip(name: string) {
    const current = specifierNames
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (current.includes(name)) {
      setSpecifierNames(current.filter((c) => c !== name).join(", "));
    } else {
      setSpecifierNames([...current, name].join(", "));
    }
  }

  function updateSpecItem(index: number, field: keyof SpecItemFormRow, val: string) {
    setSpecItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: val } : row))
    );
  }

  function addSpecItem() {
    setSpecItems((prev) => [...prev, { ...EMPTY_SPEC_ITEM }]);
  }

  function removeSpecItem(index: number) {
    if (specItems.length <= 1) return;
    setSpecItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const validItems = specItems.filter((i) => i.modelName.trim() !== "");
    if (validItems.length === 0) {
      setError("กรุณาระบุรุ่นสินค้าอย่างน้อย 1 รายการ");
      return;
    }

    const validLinks = driveLinks.filter((l) => l.url.trim() !== "");

    setSubmitting(true);
    try {
      const payload = {
        reportedDate,
        projectName,
        projectDescription,
        ownerName,
        siteLocation,
        installYear,
        specifierNames,
        quoterName,
        architectCompany,
        architectContact,
        contractorInquiry,
        contractorWon,
        competitors,
        status,
        estimatedValue: estimatedValue || null,
        notes,
        specItems: validItems.map((i) => {
          const parsedNum = parseFloat(i.quantity.replace(/,/g, ""));
          const parsedPrice = parseFloat(i.specPriceText.replace(/,/g, ""));
          return {
            modelName: i.modelName,
            application: i.application || null,
            materialFinish: i.materialFinish || null,
            thickness: i.thickness || null,
            quantity: !Number.isNaN(parsedNum) ? parsedNum : null,
            unit: i.unit || "ตร.ม.",
            quantityText: i.quantity ? `${i.quantity} ${i.unit}` : null,
            specPrice: !Number.isNaN(parsedPrice) ? parsedPrice : null,
            specPriceText: i.specPriceText || null,
            notes: i.notes || null,
          };
        }),
        ...(mode === "create"
          ? {
              driveLinks: validLinks.map((l) => ({
                title: l.title.trim() || "โฟลเดอร์ Google Drive",
                url: l.url.trim(),
                category: l.category || "DRIVE_FOLDER",
              })),
            }
          : {}),
      };

      const url =
        mode === "create"
          ? "/api/projects"
          : `/api/projects/${initialData?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "บันทึกไม่สำเร็จ");
        setSubmitting(false);
        return;
      }

      const savedId = json.project?.id || initialData?.id;

      // Upload any pending files in create mode
      if (mode === "create" && savedId && pendingFiles.length > 0) {
        for (const f of pendingFiles) {
          const fd = new FormData();
          fd.append("file", f);
          fd.append("title", f.name);
          fd.append(
            "category",
            f.type.startsWith("image/") ? "PHOTO" : "DRAWING"
          );
          await fetch(`/api/projects/${savedId}/attachments`, {
            method: "POST",
            body: fd,
          });
        }
      }

      if (onSaved && savedId) {
        onSaved(savedId);
      } else if (savedId) {
        router.push(`/projects/${savedId}`);
        router.refresh();
      }
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
      setSubmitting(false);
    }
  }

  const activeSpecList = specifierNames
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Real-time Duplicate & Spec Credit Alert */}
      {duplicates.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-amber-900 text-sm">
                ตรวจพบโครงการใกล้เคียงในระบบ ({duplicates.length} รายการ) — กรุณาเช็คเครดิตก่อนลงทะเบียนซ้ำ!
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                หากเป็นโครงการเดียวกัน กรุณาเข้าไปอัปเดตในรายการเดิมเพื่อไม่ให้เครดิตวางสเปคและราคาวางสเปคทับซ้อนกัน
              </p>
              <div className="mt-3 space-y-2">
                {duplicates.map((d) => {
                  const st = getStatusMeta(d.status);
                  return (
                    <div
                      key={d.id}
                      className="bg-white rounded-xl border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono text-slate-500">
                            {d.projectCode}
                          </span>
                          <span className="font-semibold text-sm text-slate-900">
                            {d.projectName}
                          </span>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${st.color}`}
                          >
                            {st.shortLabel}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>
                            ผู้วางสเปค:{" "}
                            <strong className="text-blue-700">{d.specifierNames}</strong>
                          </span>
                          <span>วันที่: {formatThaiDate(d.reportedDate)}</span>
                          {d.specPrices.length > 0 && (
                            <span>
                              ราคาวางสเปค:{" "}
                              <strong className="text-emerald-700">
                                {d.specPrices.join(", ")}
                              </strong>
                            </span>
                          )}
                          <span className="text-amber-700">
                            ({d.matchReasons.join(", ")})
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/projects/${d.id}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg shrink-0"
                      >
                        เปิดดูโครงการ <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 1: Project Identity */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            1. ข้อมูลโครงการ (Project Info)
          </h2>
          {checkingDup ? (
            <span className="text-xs text-slate-400">กำลังเช็คโครงการซ้ำ...</span>
          ) : projectName.trim().length >= 3 && duplicates.length === 0 ? (
            <span className="text-xs text-emerald-600 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> ไม่พบโครงการซ้ำ
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อโครงการ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="เช่น โครงการอาคารจอดรถ ปตท. สำนักงานใหญ่วิภาวดี"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              วันที่แจ้งวางสเปค <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              required
              value={reportedDate}
              onChange={(e) => setReportedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              เจ้าของโครงการ (Owner)
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="เช่น แสนสิริ, ปตท., อบจ.สงขลา"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-5">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              สถานที่ตั้งโครงการ (Site Location)
            </label>
            <input
              type="text"
              value={siteLocation}
              onChange={(e) => setSiteLocation(e.target.value)}
              placeholder="เช่น ซอยนวมินทร์ 74 เขตบึงกุ่ม กรุงเทพฯ"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ปี / ช่วงเวลาติดตั้ง
            </label>
            <input
              type="text"
              value={installYear}
              onChange={(e) => setInstallYear(e.target.value)}
              placeholder="เช่น 2569 หรือ Q3/2569"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-12">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              รายละเอียดเพิ่มเติมของโครงการ
            </label>
            <textarea
              rows={2}
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              placeholder="รายละเอียดหน้างาน เงื่อนไขแบบ หรือข้อมูลจากสเปคกลาง"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Multi-Item Spec List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. รายการรุ่นสินค้าที่วางสเปค ({specItems.length} รายการ)
            </h2>
            <p className="text-xs text-slate-500">
              เพิ่มได้หลายรุ่นในโครงการเดียว เช่น ฝ้า XS-62 + Catwalk XS-43 + ราวกันตก FM-2200
            </p>
          </div>
          <button
            type="button"
            onClick={addSpecItem}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-2 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> เพิ่มรุ่นสินค้า
          </button>
        </div>

        <datalist id="vp-model-list">
          {VP_MODEL_SUGGESTIONS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <datalist id="vp-app-list">
          {APPLICATION_SUGGESTIONS.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>

        <div className="space-y-3">
          {specItems.map((item, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  รายการที่ {idx + 1}
                </span>
                {specItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSpecItem(idx)}
                    className="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> ลบรายการ
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    รุ่นสินค้า <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    list="vp-model-list"
                    required
                    value={item.modelName}
                    onChange={(e) =>
                      updateSpecItem(idx, "modelName", e.target.value)
                    }
                    placeholder="เช่น XS-43, FM-1900, G-5s"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    จุดใช้งาน
                  </label>
                  <input
                    type="text"
                    list="vp-app-list"
                    value={item.application}
                    onChange={(e) =>
                      updateSpecItem(idx, "application", e.target.value)
                    }
                    placeholder="ฝ้า, ราวกันตก..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    วัสดุ / ทำสี
                  </label>
                  <input
                    type="text"
                    value={item.materialFinish}
                    onChange={(e) =>
                      updateSpecItem(idx, "materialFinish", e.target.value)
                    }
                    placeholder="เหล็กอบสีฝุ่นเทา / อลูฯ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ปริมาณ + หน่วย
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={item.quantity}
                      onChange={(e) =>
                        updateSpecItem(idx, "quantity", e.target.value)
                      }
                      placeholder="เช่น 500"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateSpecItem(idx, "unit", e.target.value)
                      }
                      className="px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ราคาวางสเปค (บาท)
                  </label>
                  <input
                    type="text"
                    value={item.specPriceText}
                    onChange={(e) =>
                      updateSpecItem(idx, "specPriceText", e.target.value)
                    }
                    placeholder="เช่น 1500 / ตรม.รวมอบสี"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Credit, Partners & Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
          3. เครดิตผู้วางสเปค คู่ค้า คู่เทียบ และสถานะ
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ผู้วางสเปค (เจ้าของเครดิต) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={specifierNames}
              onChange={(e) => setSpecifierNames(e.target.value)}
              placeholder="รองรับหลายคน คั่นด้วยเครื่องหมายจุลภาค เช่น คุณวิ, คุณโอ๋"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TEAM_SPECIFIER_CHIPS.map((name) => {
                const selected = activeSpecList.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleSpecifierChip(name)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      selected
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ผู้เสนอราคา
            </label>
            <input
              type="text"
              value={quoterName}
              onChange={(e) => setQuoterName(e.target.value)}
              placeholder="เช่น คุณปู, คุณนช, คุณเก่ง"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              สถานะโครงการ
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              บริษัทออกแบบ (บ.ออกแบบ / สถาปนิก)
            </label>
            <input
              type="text"
              value={architectCompany}
              onChange={(e) => setArchitectCompany(e.target.value)}
              placeholder="เช่น A49, DWP CITY SPACE, D.103"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อคู่เทียบ (Competitors)
            </label>
            <input
              type="text"
              value={competitors}
              onChange={(e) => setCompetitors(e.target.value)}
              placeholder="เช่น V&P, SCG (TOP Steel), Siam T.A.N."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ที่อยู่ / เบอร์โทร / เลขผู้เสียภาษี บ.ออกแบบ
            </label>
            <textarea
              rows={2}
              value={architectContact}
              onChange={(e) => setArchitectContact(e.target.value)}
              placeholder="ข้อมูลติดต่อสถาปนิก"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ผู้รับเหมาที่สอบถามราคา (ชื่อ / เบอร์ติดต่อ / ที่อยู่)
            </label>
            <textarea
              rows={2}
              value={contractorInquiry}
              onChange={(e) => setContractorInquiry(e.target.value)}
              placeholder="รายละเอียด ผรม. ที่สอบถามราคาเข้ามา"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ผู้รับเหมาที่ได้ขาย (ผรม.ที่ได้ขาย)
            </label>
            <input
              type="text"
              value={contractorWon}
              onChange={(e) => setContractorWon(e.target.value)}
              placeholder="ระบุเมื่อปิดการขายแล้ว เช่น เอวา คอมพานี"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              มูลค่าโครงการประเมิน (บาท)
            </label>
            <input
              type="number"
              step="any"
              value={estimatedValue}
              onChange={(e) => setEstimatedValue(e.target.value)}
              placeholder="เช่น 450000"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-12">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              หมายเหตุ / สิ่งที่ต้องติดตามต่อ
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น รอสรุปเหล็กดำหรือกัลวาไนซ์, ส่งตัวอย่างแล้ว"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Section 4: Attachments (Create mode) */}
      {mode === "create" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                4. แนบลิงก์ Google Drive หรืออัปโหลดไฟล์เอกสาร
              </h2>
              <p className="text-xs text-slate-500">
                สามารถวางลิงก์โฟลเดอร์ Google Drive และ/หรืออัปโหลดไฟล์แบบ PDF, รูปภาพ (สูงสุด 10MB/ไฟล์)
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setDriveLinks((prev) => [
                  ...prev,
                  { title: "", url: "", category: "DRIVE_FOLDER" },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              <Link2 className="w-4 h-4" /> เพิ่มลิงก์ Google Drive
            </button>
          </div>

          {driveLinks.map((link, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-slate-50 p-3 rounded-xl border border-slate-200"
            >
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  ชื่อเอกสาร
                </label>
                <input
                  type="text"
                  value={link.title}
                  onChange={(e) =>
                    setDriveLinks((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, title: e.target.value } : l
                      )
                    )
                  }
                  placeholder="เช่น โฟลเดอร์แบบขยาย"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  หมวดหมู่
                </label>
                <select
                  value={link.category}
                  onChange={(e) =>
                    setDriveLinks((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, category: e.target.value } : l
                      )
                    )
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  {ATTACHMENT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  URL ลิงก์ Google Drive
                </label>
                <input
                  type="url"
                  value={link.url}
                  onChange={(e) =>
                    setDriveLinks((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, url: e.target.value } : l
                      )
                    )
                  }
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setDriveLinks((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          <div>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-4 cursor-pointer bg-slate-50/50 transition text-sm text-slate-600">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>เลือกไฟล์เพื่ออัปโหลดเข้าสู่ระบบ (PDF, JPG, PNG, XLSX)</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setPendingFiles((prev) => [...prev, ...files]);
                }}
              />
            </label>
            {pendingFiles.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {pendingFiles.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between text-xs bg-blue-50 text-blue-900 px-3 py-2 rounded-lg"
                  >
                    <span className="truncate">
                      {f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingFiles((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-rose-600 hover:underline ml-2 cursor-pointer"
                    >
                      ลบ
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submit Bar */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
        <Link
          href={mode === "edit" && initialData?.id ? `/projects/${initialData.id}` : "/projects"}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> ยกเลิกและกลับ
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold px-6 py-3 text-sm shadow-sm transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {submitting
            ? "กำลังบันทึก..."
            : mode === "create"
            ? "บันทึกแจ้งโครงการวางสเปค"
            : "บันทึกการแก้ไขโครงการ"}
        </button>
      </div>
    </form>
  );
}
