import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface TransportRow {
  sn: number;
  loadingDate: string;
  truck: string;
  trailer: string;
  driverName: string;
  product: string;
  volObs: number;
  vol20c: number;
  offloadingDate: string | null;
  depot: string;
  aaNumber: string;
  offloadingQty: number;
  transportRate: number;
  amount: number;
  totalLoss: number;
  allowableLoss: number;
  debitLoss: number;
  productRate: number;
  debitAmount: number;
  amountToPay: number;
}

interface TransportSnapshot {
  type: 'TRANSPORT';
  scope: 'MONTHLY' | 'SINGLE_TRIP';
  rows: TransportRow[];
  totals: Record<string, number>;
  exchangeRate: number;
  totalAmountRWF: number;
}

interface ReportMeta {
  partnerName: string;
  periodMonth: number;
  periodYear: number;
  status: string;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  notes?: string | null;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function fmtNum(n: number, d = 2): string {
  if (!n || n === 0) return '-';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function fmtInt(n: number): string {
  if (!n || n === 0) return '-';
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function downloadTransportPdf(snapshot: TransportSnapshot, meta: ReportMeta): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('TRANSPORT REPORT', 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const periodLabel = `${MONTHS[meta.periodMonth - 1]} ${meta.periodYear}`;
  const scopeLabel = snapshot.scope === 'MONTHLY' ? 'Monthly' : 'Single Trip';
  doc.text(`${scopeLabel}  ·  ${periodLabel}`, 14, 18);

  // Status pill
  const statusX = pageWidth - 14;
  doc.setFillColor(255, 255, 255);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  const statusW = doc.getTextWidth(meta.status) + 8;
  doc.roundedRect(statusX - statusW, 8, statusW, 7, 1.5, 1.5, 'F');
  doc.text(meta.status, statusX - statusW / 2, 13, { align: 'center' });

  // Meta line
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  let metaY = 28;
  doc.text(`Partner: ${meta.partnerName}`, 14, metaY);
  if (meta.submittedAt) doc.text(`Submitted: ${fmtDate(meta.submittedAt)}`, 80, metaY);
  if (meta.reviewedAt) doc.text(`Reviewed: ${fmtDate(meta.reviewedAt)}`, 140, metaY);
  doc.text(`Generated: ${fmtDate(new Date().toISOString())}`, 200, metaY);

  // Notes (if any, compact)
  if (meta.notes && meta.notes.trim()) {
    metaY += 5;
    doc.setFont('helvetica', 'italic');
    doc.text(`Notes: ${meta.notes.slice(0, 200)}`, 14, metaY);
    doc.setFont('helvetica', 'normal');
  }

  // Build table data
  const head = [[
    'S/N', 'Loading', 'Truck', 'Trailer', 'Driver', 'Prod',
    'Vol Obs', 'Vol 20°C', 'Offload', 'Depot', 'AA Number',
    'Offload Qty', 'Trans Rate', 'Amount',
    'Total Loss', 'Allow Loss', 'Debit Loss',
    'Prod Rate', 'Debit Amt', 'Amount to Pay',
  ]];

  const body = snapshot.rows.map((r) => [
    r.sn,
    fmtDate(r.loadingDate),
    r.truck,
    r.trailer,
    r.driverName,
    r.product,
    fmtInt(r.volObs),
    fmtNum(r.vol20c),
    fmtDate(r.offloadingDate),
    r.depot,
    r.aaNumber,
    fmtNum(r.offloadingQty),
    fmtNum(r.transportRate, 3),
    fmtNum(r.amount),
    fmtInt(r.totalLoss),
    fmtNum(r.allowableLoss),
    fmtInt(r.debitLoss),
    fmtNum(r.productRate, 3),
    fmtInt(r.debitAmount),
    fmtNum(r.amountToPay),
  ]);

  const t = snapshot.totals;
  const totalsRow = [
    { content: 'TOTAL', colSpan: 6, styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
    fmtInt(t.volObs),
    fmtNum(t.vol20c),
    '', '', '',
    fmtNum(t.offloadingQty),
    '',
    fmtNum(t.amount),
    fmtInt(t.totalLoss),
    fmtNum(t.allowableLoss),
    fmtInt(t.debitLoss),
    '',
    fmtInt(t.debitAmount),
    fmtNum(t.amountToPay),
  ];

  autoTable(doc, {
    head,
    body: [...body, totalsRow],
    startY: meta.notes ? 38 : 33,
    styles: { fontSize: 7, cellPadding: 1.2, lineColor: [203, 213, 225], lineWidth: 0.1 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold', fontSize: 7, halign: 'center' },
    bodyStyles: { textColor: [15, 23, 42] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'center' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'center' },
      11: { halign: 'right' },
      12: { halign: 'right' },
      13: { halign: 'right', fontStyle: 'bold' },
      14: { halign: 'right' },
      15: { halign: 'right' },
      16: { halign: 'right' },
      17: { halign: 'right' },
      18: { halign: 'right' },
      19: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === body.length) {
        data.cell.styles.fillColor = [226, 232, 240];
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { left: 5, right: 5 },
  });

  // Summary box (bottom right)
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  const boxW = 90;
  const boxX = pageWidth - boxW - 14;

  // Header
  doc.setFillColor(187, 247, 208); // green-200
  doc.rect(boxX, finalY, boxW, 7, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('TRANSPORT SUMMARY', boxX + boxW / 2, finalY + 5, { align: 'center' });

  // Total Amount row
  let rowY = finalY + 7;
  doc.setFillColor(255, 255, 255);
  doc.rect(boxX, rowY, boxW, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(boxX, rowY, boxW, 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('TOTAL AMOUNT', boxX + 3, rowY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(fmtNum(t.amountToPay), boxX + boxW - 3, rowY + 5, { align: 'right' });

  // Exchange Rate row
  rowY += 7;
  doc.rect(boxX, rowY, boxW, 7);
  doc.setFont('helvetica', 'normal');
  doc.text('Exchange Rate', boxX + 3, rowY + 5);
  doc.text(fmtNum(snapshot.exchangeRate), boxX + boxW - 3, rowY + 5, { align: 'right' });

  // Total Frw row (highlighted yellow)
  rowY += 7;
  doc.setFillColor(254, 240, 138); // yellow-200
  doc.rect(boxX, rowY, boxW, 8, 'F');
  doc.rect(boxX, rowY, boxW, 8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOTAL AMOUNT Frw', boxX + 3, rowY + 5.5);
  doc.text(fmtNum(snapshot.totalAmountRWF), boxX + boxW - 3, rowY + 5.5, { align: 'right' });

  // Footer (page number)
  const pageCount = doc.getNumberOfPages();
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.text(
      `Page ${i} of ${pageCount}  ·  RICMAC Transport Report  ·  ${meta.partnerName}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 5,
      { align: 'center' },
    );
  }

  const filename = `transport-report-${meta.partnerName.replace(/\s+/g, '_')}-${periodLabel.replace(' ', '_')}.pdf`;
  doc.save(filename);
}
