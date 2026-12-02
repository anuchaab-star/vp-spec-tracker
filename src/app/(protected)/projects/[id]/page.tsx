"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Printer,
  Link2,
  Upload,
  ExternalLink,
  FileText,
  Download,
  Send,
  Building2,
  MapPin,
  UserCheck,
  Briefcase,
  Scale,
  Calendar,
  CheckCircle2,
  Clock,
  X,
} from "lucide-react";
import ProjectForm from "@/components/ProjectForm";
import {
  ATTACHMENT_CATEGORIES,
  PROJECT_STATUSES,
  formatNumber,
  formatThaiDate,
  getStatusMeta,
} from "@/lib/constants";

interface SpecItem {
  id: string;
  modelName: string;
  application: string | null;
  materialFinish: string | null;
  thickness: string | null;
  quantity: number | null;
  unit: string;
  quantityText: string | null;
  specPrice: number | null;
  specPriceText: string | null;
  notes: string | null;
}

interface Attachment {
  id: string;
  kind: "DRIVE_LINK" | "UPLOADED_FILE";
  title: string;
  category: string;
  url: string | null;
  originalName: string | null;
  fileSize: number | null;
  createdAt: string;
  uploadedBy?: { displayName: string } | null;
}

interface ActivityLog {
  id: string;
  action: string;
  message: string;
  authorName: string;
  createdAt: string;
}

interface ProjectDetail {
  id: string;
  projectCode: string;
  reportedDate: string;
  projectName: string;
  projectDescription: string | null;
  ownerName: string | null;
  siteLocation: string | null;
  installYear: string | null;
  specifierNames: string;
  quoterName: string | null;
  architectCompany: string | null;
  architectContact: string | null;
  contractorInquiry: string | null;
  contractorWon: string | null;
  competitors: string | null;
  status: string;
  estimatedValue: number | null;
  notes: string | null;
  specItems: SpecItem[];
  attachments: Attachment[];
  activities: ActivityLog[];
}

