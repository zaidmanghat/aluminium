import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { amountToWordsPKR, formatDate, formatPKR } from './formatters';

export const exportToExcel = ({ filename = 'report.xlsx', sheetName = 'Sheet1', columns = [], rows = [] }) => {
  const data = rows.map((row) => {
    const obj = {};
    columns.forEach((col) => {
      obj[col.header] = typeof col.accessor === 'function' ? col.accessor(row) : row[col.accessor];
    });
    return obj;
  });
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
};

export const generateTablePDF = ({
  title,
  subtitle = '',
  company = {},
  columns = [],
  rows = [],
  summaryRows = [],
  filename = 'report.pdf',
  orientation = 'portrait',
}) => {
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Branded Navy Header Band
  doc.setFillColor(19, 49, 92); // Oxford Navy #13315C
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(company.company_name || 'AluWorks Aluminium & Glass Works', 14, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  const infoLine = [company.address, company.phone, company.ntn ? `NTN: ${company.ntn}` : '']
    .filter(Boolean)
    .join('  |  ');
  doc.text(infoLine || 'Industrial Area, Lahore, Pakistan', 14, 17);
  doc.text(`Generated: ${formatDate(new Date(), 'DD MMM YYYY HH:mm')}`, pageWidth - 14, 11, { align: 'right' });

  // Title
  doc.setTextColor(23, 43, 69);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 35);
  if (subtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, 41);
  }

  autoTable(doc, {
    startY: subtitle ? 46 : 40,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) =>
      columns.map((c) => {
        const v = typeof c.accessor === 'function' ? c.accessor(row) : row[c.accessor];
        return v === null || v === undefined ? '' : String(v);
      })
    ),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [23, 43, 69] },
    headStyles: { fillColor: [19, 64, 116], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  if (summaryRows.length > 0) {
    const finalY = (doc.lastAutoTable?.finalY || 60) + 6;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(19, 64, 116);
    summaryRows.forEach((s, idx) => {
      doc.text(`${s.label}: ${s.value}`, pageWidth - 14, finalY + idx * 6, { align: 'right' });
    });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
};

export const generateBusinessDocumentPDF = ({
  docTitle,
  docNumber,
  docDate,
  dueDate,
  company = {},
  party = {},
  metaLines = [],
  columns = [],
  items = [],
  totals = [],
  grandTotal = null,
  terms = '',
  showSignatures = true,
  filename = 'document.pdf',
}) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(19, 49, 92);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.company_name || 'AluWorks Aluminium & Glass Works', 14, 12);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(company.address || '', 14, 18);
  doc.text([company.phone, company.email, company.ntn ? `NTN: ${company.ntn}` : ''].filter(Boolean).join('  |  '), 14, 24);

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(docTitle.toUpperCase(), pageWidth - 14, 13, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`# ${docNumber}`, pageWidth - 14, 20, { align: 'right' });
  doc.setFontSize(8.5);
  doc.text(`Date: ${formatDate(docDate)}${dueDate ? `  |  Due: ${formatDate(dueDate)}` : ''}`, pageWidth - 14, 26, { align: 'right' });

  // Party & Meta box
  doc.setTextColor(23, 43, 69);
  doc.setFillColor(238, 244, 237); // Mint Cream
  doc.roundedRect(14, 36, pageWidth - 28, 24, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('BILL / DELIVER TO:', 18, 42);
  doc.setFontSize(10);
  doc.text(party.name || '—', 18, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text([party.company_name, party.phone].filter(Boolean).join(' • '), 18, 53);
  doc.text(party.address || '', 18, 58);

  if (metaLines.length > 0) {
    metaLines.forEach((line, idx) => {
      doc.text(line, pageWidth - 18, 42 + idx * 5, { align: 'right' });
    });
  }

  autoTable(doc, {
    startY: 65,
    head: [columns.map((c) => c.header)],
    body: items.map((row, idx) =>
      columns.map((c) => {
        const v = typeof c.accessor === 'function' ? c.accessor(row, idx) : row[c.accessor];
        return v === null || v === undefined ? '' : String(v);
      })
    ),
    styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [23, 43, 69] },
    headStyles: { fillColor: [19, 64, 116], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  let y = (doc.lastAutoTable?.finalY || 120) + 8;

  if (totals.length > 0) {
    totals.forEach((t) => {
      doc.setFont('helvetica', t.bold ? 'bold' : 'normal');
      doc.setFontSize(t.bold ? 10 : 9);
      doc.setTextColor(t.bold ? 19 : 23, t.bold ? 64 : 43, t.bold ? 116 : 69);
      doc.text(t.label, pageWidth - 65, y);
      doc.text(t.value, pageWidth - 14, y, { align: 'right' });
      y += 6;
    });
  }

  if (grandTotal !== null && grandTotal !== undefined) {
    y += 2;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Amount in Words: ${amountToWordsPKR(grandTotal)}`, 14, y);
    y += 7;
  }

  if (company.bank_details) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 43, 69);
    doc.text('Bank Details:', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(company.bank_details).split('\n'), 14, y + 4.5);
    y += 14;
  }

  if (terms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 43, 69);
    doc.text('Terms & Conditions:', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(doc.splitTextToSize(terms, pageWidth - 28), 14, y + 4.5);
    y += 16;
  }

  if (showSignatures) {
    const sigY = Math.max(y + 12, 258);
    doc.setDrawColor(141, 169, 196);
    doc.line(14, sigY, 72, sigY);
    doc.line(pageWidth - 72, sigY, pageWidth - 14, sigY);
    doc.setFontSize(8.5);
    doc.setTextColor(23, 43, 69);
    doc.text('Prepared / Authorized Signature', 14, sigY + 5);
    doc.text('Receiver / Customer Signature & Stamp', pageWidth - 14, sigY + 5, { align: 'right' });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
};
