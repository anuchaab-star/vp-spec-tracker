import ExcelJS from "exceljs";
import { normalizePersonNames } from "./constants";

export interface ParsedSpecItem {
  modelName: string;
  application?: string;
  materialFinish?: string;
  thickness?: string;
  quantity?: number;
  unit: string;
  quantityText?: string;
  specPrice?: number;
  specPriceText?: string;
  notes?: string;
}

export interface ParsedAttachment {
  kind: "DRIVE_LINK";
  title: string;
  category: string;
  url: string;
}

export interface ParsedProjectRecord {
  sourceRow: number;
  reportedDate: Date;
  projectName: string;
  projectDescription?: string;
  ownerName?: string;
  siteLocation?: string;
  installYear?: string;
  specifierNames: string;
  quoterName?: string;
  architectCompany?: string;
  architectContact?: string;
  contractorInquiry?: string;
  contractorWon?: string;
  competitors?: string;
  status: string;
  notes?: string;
  specItems: ParsedSpecItem[];
  attachments: ParsedAttachment[];
}

const THAI_MONTH_MAP: Record<string, number> = {
  "มค": 1, "ม.ค": 1, "ม.ค.": 1, "มกราคม": 1,
  "กพ": 2, "ก.พ": 2, "ก.พ.": 2, "กุมภาพันธ์": 2,
  "มีค": 3, "มี.ค": 3, "มี.ค.": 3, "มีนาคม": 3,
  "เมย": 4, "เม.ย": 4, "เม.ย.": 4, "เมษายน": 4,
  "พค": 5, "พ.ค": 5, "พ.ค.": 5, "พฤษภาคม": 5,
  "มิย": 6, "มิ.ย": 6, "มิ.ย.": 6, "มิถุนายน": 6,
  "กค": 7, "ก.ค": 7, "ก.ค.": 7, "กรกฎาคม": 7,
  "สค": 8, "ส.ค": 8, "ส.ค.": 8, "สิงหาคม": 8,
  "กย": 9, "ก.ย": 9, "ก.ย.": 9, "กันยายน": 9,
  "ตค": 10, "ต.ค": 10, "ต.ค.": 10, "ตุลาคม": 10,
  "พย": 11, "พ.ย": 11, "พ.ย.": 11, "พฤศจิกายน": 11,
  "ธค": 12, "ธ.ค": 12, "ธ.ค.": 12, "ธันวาคม": 12,
};

function convertToCEYear(y: number): number {
  if (y >= 2400) return y - 543; // Buddhist Era 2567 -> 2024
  if (y >= 1960 && y <= 1985) return y - 1900 + 2500 - 543; // Excel parsed 2-digit BE e.g. 68 -> 1968 -> 2568 -> 2025
  if (y >= 60 && y <= 99) return 2500 + y - 543; // 2-digit BE e.g. 68 -> 2568 -> 2025
  if (y < 60) return 2000 + y;
  return y;
}

export function parseThaiExcelDate(val: unknown): Date | null {
  if (!val) return null;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const ceYear = convertToCEYear(val.getUTCFullYear());
    return new Date(Date.UTC(ceYear, val.getUTCMonth(), val.getUTCDate()));
  }

  const s = String(val).trim();
  if (!s) return null;

  // Match "30 / กค / 68" or "09 / 09 / 68" or "27 /01/69"
  const parts = s.split(/[\/\-\s]+/).filter(Boolean);
  if (parts.length >= 3) {
    const day = parseInt(parts[0], 10);
    const rawMonth = parts[1];
    const rawYear = parseInt(parts[2], 10);
    const month =
      THAI_MONTH_MAP[rawMonth] ?? parseInt(rawMonth, 10);

    if (!Number.isNaN(day) && !Number.isNaN(month) && !Number.isNaN(rawYear)) {
      const ceYear = convertToCEYear(rawYear);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return new Date(Date.UTC(ceYear, month - 1, day));
      }
    }
  }

  const fallback = new Date(s);
  if (!Number.isNaN(fallback.getTime())) {
    const ceYear = convertToCEYear(fallback.getUTCFullYear());
    return new Date(Date.UTC(ceYear, fallback.getUTCMonth(), fallback.getUTCDate()));
  }

  return null;
}

