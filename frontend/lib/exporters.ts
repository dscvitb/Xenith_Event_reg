// lib/exporters.ts
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// --- Theme Colors ---
const COLORS = {
  night: "0f0a12",
  booth: "170f1c",
  fog: "211729",
  neon: "ff3e9a",
  mint: "63f2c4",
  amber: "ffc46b",
  coral: "ff6b5a",
  ink: "f7efe4",
  muted: "a796ab",
};

// Simple CSV parser (handles quotes)
function parseCSV(csv: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (char === '"') {
      if (inQuotes && csv[i + 1] === '"') {
        currentCell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      currentRow.push(currentCell);
      currentCell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && csv[i + 1] === "\n") i++;
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += char;
    }
  }
  if (currentCell !== "" || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }
  return rows;
}

// Helper to get status color
function statusColor(status: string) {
  if (status === "APPROVED") return COLORS.mint;
  if (status === "PENDING") return COLORS.amber;
  if (status === "REJECTED") return COLORS.coral;
  return COLORS.ink;
}

// --- EXCEL EXPORT ---
export async function exportToExcel(csvData: string, filename: string) {
  const rows = parseCSV(csvData);
  if (rows.length < 2) return;

  const headers = rows[0];
  const data = rows.slice(1);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Registrations");

  // Configure columns
  sheet.columns = headers.map((h) => ({
    header: h.replace(/_/g, " ").toUpperCase(),
    key: h,
    width: h === "id" || h === "payment_s3_key" ? 15 : h === "email" || h === "transaction_id" ? 30 : 20,
  }));

  // Style the header row
  const headerRow = sheet.getRow(1);
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF" + COLORS.neon },
    };
    cell.font = {
      color: { argb: "FF" + COLORS.night },
      bold: true,
      size: 11,
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  // Add data and style rows
  data.forEach((row, rowIndex) => {
    const excelRow = sheet.addRow(row);
    excelRow.height = 24;

    excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const header = headers[colNumber - 1];
      const value = String(cell.value || "");

      // Base styling
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF" + (rowIndex % 2 === 0 ? COLORS.night : COLORS.booth) },
      };
      cell.font = {
        color: { argb: "FF" + COLORS.ink },
        size: 10,
        name: "Calibri",
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };

      // Specific column styling
      if (header === "status") {
        cell.font.color = { argb: "FF" + statusColor(value) };
        cell.font.bold = true;
      } else if (header === "name" || header === "reg_number") {
        cell.font.bold = true;
      } else if (header === "stay_type") {
        cell.value = value === "HOSTELLER" ? "Hosteller" : value === "DAY_SCHOLAR" ? "Day scholar" : value;
      } else if (header === "checked_in") {
        cell.font.color = { argb: "FF" + (value === "true" ? COLORS.mint : COLORS.muted) };
      } else if (header === "transaction_id") {
        cell.font.name = "Courier New"; // Monospace for UPI
      }
    });
  });

  // Freeze the header row and add autofilter
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: "A1", to: { row: 1, column: headers.length } };

  // Generate and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  saveAs(blob, filename);
}

// --- PDF EXPORT ---
export function exportToPdf(csvData: string, filename: string) {
  const rows = parseCSV(csvData);
  if (rows.length < 2) return;

  // Drop columns we don't need in the PDF to fit on an A4 page
  const rawHeaders = rows[0];
  const keepIndices = rawHeaders.map((h, i) => {
    if (["id", "payment_s3_key", "checked_in_at"].includes(h)) return -1;
    return i;
  }).filter(i => i !== -1);

  const headers = keepIndices.map(i => rawHeaders[i].replace(/_/g, " ").toUpperCase());
  const data = rows.slice(1).map(row => keepIndices.map(i => {
    let val = row[i];
    if (rawHeaders[i] === "stay_type") return val === "HOSTELLER" ? "Hosteller" : val === "DAY_SCHOLAR" ? "Day scholar" : val;
    if (rawHeaders[i] === "checked_in") return val === "true" ? "Yes" : "No";
    return val;
  }));

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Paint the whole page with the Night color
  doc.setFillColor("#" + COLORS.night);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Title block
  doc.setTextColor("#" + COLORS.neon);
  doc.setFontSize(24);
  doc.setFont("helvetica", "bold");
  doc.text("XENITH 2.0", 40, 50);

  doc.setTextColor("#" + COLORS.ink);
  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text("Registration Export", 40, 70);

  doc.setTextColor("#" + COLORS.muted);
  doc.setFontSize(9);
  doc.text(`Generated on ${new Date().toLocaleString()}`, 40, 85);

  // Table
  autoTable(doc, {
    startY: 100,
    head: [headers],
    body: data,
    theme: "plain",
    styles: {
      fillColor: [23, 15, 28], // Booth
      textColor: [247, 239, 228], // Ink
      fontSize: 9,
      cellPadding: 6,
    },
    headStyles: {
      fillColor: [255, 62, 154], // Neon
      textColor: [15, 10, 18], // Night
      fontStyle: "bold",
      halign: "center",
    },
    alternateRowStyles: {
      fillColor: [15, 10, 18], // Night
    },
    didParseCell: (data) => {
      if (data.section === "body") {
        const colName = headers[data.column.index];
        if (colName === "STATUS") {
          const status = data.cell.raw as string;
          if (status === "APPROVED") data.cell.styles.textColor = [99, 242, 196];
          if (status === "PENDING") data.cell.styles.textColor = [255, 196, 107];
          if (status === "REJECTED") data.cell.styles.textColor = [255, 107, 90];
          data.cell.styles.fontStyle = "bold";
        }
        if (colName === "TRANSACTION ID") {
          data.cell.styles.font = "courier";
        }
      }
    },
    margin: { top: 100, left: 40, right: 40, bottom: 40 },
    didDrawPage: (data) => {
      // Footer page numbers
      doc.setTextColor("#" + COLORS.muted);
      doc.setFontSize(8);
      const str = "Page " + doc.getNumberOfPages();
      doc.text(str, pageWidth - 40, pageHeight - 20, { align: "right" });
    },
  });

  doc.save(filename);
}