interface Permissions {
  canEditFull: boolean;
  canUpdateQuote: boolean;
  canDelete: boolean;
}

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [permissions, setPermissions] = useState<Permissions>({
    canEditFull: false,
    canUpdateQuote: false,
    canDelete: false,
  });
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  // Quick Quote / Status Update panel
  const [qStatus, setQStatus] = useState("SPEC_IN");
  const [qQuoter, setQQuoter] = useState("");
  const [qContractorWon, setQContractorWon] = useState("");
  const [qEstValue, setQEstValue] = useState("");
  const [qSaving, setQSaving] = useState(false);
  const [qToast, setQToast] = useState("");

  // Attachments
  const [attTab, setAttTab] = useState<"drive" | "upload">("drive");
  const [driveTitle, setDriveTitle] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [driveCategory, setDriveCategory] = useState("DRIVE_FOLDER");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("DRAWING");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [attSaving, setAttSaving] = useState(false);
  const [attError, setAttError] = useState("");

  // Activity note
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) {
        setProject(null);
        setLoading(false);
        return;
      }
      const json = await res.json();
      setProject(json.project);
      setPermissions(json.permissions);
      setQStatus(json.project.status);
      setQQuoter(json.project.quoterName || "");
      setQContractorWon(json.project.contractorWon || "");
      setQEstValue(
        json.project.estimatedValue ? String(json.project.estimatedValue) : ""
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  async function handleQuickQuoteUpdate(e: React.FormEvent) {
    e.preventDefault();
    setQSaving(true);
    setQToast("");
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: qStatus,
          quoterName: qQuoter,
          contractorWon: qContractorWon,
          estimatedValue: qEstValue || null,
        }),
      });
      if (res.ok) {
        setQToast("อัปเดตสถานะและการเสนอราคาเรียบร้อยแล้ว");
        await loadProject();
        setTimeout(() => setQToast(""), 3000);
      }
    } finally {
      setQSaving(false);
    }
  }

  async function handleAddDriveLink(e: React.FormEvent) {
    e.preventDefault();
    setAttError("");
    setAttSaving(true);
    try {
      const res = await fetch(`/api/projects/${id}/attachments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: driveTitle || "ลิงก์ Google Drive",
          url: driveUrl,
          category: driveCategory,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAttError(json.error || "ไม่สามารถแนบลิงก์ได้");
      } else {
        setDriveTitle("");
        setDriveUrl("");
        await loadProject();
      }
    } finally {
      setAttSaving(false);
    }
  }

  async function handleUploadFile(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) {
      setAttError("กรุณาเลือกไฟล์");
      return;
    }
    setAttError("");
    setAttSaving(true);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("title", uploadTitle || uploadFile.name);
      fd.append("category", uploadCategory);

      const res = await fetch(`/api/projects/${id}/attachments`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setAttError(json.error || "อัปโหลดไม่สำเร็จ");
      } else {
        setUploadTitle("");
        setUploadFile(null);
        await loadProject();
      }
    } finally {
      setAttSaving(false);
    }
  }

  async function handleDeleteAttachment(attId: string) {
    if (!confirm("ยืนยันการลบไฟล์แนบนี้?")) return;
    const res = await fetch(`/api/attachments/${attId}`, { method: "DELETE" });
    if (res.ok) {
      await loadProject();
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setNoteSaving(true);
    try {
      const res = await fetch(`/api/projects/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: noteText }),
      });
      if (res.ok) {
        setNoteText("");
        await loadProject();
      }
    } finally {
      setNoteSaving(false);
    }
  }

  async function handleDeleteProject() {
    if (!confirm(`ยืนยันการลบโครงการ "${project?.projectName}" อย่างถาวร?`)) {
      return;
    }
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/projects");
      router.refresh();
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-slate-200 rounded-lg w-72" />
        <div className="h-44 bg-slate-200 rounded-2xl" />
        <div className="h-64 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <p className="text-slate-600 mb-4">ไม่พบข้อมูลโครงการนี้</p>
        <Link href="/projects" className="text-blue-600 font-medium hover:underline">
          ← กลับหน้ารายชื่อโครงการ
        </Link>
      </div>
    );
  }

  if (editMode) {
    return (
      <div className="space-y-4 max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              แก้ไขโครงการ {project.projectCode}
            </h1>
            <p className="text-sm text-slate-500">{project.projectName}</p>
          </div>
          <button
            onClick={() => setEditMode(false)}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-300 bg-white cursor-pointer"
          >
            <X className="w-4 h-4" /> ปิดโหมดแก้ไข
          </button>
        </div>

        <ProjectForm
          mode="edit"
          initialData={{
            id: project.id,
            reportedDate: project.reportedDate,
            projectName: project.projectName,
            projectDescription: project.projectDescription || "",
            ownerName: project.ownerName || "",
            siteLocation: project.siteLocation || "",
            installYear: project.installYear || "",
            specifierNames: project.specifierNames,
            quoterName: project.quoterName || "",
            architectCompany: project.architectCompany || "",
            architectContact: project.architectContact || "",
            contractorInquiry: project.contractorInquiry || "",
            contractorWon: project.contractorWon || "",
            competitors: project.competitors || "",
            status: project.status,
            estimatedValue: project.estimatedValue
              ? String(project.estimatedValue)
              : "",
            notes: project.notes || "",
            specItems: project.specItems.map((i) => ({
              modelName: i.modelName,
              application: i.application || "",
              materialFinish: i.materialFinish || "",
              thickness: i.thickness || "",
              quantity: i.quantity ? String(i.quantity) : "",
              unit: i.unit || "ตร.ม.",
              specPriceText:
                i.specPriceText || (i.specPrice ? String(i.specPrice) : ""),
              notes: i.notes || "",
            })),
          }}
          onSaved={async () => {
            setEditMode(false);
            await loadProject();
          }}
        />
      </div>
    );
  }

  const st = getStatusMeta(project.status);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> กลับรายชื่อโครงการ
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" /> พิมพ์สรุป
          </button>
          {permissions.canEditFull && (
            <button
              onClick={() => setEditMode(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Pencil className="w-4 h-4" /> แก้ไขข้อมูลสเปค
            </button>
          )}
          {permissions.canDelete && (
            <button
              onClick={handleDeleteProject}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> ลบ
            </button>
          )}
        </div>
      </div>

      {/* Project Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="font-mono text-xs font-semibold bg-slate-900 text-white px-2.5 py-1 rounded-lg">
            {project.projectCode}
          </span>
          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full border ${st.color}`}
          >
            {st.label}
          </span>
          <span className="text-xs text-slate-500 flex items-center gap-1 ml-auto">
            <Calendar className="w-3.5 h-3.5" />
            แจ้งเมื่อ {formatThaiDate(project.reportedDate)}
            {project.installYear ? ` • ติดตั้งปี ${project.installYear}` : ""}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          {project.projectName}
        </h1>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
          {project.ownerName && (
            <span className="flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-slate-400" />
              เจ้าของงาน: <strong className="text-slate-900">{project.ownerName}</strong>
            </span>
          )}
          {project.siteLocation && (
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-slate-400" />
              {project.siteLocation}
            </span>
          )}
        </div>

        {project.projectDescription && (
          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-700 whitespace-pre-wrap">
            {project.projectDescription}
          </div>
        )}

        {/* Key Credits & Partners Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5">
            <div className="text-xs font-medium text-blue-700 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" /> ผู้วางสเปค (เครดิต)
            </div>
            <div className="font-bold text-slate-900 mt-1">
              {project.specifierNames}
            </div>
          </div>

          <div className="rounded-xl bg-purple-50/70 border border-purple-200 p-3.5">
            <div className="text-xs font-medium text-purple-700">
              ผู้เสนอราคา
            </div>
            <div className="font-bold text-slate-900 mt-1">
              {project.quoterName || "-"}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" /> บริษัทออกแบบ
            </div>
            <div className="font-semibold text-slate-900 mt-1">
              {project.architectCompany || "-"}
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
            <div className="text-xs font-medium text-emerald-700">
              ผรม.ที่ได้ขาย
            </div>
            <div className="font-bold text-emerald-900 mt-1">
              {project.contractorWon || "-"}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Spec Items, Partner Details, Attachments */}
        <div className="lg:col-span-2 space-y-6">
          {/* Spec Items Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              รายการรุ่นสินค้าที่วางสเปค ({project.specItems.length} รายการ)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">รุ่นที่เสนอ</th>
                    <th className="py-2.5 px-3 text-left font-semibold">จุดใช้งาน</th>
                    <th className="py-2.5 px-3 text-left font-semibold">วัสดุ / ทำสี / ความหนา</th>
                    <th className="py-2.5 px-3 text-right font-semibold">ปริมาณ</th>
                    <th className="py-2.5 px-3 text-right font-semibold">ราคาวางสเปค</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {project.specItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {item.modelName}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {item.application || "-"}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {[item.materialFinish, item.thickness]
                          .filter(Boolean)
                          .join(" • ") || "-"}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
                        {item.quantityText ||
                          (item.quantity
                            ? `${formatNumber(item.quantity)} ${item.unit}`
                            : "-")}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {item.specPriceText ||
                          (item.specPrice
                            ? `${formatNumber(item.specPrice)} บ.`
                            : "-")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Partners, Competitors & Notes */}
          {(project.architectContact ||
            project.contractorInquiry ||
            project.competitors ||
            project.notes) && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                รายละเอียดคู่ค้า คู่เทียบ และหมายเหตุ
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {project.competitors && (
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 md:col-span-2">
                    <div className="text-xs font-semibold text-amber-800 flex items-center gap-1.5 mb-1">
                      <Scale className="w-3.5 h-3.5" /> รายชื่อคู่เทียบ
                    </div>
                    <div className="text-slate-800">{project.competitors}</div>
                  </div>
                )}
                {project.architectContact && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500 mb-1">
                      ข้อมูลติดต่อ บ.ออกแบบ
                    </div>
                    <div className="text-slate-800 whitespace-pre-wrap text-xs leading-relaxed">
                      {project.architectContact}
                    </div>
                  </div>
                )}
                {project.contractorInquiry && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                    <div className="text-xs font-semibold text-slate-500 mb-1">
                      ผู้รับเหมาที่สอบถามราคา
                    </div>
                    <div className="text-slate-800 whitespace-pre-wrap text-xs leading-relaxed">
                      {project.contractorInquiry}
                    </div>
                  </div>
                )}
                {project.notes && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 md:col-span-2">
                    <div className="text-xs font-semibold text-slate-500 mb-1">
                      หมายเหตุโครงการ
                    </div>
                    <div className="text-slate-800 whitespace-pre-wrap">
                      {project.notes}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Attachments Manager (Google Drive + File Upload) */}
          <div
            id="attachments"
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                เอกสารและไฟล์แนบ ({project.attachments.length})
              </h2>
            </div>

            {project.attachments.length === 0 ? (
              <div className="text-sm text-slate-400 text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                ยังไม่มีลิงก์ Google Drive หรือไฟล์แนบในโครงการนี้
              </div>
            ) : (
              <div className="space-y-2">
                {project.attachments.map((att) => {
                  const catLabel =
                    ATTACHMENT_CATEGORIES.find((c) => c.value === att.category)
                      ?.label || att.category;
                  return (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            att.kind === "DRIVE_LINK"
                              ? "bg-blue-50 text-blue-600"
                              : "bg-emerald-50 text-emerald-600"
                          }`}
                        >
                          {att.kind === "DRIVE_LINK" ? (
                            <Link2 className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {att.title}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
                            <span>{catLabel}</span>
                            {att.fileSize && (
                              <span>
                                • {(att.fileSize / 1024 / 1024).toFixed(2)} MB
                              </span>
                            )}
                            <span>• {formatThaiDate(att.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {att.kind === "DRIVE_LINK" && att.url ? (
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg"
                          >
                            เปิดลิงก์ <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <a
                            href={`/api/attachments/${att.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg"
                          >
                            เปิด/ดาวน์โหลด <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => handleDeleteAttachment(att.id)}
                          className="no-print p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="ลบไฟล์แนบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Attachment Tabs */}
            <div className="no-print pt-3 border-t border-slate-100">
              <div className="flex gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setAttTab("drive")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    attTab === "drive"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" /> แนบลิงก์ Google Drive
                </button>
                <button
                  type="button"
                  onClick={() => setAttTab("upload")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    attTab === "upload"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" /> อัปโหลดไฟล์เข้าสู่ระบบ
                </button>
              </div>

              {attError && (
                <div className="mb-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                  {attError}
                </div>
              )}

              {attTab === "drive" ? (
                <form
                  onSubmit={handleAddDriveLink}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    value={driveTitle}
                    onChange={(e) => setDriveTitle(e.target.value)}
                    placeholder="ชื่อเอกสาร เช่น โฟลเดอร์แบบขยาย"
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <select
                    value={driveCategory}
                    onChange={(e) => setDriveCategory(e.target.value)}
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {ATTACHMENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    required
                    value={driveUrl}
                    onChange={(e) => setDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <div className="sm:col-span-12 flex justify-end">
                    <button
                      type="submit"
                      disabled={attSaving}
                      className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {attSaving ? "กำลังบันทึก..." : "+ เพิ่มลิงก์ Google Drive"}
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={handleUploadFile}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="ตั้งชื่อไฟล์ (เว้นว่างจะใช้ชื่อไฟล์เดิม)"
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {ATTACHMENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="file"
                    required
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="sm:col-span-5 text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-medium hover:file:bg-slate-200 border border-slate-300 rounded-xl p-1"
                  />
                  <div className="sm:col-span-12 flex justify-end">
                    <button
                      type="submit"
                      disabled={attSaving}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {attSaving ? "กำลังอัปโหลด..." : "+ อัปโหลดเอกสาร"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Quick Status Update + Activity Timeline */}
        <div className="space-y-6">
          {/* Quick Status / Quote Update */}
          {permissions.canUpdateQuote && (
            <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                อัปเดตสถานะ / การเสนอราคา
              </h2>
              <form onSubmit={handleQuickQuoteUpdate} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    สถานะโครงการ
                  </label>
                  <select
                    value={qStatus}
                    onChange={(e) => setQStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ผู้เสนอราคา
                  </label>
                  <input
                    type="text"
                    value={qQuoter}
                    onChange={(e) => setQQuoter(e.target.value)}
                    placeholder="เช่น คุณปู, คุณนช, คุณเก่ง"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ผรม.ที่ได้ขาย (เมื่อปิดงาน)
                  </label>
                  <input
                    type="text"
                    value={qContractorWon}
                    onChange={(e) => setQContractorWon(e.target.value)}
                    placeholder="ชื่อผู้รับเหมาที่ได้สั่งซื้อ"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    มูลค่าประเมิน (บาท)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={qEstValue}
                    onChange={(e) => setQEstValue(e.target.value)}
                    placeholder="เช่น 350000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                {qToast && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{qToast}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={qSaving}
                  className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-sm font-semibold transition cursor-pointer"
                >
                  {qSaving ? "กำลังบันทึก..." : "บันทึกการอัปเดต"}
                </button>
              </form>
            </div>
          )}

          {/* Activity Log & Notes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              บันทึกการติดตามงาน (Timeline)
            </h2>

            <form onSubmit={handleAddNote} className="no-print flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="เพิ่มบันทึกติดตาม เช่น ส่งตัวอย่างแล้ว..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                disabled={noteSaving || !noteText.trim()}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white px-3.5 py-2 cursor-pointer"
                title="ส่งบันทึก"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {project.activities.map((act) => (
                <div
                  key={act.id}
                  className="border-l-2 border-slate-200 pl-3 py-0.5 text-xs"
                >
                  <div className="text-slate-800 leading-relaxed">
                    {act.message}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {act.authorName} • {formatThaiDate(act.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