function getCellTextAndLink(cell: ExcelJS.Cell): { text: string; link: string | null } {
  const val = cell.value;
  if (val === null || val === undefined) return { text: "", link: null };

  if (typeof val === "object" && "hyperlink" in val) {
    const hl = val as ExcelJS.CellHyperlinkValue;
    return {
      text: String(hl.text ?? "").trim(),
      link: hl.hyperlink ? String(hl.hyperlink).trim() : null,
    };
  }

  if (typeof val === "object" && "richText" in val) {
    const rt = val as ExcelJS.CellRichTextValue;
    return {
      text: rt.richText.map((r) => r.text).join("").trim(),
      link: null,
    };
  }

  if (val instanceof Date) {
    return { text: val.toISOString(), link: null };
  }

  if (typeof val === "object" && "result" in val) {
    const fv = val as ExcelJS.CellFormulaValue;
    return { text: String(fv.result ?? "").trim(), link: null };
  }

  return { text: String(val).trim(), link: null };
}

function parseQuantity(raw: string): { quantity?: number; unit: string; quantityText?: string } {
  const s = raw.trim();
  if (!s) return { unit: "ตร.ม." };

  const numMatch = s.match(/([\d,]+(?:\.\d+)?)/);
  const num = numMatch ? parseFloat(numMatch[1].replace(/,/g, "")) : undefined;
  let unit = "ตร.ม.";
  if (s.includes("แผ่น")) unit = "แผ่น";
  else if (s.includes("เมตร") && !s.includes("ตร")) unit = "เมตร";
  else if (s.includes("ชุด")) unit = "ชุด";

  return {
    quantity: num && !Number.isNaN(num) ? num : undefined,
    unit,
    quantityText: s,
  };
}

function parsePrice(raw: string): { specPrice?: number; specPriceText?: string } {
  const s = raw.trim();
  if (!s) return {};
  const numMatch = s.match(/([\d,]+(?:\.\d+)?)/);
  const num = numMatch ? parseFloat(numMatch[1].replace(/,/g, "")) : undefined;
  return {
    specPrice: num && !Number.isNaN(num) ? num : undefined,
    specPriceText: s,
  };
}

function detectApplication(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("ฝ้า") || lower.includes("ceiling")) return "ฝ้าเพดาน (Ceiling)";
  if (lower.includes("ราวกันตก") || lower.includes("railing")) return "ราวกันตก (Railing)";
  if (lower.includes("หน้ากาก") || lower.includes("facade")) return "หน้ากากอาคาร (Facade)";
  if (lower.includes("catwalk") || lower.includes("gangway") || lower.includes("walk way")) return "Catwalk / Gangway";
  if (lower.includes("ผนังบันได")) return "ผนังบันได";
  if (lower.includes("กันนก")) return "กันนก";
  if (lower.includes("ระเบียง")) return "ระเบียง";
  if (lower.includes("ป้าย")) return "งานป้าย";
  return undefined;
}

function detectMaterialFinish(text: string): string | undefined {
  const tags: string[] = [];
  if (/อลู|al\b/i.test(text)) tags.push("อลูมิเนียม");
  if (/กัลวาไน/.test(text)) tags.push("ชุบกัลวาไนซ์");
  if (/เหล็กดำ|เหล็ก/.test(text)) tags.push("เหล็ก");
  if (/อบสีฝุ่นสีขาว|อบสีขาว|สีขาว/.test(text)) tags.push("อบสีฝุ่นสีขาว");
  else if (/อบสีฝุ่นสีเทา|อบสีีเทา|อบสีเทา/.test(text)) tags.push("อบสีฝุ่นสีเทา");
  else if (/อบสีดำ|สีดำ/.test(text)) tags.push("อบสีฝุ่นสีดำ");
  else if (/อบเคลือบสี|อบสี/.test(text)) tags.push("อบเคลือบสี");
  return tags.length > 0 ? tags.join(" / ") : undefined;
}

function detectThickness(text: string): string | undefined {
  const m = text.match(/หนา\s*([\d.]+)\s*มม\.?|(\d+\.\d+)\s*มม\.?|-(\d+\.\d+)\s*เหล็ก/i);
  if (m) {
    const val = m[1] || m[2] || m[3];
    if (val) return `${val} มม.`;
  }
  return undefined;
}

