export const PROJECT_STATUSES = [
  {
    value: "SPEC_IN",
    label: "วางสเปคแล้ว",
    shortLabel: "วางสเปค",
    color: "bg-blue-100 text-blue-800 border-blue-200",
    dot: "bg-blue-500",
  },
  {
    value: "BIDDING",
    label: "รอแบบ / รอประมูล",
    shortLabel: "รอประมูล",
    color: "bg-amber-100 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  {
    value: "QUOTING",
    label: "กำลังเสนอราคา",
    shortLabel: "เสนอราคา",
    color: "bg-purple-100 text-purple-800 border-purple-200",
    dot: "bg-purple-500",
  },
  {
    value: "WON",
    label: "ปิดการขาย (Win)",
    shortLabel: "ได้ขาย (Win)",
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
  },
  {
    value: "LOST",
    label: "หลุดสเปค (Lost)",
    shortLabel: "หลุดสเปค",
    color: "bg-rose-100 text-rose-800 border-rose-200",
    dot: "bg-rose-500",
  },
  {
    value: "ON_HOLD",
    label: "ชะลอโครงการ",
    shortLabel: "ชะลอ",
    color: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]["value"];

export function getStatusMeta(status: string) {
  return (
    PROJECT_STATUSES.find((s) => s.value === status) ?? PROJECT_STATUSES[0]
  );
}

export const USER_ROLES = [
  {
    value: "ADMIN",
    label: "ผู้ดูแลระบบ (Admin)",
    badge: "bg-slate-900 text-white",
  },
  {
    value: "SPECIFIER",
    label: "ทีมวางสเปค (Specifier)",
    badge: "bg-blue-600 text-white",
  },
] as const;

export type UserRole = (typeof USER_ROLES)[number]["value"];

export function getRoleMeta(role: string) {
  return USER_ROLES.find((r) => r.value === role) ?? USER_ROLES[1];
}

export const VP_MODEL_SUGGESTIONS = [
  "XS-31",
  "XS-32",
  "XS-33",
  "XS-41",
  "XS-42",
  "XS-43",
  "XS-52",
  "XS-62",
  "XS-63",
  "G-5",
  "G-5s",
  "G-7",
  "G-10",
  "FM-1900",
  "FM-2200",
  "ลวดตาข่าย",
];

export const APPLICATION_SUGGESTIONS = [
  "ฝ้าเพดาน (Ceiling)",
  "ราวกันตก (Railing)",
  "หน้ากากอาคาร (Facade)",
  "Catwalk / Gangway",
  "ผนังบันได",
  "ระเบียง",
  "กันนก",
  "งานป้าย",
  "อื่นๆ",
];

export const UNIT_OPTIONS = ["ตร.ม.", "แผ่น", "เมตร", "ชุด", "งาน"] as const;

export const ATTACHMENT_CATEGORIES = [
  { value: "DRIVE_FOLDER", label: "โฟลเดอร์ Google Drive" },
  { value: "DRAWING", label: "แบบขยาย / Drawing (PDF/CAD)" },
  { value: "QUOTATION", label: "ใบเสนอราคา / สอบถามราคา" },
  { value: "PHOTO", label: "รูปหน้างาน / ตัวอย่าง" },
  { value: "SPEC_SHEET", label: "เอกสารสเปคกลาง / BOQ" },
  { value: "OTHER", label: "เอกสารอื่นๆ" },
] as const;

export const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export function formatThaiDate(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "-";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const month = THAI_MONTHS_SHORT[d.getMonth()];
  const yearBE = d.getFullYear() + 543;
  return `${day} ${month} ${yearBE}`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "-";
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Normalize Thai person names:
 * - Fixes double Sara E (\u0e40\u0e40 -> \u0e41) e.g. "คุณเเบงค์" -> "คุณแบงค์"
 * - Splits co-specifiers separated by / or ,
 */
export function normalizePersonNames(raw: string | null | undefined): string {
  if (!raw) return "";
  const fixed = raw
    .replace(/\u0e40\u0e40/g, "\u0e41")
    .replace(/\s+/g, " ")
    .trim();

  const parts = fixed
    .split(/[/,]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const unique = Array.from(new Set(parts));
  return unique.join(", ");
}

export function normalizeTextForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/\u0e40\u0e40/g, "\u0e41")
    .replace(/โครงการ|บริษัท|บจก\.?|หจก\.?|จำกัด|อาคาร|งาน|แบบ/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