function parseSpecItemsFromCell(
  modelRaw: string,
  qtyRaw: string,
  priceRaw: string
): ParsedSpecItem[] {
  const cleaned = modelRaw.trim();
  const qtyParsed = parseQuantity(qtyRaw);
  const priceParsed = parsePrice(priceRaw);

  if (!cleaned) return [];

  // Check if multiline bullet list of models (like Row 25, 26)
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.replace(/^['"\-\u2022\s]+/, "").trim())
    .filter(Boolean);

  const modelLines = lines.filter((l) =>
    /(xs|fm|g-\d|ลวดตาข่าย)/i.test(l)
  );
  const sharedFinish = detectMaterialFinish(cleaned);

  if (modelLines.length > 1) {
    // Deduplicate identical model lines
    const uniqueLines = Array.from(new Set(modelLines));
    return uniqueLines.map((line, idx) => ({
      modelName: line,
      application: detectApplication(line),
      materialFinish: detectMaterialFinish(line) || sharedFinish,
      thickness: detectThickness(line),
      quantity: idx === 0 ? qtyParsed.quantity : undefined,
      unit: qtyParsed.unit,
      quantityText: idx === 0 ? qtyParsed.quantityText : undefined,
      specPrice: idx === 0 ? priceParsed.specPrice : undefined,
      specPriceText: idx === 0 ? priceParsed.specPriceText : undefined,
    }));
  }

  return [
    {
      modelName: cleaned,
      application: detectApplication(cleaned),
      materialFinish: detectMaterialFinish(cleaned),
      thickness: detectThickness(cleaned),
      quantity: qtyParsed.quantity,
      unit: qtyParsed.unit,
      quantityText: qtyParsed.quantityText,
      specPrice: priceParsed.specPrice,
      specPriceText: priceParsed.specPriceText,
    },
  ];
}

function parseProjectNameBlob(rawName: string): {
  cleanName: string;
  description?: string;
  ownerName?: string;
  siteLocation?: string;
  competitors?: string;
  contractorInquiry?: string;
  installYear?: string;
  extractedQty?: { quantity: number; unit: string; quantityText: string };
  extractedModels?: ParsedSpecItem[];
  extractedSpecifier?: string;
  extractedArchitect?: string;
} {
  const normalized = rawName.replace(/\r\n/g, "\n").trim();
  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);

  let cleanName = lines[0] || normalized;
  let ownerName: string | undefined;
  let siteLocation: string | undefined;
  let competitors: string | undefined;
  let contractorInquiry: string | undefined;
  let installYear: string | undefined;
  let extractedQty: { quantity: number; unit: string; quantityText: string } | undefined;
  let extractedModels: ParsedSpecItem[] | undefined;
  let extractedSpecifier: string | undefined;
  let extractedArchitect: string | undefined;
  let description: string | undefined;

  // Detect install year e.g. "ติดตั้ง ปี 2569" or "ติดตั้งปี 2569"
  const yearMatch = normalized.match(/ติดตั้ง\s*ปี\s*(25\d{2})/);
  if (yearMatch) installYear = yearMatch[1];

  // Detect area in project title e.g. "พท. 2000 ตรม." or "8000 ตรม." or "จำนวน 157 ตร.ม."
  const areaMatch = normalized.match(/(?:พท\.?|จำนวน)?\s*([\d,]+)\s*ตร\.?ม\.?/);
  if (areaMatch) {
    const q = parseFloat(areaMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(q)) {
      extractedQty = { quantity: q, unit: "ตร.ม.", quantityText: `${areaMatch[1]} ตร.ม.` };
    }
  }

  // Extract OWNER
  const ownerMatch = normalized.match(/OWNER\s*[-:]\s*(.+)/i);
  if (ownerMatch) ownerName = ownerMatch[1].trim();

  // Extract SITE LOCATION
  const siteMatch = normalized.match(/SITE LOCATION\s*[-:]\s*(.+)/i);
  if (siteMatch) siteLocation = siteMatch[1].trim();

  // Extract competitors block
  const compMatch = normalized.match(/ชื่อคู่เทียบ\s*([\s\S]*?)(?:แบบและราคากลาง|$)/);
  if (compMatch) {
    const compLines = compMatch[1]
      .split("\n")
      .map((l) => l.replace(/^\d+\.\s*/, "").trim())
      .filter(Boolean);
    if (compLines.length > 0) competitors = compLines.join(", ");
  }

  // Special case: long LINE message with "โครงการ ..." inside
  if (lines.length >= 2) {
    // Check for "โครงการ ..." inside lines
    const projLine = normalized.match(/โครงการ\s*([^\n]+)/);
    if (cleanName.startsWith("ขออนุญาต") && projLine) {
      cleanName = `โครงการ${projLine[1].trim()}`;
      description = normalized;
    } else if (cleanName.startsWith("สเปคงานของทีม") && lines[1]) {
      cleanName = lines[1];
      description = normalized;
      if (normalized.includes("SCG")) extractedSpecifier = "SCG";
      const archMatch = normalized.match(/ผอบ\.?\s*([^\n]+)/);
      if (archMatch) extractedArchitect = archMatch[1].trim();
    } else if (cleanName.startsWith("แชร์สเปคกลาง")) {
      cleanName = ownerName
        ? `${cleanName} (${ownerName})`
        : cleanName;
      description = normalized;
    } else if (lines[0].includes("EDL Showroom")) {
      cleanName = "EDL Showroom & Gallery";
      siteLocation = lines.slice(1).join(" ");
    } else if (lines.length === 2 && !ownerMatch && !siteMatch) {
      cleanName = lines.join(" ");
    } else if (lines.length > 2) {
      description = normalized;
    }
  }

  // Extract contractor details from LINE message (e.g. ห้างหุ้นส่วนจำกัด / บจก. + โทร)
  const contractorIdx = normalized.search(/ห้างหุ้นส่วนจำกัด|ฝากคุณนช/);
  if (contractorIdx !== -1) {
    contractorInquiry = normalized.slice(contractorIdx).trim();
  }

  // Extract specifier credit mention e.g. "เครดิตคนวางสเปค(น่าจะคุณวิ)"
  const creditMatch = normalized.match(/เครดิตคนวางสเปค[^(]*\((?:น่าจะ)?([^)]+)\)/);
  if (creditMatch) {
    extractedSpecifier = normalizePersonNames(creditMatch[1]);
  }

  // Extract inline model if none in column C (e.g. Row 20, 21)
  if (/(xs-?32|fm-\d+|g-\d+)/i.test(normalized)) {
    const m = normalized.match(/(xs-?\d+|fm-\d+|g-\d+s?)/i);
    if (m) {
      extractedModels = [
        {
          modelName: m[1].toUpperCase(),
          application: detectApplication(normalized),
          materialFinish: detectMaterialFinish(normalized),
          thickness: detectThickness(normalized),
          quantity: extractedQty?.quantity,
          unit: extractedQty?.unit || "ตร.ม.",
          quantityText: extractedQty?.quantityText,
        },
      ];
    }
  }

  return {
    cleanName: cleanName.replace(/\s+/g, " ").trim(),
    description,
    ownerName,
    siteLocation,
    competitors,
    contractorInquiry,
    installYear,
    extractedQty,
    extractedModels,
    extractedSpecifier,
    extractedArchitect,
  };
}

export async function parseProjectsFromExcelBuffer(
  buffer: ArrayBuffer | Buffer
): Promise<ParsedProjectRecord[]> {
  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];

  const records: ParsedProjectRecord[] = [];

  for (let r = 2; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const dateCell = row.getCell(1);
    const nameCell = getCellTextAndLink(row.getCell(2));
    const modelCell = getCellTextAndLink(row.getCell(3));
    const qtyCell = getCellTextAndLink(row.getCell(4));
    const specCell = getCellTextAndLink(row.getCell(5));
    const quoterCell = getCellTextAndLink(row.getCell(6));
    const archCell = getCellTextAndLink(row.getCell(7));
    const contractorCell = getCellTextAndLink(row.getCell(8));
    const priceCell = getCellTextAndLink(row.getCell(9));
    const detailCell = getCellTextAndLink(row.getCell(10));
    const extraStatusCell = getCellTextAndLink(row.getCell(11));

    const hasAnyContent = Boolean(
      dateCell.value ||
        nameCell.text ||
        modelCell.text ||
        qtyCell.text ||
        specCell.text ||
        quoterCell.text ||
        archCell.text ||
        contractorCell.text ||
        priceCell.text ||
        detailCell.text ||
        detailCell.link ||
        extraStatusCell.text
    );

    if (!hasAnyContent) continue;

    // Continuation row (no project name OR merged cell with same project name as previous row)
    const prev = records[records.length - 1];
    const isMergedNameCell =
      row.getCell(2).isMerged && row.getCell(2).master !== row.getCell(2);
    const parsedTempName = nameCell.text
      ? parseProjectNameBlob(nameCell.text).cleanName
      : "";
    const isSameAsPrevProject =
      Boolean(prev) &&
      (isMergedNameCell ||
        (parsedTempName !== "" && parsedTempName === prev.projectName));

    if (!nameCell.text || isSameAsPrevProject) {
      if (!prev) continue;

      if (modelCell.text) {
        const items = parseSpecItemsFromCell(
          modelCell.text,
          qtyCell.text,
          priceCell.text
        );
        for (const item of items) {
          const alreadyExists = prev.specItems.some(
            (s) => s.modelName === item.modelName
          );
          if (!alreadyExists) prev.specItems.push(item);
        }
      }

      if (
        detailCell.link &&
        (detailCell.link.includes("drive.google.com") ||
          detailCell.link.includes("docs.google.com"))
      ) {
        const dupLink = prev.attachments.some((a) => a.url === detailCell.link);
        if (!dupLink) {
          prev.attachments.push({
            kind: "DRIVE_LINK",
            title: detailCell.text || "เอกสารเพิ่มเติม",
            category: detailCell.link.includes("/folders/")
              ? "DRIVE_FOLDER"
              : "OTHER",
            url: detailCell.link,
          });
        }
      }
      continue;
    }

    const parsedBlob = parseProjectNameBlob(nameCell.text);

    // Date resolution
    let reportedDate = parseThaiExcelDate(dateCell.value);
    if (!reportedDate) {
      // Fall back to previous project's date or today
      reportedDate =
        records.length > 0
          ? new Date(records[records.length - 1].reportedDate)
          : new Date();
    }

    // Architect splitting (first line = company name, rest = contact/address)
    let architectCompany: string | undefined = parsedBlob.extractedArchitect;
    let architectContact: string | undefined;
    if (archCell.text) {
      const archLines = archCell.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      architectCompany = archLines[0];
      if (archLines.length > 1) {
        architectContact = archLines.slice(1).join("\n");
      }
    }

    // Spec items
    let specItems = parseSpecItemsFromCell(
      modelCell.text,
      qtyCell.text,
      priceCell.text
    );
    if (specItems.length === 0 && parsedBlob.extractedModels) {
      specItems = parsedBlob.extractedModels;
    } else if (specItems.length > 0 && parsedBlob.extractedQty) {
      if (!specItems[0].quantity) {
        specItems[0].quantity = parsedBlob.extractedQty.quantity;
        specItems[0].unit = parsedBlob.extractedQty.unit;
        specItems[0].quantityText = parsedBlob.extractedQty.quantityText;
      }
    }
    if (specItems.length === 0) {
      specItems = [
        {
          modelName: "รอระบุรุ่น",
          application: detectApplication(nameCell.text),
          unit: "ตร.ม.",
        },
      ];
    }

    // Status detection
    const statusSignal = `${detailCell.text} ${extraStatusCell.text}`.toLowerCase();
    let status = "SPEC_IN";
    if (
      statusSignal.includes("ได้ขาย") ||
      statusSignal.includes("ได้ขาาย") ||
      statusSignal.includes("success")
    ) {
      status = "WON";
    } else if (contractorCell.text) {
      status = "WON";
    } else if (quoterCell.text) {
      status = "QUOTING";
    }

    // Specifier names
    const rawSpec = specCell.text || parsedBlob.extractedSpecifier || "ไม่ระบุ";
    const specifierNames = normalizePersonNames(rawSpec) || "ไม่ระบุ";
    const quoterName = normalizePersonNames(quoterCell.text) || undefined;

    // Attachments (Google Drive links only; skip broken local http://dtuprice.jpg/ or relative "bank")
    const attachments: ParsedAttachment[] = [];
    if (
      detailCell.link &&
      (detailCell.link.includes("drive.google.com") ||
        detailCell.link.includes("docs.google.com"))
    ) {
      attachments.push({
        kind: "DRIVE_LINK",
        title: detailCell.text || "รายละเอียดโครงการ (Google Drive)",
        category: detailCell.link.includes("/folders/")
          ? "DRIVE_FOLDER"
          : "DRAWING",
        url: detailCell.link,
      });
    }

    // Notes
    const noteParts: string[] = [];
    if (detailCell.text && !["รายละเอียด", "รายละเอีียด", "ดูรายละเอียด", "รายละเอียด1", "รายละเอียด2"].includes(detailCell.text)) {
      noteParts.push(detailCell.text);
    }
    if (detailCell.link && !detailCell.link.includes("google.com")) {
      noteParts.push(`อ้างอิงไฟล์เดิมในเครื่อง: ${detailCell.link}`);
    }

    records.push({
      sourceRow: r,
      reportedDate,
      projectName: parsedBlob.cleanName,
      projectDescription: parsedBlob.description,
      ownerName: parsedBlob.ownerName,
      siteLocation: parsedBlob.siteLocation,
      installYear: parsedBlob.installYear,
      specifierNames,
      quoterName,
      architectCompany,
      architectContact,
      contractorInquiry: parsedBlob.contractorInquiry,
      contractorWon: contractorCell.text || undefined,
      competitors: parsedBlob.competitors,
      status,
      notes: noteParts.length > 0 ? noteParts.join(" | ") : undefined,
      specItems,
      attachments,
    });
  }

  return records;
}
