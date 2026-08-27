import jsPDF from 'jspdf';
import { CashAdvanceRequest } from '../types.ts';


export interface FullRequestDetails {
  request: CashAdvanceRequest & { userName?: string; userEmail?: string };
  approvals: Array<{
    id: string;
    bodUserId: string;
    bodName?: string;
    bodOrder?: number | null;
    decision: 'pending' | 'approved' | 'rejected';
    decidedAt: string | null;
  }>;
  financeActions: Array<{
    id: string;
    financeUserId: string;
    financeName?: string;
    status: 'proses' | 'ditolak' | 'pending';
    notes?: string | null;
    processedAt: string;
  }>;
}

export async function generateCashAdvancePdf(details: FullRequestDetails) {
  const { request, approvals, financeActions } = details;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - (margin * 2); // 182mm

  // -------------------------------------------------------------
  // 1. WATERMARK: "CONFIDENTIAL" in middle of page
  // -------------------------------------------------------------
  doc.setTextColor(230, 235, 242); // Light soft gray
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(54);
  
  // Center watermark rotated -30 degrees
  const watermarkX = pageWidth / 2;
  const watermarkY = pageHeight / 2;
  doc.text('RAHASIA', watermarkX, watermarkY, {
    align: 'center',
    angle: 35
  });

  // Reset text color for standard text
  doc.setTextColor(20, 20, 20);

  // -------------------------------------------------------------
  // 2. HEADER: Title in center & RED CONNECT Logo on Top Right
  // -------------------------------------------------------------
  // Top-Right Logo: RED CONNECT
  try {
    const logoRes = await fetch('/logo.jpeg');
    if (logoRes.ok) {
      const blob = await logoRes.blob();
      const reader = new FileReader();
      const base64data = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      doc.addImage(base64data, 'JPEG', 125, 5, 80, 50); // Adjusting size to be larger
    } else {
      console.warn("Could not fetch logo.jpeg, skipping PDF logo");
    }
  } catch (err) {
    console.error("Failed to render logo on PDF", err);
  }

  // Centered Title
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(13);
  doc.text('VOUCHER ADVANCE', 85, 18, { align: 'center' });
  doc.text('PROJECT', 85, 24, { align: 'center' });

  // -------------------------------------------------------------
  // 3. TOP METADATA FIELDS (Date, Job No, Project vs No, Name, Position)
  // -------------------------------------------------------------
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const formattedDate = new Date(request.createdAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Left Column Fields
  const leftX = 14;
  const leftValX = 35;
  const leftLineEnd = 78;

  // Date
  doc.text('Tanggal', leftX, 35);
  doc.text(`: ${formattedDate}`, leftValX, 35);
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.3);
  doc.line(leftValX + 2, 36, leftLineEnd, 36);

  // Job No.
  doc.text('No. Pekerjaan', leftX, 41);
  doc.text(`: ${request.requestCode || request.id.slice(0, 8)}`, leftValX, 41);
  doc.line(leftValX + 2, 42, leftLineEnd, 42);

  // Project
  doc.text('Proyek', leftX, 47);
  doc.text(`: ${request.client || request.title}`, leftValX, 47);
  doc.line(leftValX + 2, 48, leftLineEnd, 48);

  // Right Column Fields (under logo)
  const rightX = 132;
  const rightValX = 150;
  const rightLineEnd = 196;

  // No.
  doc.text('No.', rightX, 35);
  doc.text(`: ${request.requestCode || '-'}`, rightValX, 35);
  doc.line(rightValX + 2, 36, rightLineEnd, 36);

  // Name
  doc.text('Nama', rightX, 41);
  doc.text(`: ${request.userName || request.userId}`, rightValX, 41);
  doc.line(rightValX + 2, 42, rightLineEnd, 42);

  // Position
  doc.text('Posisi / Jabatan', rightX, 47);
  doc.text(`: Karyawan`, rightValX, 47);
  doc.line(rightValX + 2, 48, rightLineEnd, 48);


  // -------------------------------------------------------------
  // 4. MAIN TABLE (Voucher Advance Items Box)
  // -------------------------------------------------------------
  const tableTop = 52;
  const tableHeight = 115;
  const tableBottom = tableTop + tableHeight; // 167mm

  const col1W = 15;  // No
  const col2W = 115; // Descriptions
  const col3W = 52;  // Nominal

  const col1X = margin;
  const col2X = col1X + col1W;
  const col3X = col2X + col2W;
  const col3EndX = col3X + col3W; // 196mm

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.5);

  // Outer Box Border
  doc.rect(margin, tableTop, contentWidth, tableHeight);

  // Table Header Row Divider Line
  const headerRowH = 7;
  doc.line(margin, tableTop + headerRowH, margin + contentWidth, tableTop + headerRowH);

  // Vertical Column Dividers
  doc.line(col2X, tableTop, col2X, tableBottom);
  doc.line(col3X, tableTop, col3X, tableBottom);

  // Header Titles
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('No', col1X + (col1W / 2), tableTop + 5, { align: 'center' });
  doc.text('Deskripsi', col2X + (col2W / 2), tableTop + 5, { align: 'center' });
  doc.text('Nominal', col3X + (col3W / 2), tableTop + 5, { align: 'center' });

  // Body Content (Item 1 & details)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  let currentY = tableTop + headerRowH + 6;

  // Item 1: Title
  doc.text('1', col1X + (col1W / 2), currentY, { align: 'center' });
  doc.text(request.title, col2X + 4, currentY);
  
  const formattedNominalNum = Number(request.amount).toLocaleString('id-ID');
  doc.text('Rp', col3X + 4, currentY);
  doc.text(formattedNominalNum, col3EndX - 4, currentY, { align: 'right' });

  // Item 1 Sub-details (if description, category, or client exist)
  if (request.description) {
    currentY += 5;
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    // Split description lines if long
    const splitDesc = doc.splitTextToSize(request.description, col2W - 8);
    doc.text(splitDesc, col2X + 4, currentY);
    currentY += (splitDesc.length - 1) * 4;
  }

  if (request.category || request.client) {
    currentY += 5;
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`Kategori: ${request.category}${request.client ? ` | Client: ${request.client}` : ''}`, col2X + 4, currentY);
  }

  doc.setTextColor(20, 20, 20);

  // -------------------------------------------------------------
  // 5. SUBTOTAL / SETTLEMENT / TOTAL BOX (Bottom Right of Table)
  // -------------------------------------------------------------
  const subtotalBoxW = col3W + 28; // 80mm
  const subtotalBoxX = col3EndX - subtotalBoxW; // 116mm
  const subtotalBoxTop = tableBottom;
  const subtotalRowH = 6;
  const subtotalBoxH = subtotalRowH * 3; // 18mm

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.4);

  // Outer border for total box
  doc.rect(subtotalBoxX, subtotalBoxTop, subtotalBoxW, subtotalBoxH);

  // Internal horizontal dividers
  doc.line(subtotalBoxX, subtotalBoxTop + subtotalRowH, col3EndX, subtotalBoxTop + subtotalRowH);
  doc.line(subtotalBoxX, subtotalBoxTop + (subtotalRowH * 2), col3EndX, subtotalBoxTop + (subtotalRowH * 2));

  // Vertical divider between label and amount
  const totalNominalDividerX = col3X;
  doc.line(totalNominalDividerX, subtotalBoxTop, totalNominalDividerX, subtotalBoxTop + subtotalBoxH);

  // Labels & Values
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  // Row 1: Sub Total
  doc.text('Sub Total', totalNominalDividerX - 3, subtotalBoxTop + 4.5, { align: 'right' });
  doc.text('Rp', totalNominalDividerX + 3, subtotalBoxTop + 4.5);
  doc.text(formattedNominalNum, col3EndX - 3, subtotalBoxTop + 4.5, { align: 'right' });

  // Row 2: Penyelesaian (Settlement)
  doc.text('Penyelesaian (Settlement)', totalNominalDividerX - 3, subtotalBoxTop + subtotalRowH + 4.5, { align: 'right' });
  doc.text('Rp.', totalNominalDividerX + 3, subtotalBoxTop + subtotalRowH + 4.5);
  doc.text('-', col3EndX - 3, subtotalBoxTop + subtotalRowH + 4.5, { align: 'right' });

  // Row 3: Total
  doc.setFont('helvetica', 'bold');
  doc.text('Total', totalNominalDividerX - 3, subtotalBoxTop + (subtotalRowH * 2) + 4.5, { align: 'right' });
  doc.text('Rp', totalNominalDividerX + 3, subtotalBoxTop + (subtotalRowH * 2) + 4.5);
  doc.text(formattedNominalNum, col3EndX - 3, subtotalBoxTop + (subtotalRowH * 2) + 4.5, { align: 'right' });


  // -------------------------------------------------------------
  // 6. SIGNATURES BLOCK (Ordered By, Disetujui By, Disetujui By, Received By)
  // -------------------------------------------------------------
  const sigTop = 202;
  const numSigCols = 4;
  const sigColW = contentWidth / numSigCols; // ~45.5mm

  const bodPersetujuan = approvals.find(a => a.decision === 'approved');
  const financePersetujuan = financeActions.find(f => f.status === 'proses');

  const sigData = [
    {
      title: 'Ordered By',
      name: request.userName || request.userId,
      signed: true,
      roleText: 'Pemohon'
    },
    {
      title: 'Disetujui by',
      name: bodPersetujuan?.bodName || (request.status === 'lolos_finance' || request.status === 'diproses' || request.status === 'selesai' ? 'Disetujui BOD' : ''),
      signed: !!bodPersetujuan || ['lolos_finance', 'diproses', 'selesai'].includes(request.status),
      roleText: 'Board of Directors'
    },
    {
      title: 'Disetujui by',
      name: financePersetujuan?.financeName || (request.status === 'selesai' ? 'Disetujui Finance' : ''),
      signed: !!financePersetujuan || request.status === 'selesai',
      roleText: 'Finance Dept.'
    },
    {
      title: 'Received By',
      name: request.status === 'selesai' ? (request.userName || 'Penerima') : '',
      signed: request.status === 'selesai',
      roleText: 'Penerima Dana'
    }
  ];

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);

  sigData.forEach((sig, index) => {
    const startX = margin + (index * sigColW);
    const centerX = startX + (sigColW / 2);

    // Title e.g. "Ordered By" / "Disetujui by"
    doc.text(sig.title, centerX, sigTop, { align: 'center' });

    // Custom Bracket Box `[   ...   ]`
    const bracketY = sigTop + 4;
    const bracketW = sigColW - 6;
    const bracketX = startX + 3;
    const bracketH = 14;

    doc.setDrawColor(59, 130, 246); // Blue soft bracket color (#3B82F6)
    doc.setLineWidth(0.4);

    // Left Bracket `[`
    doc.line(bracketX, bracketY, bracketX - 2, bracketY);
    doc.line(bracketX - 2, bracketY, bracketX - 2, bracketY + bracketH);
    doc.line(bracketX - 2, bracketY + bracketH, bracketX, bracketY + bracketH);

    // Right Bracket `]`
    const rightBracketX = bracketX + bracketW;
    doc.line(rightBracketX, bracketY, rightBracketX + 2, bracketY);
    doc.line(rightBracketX + 2, bracketY, rightBracketX + 2, bracketY + bracketH);
    doc.line(rightBracketX + 2, bracketY + bracketH, rightBracketX, bracketY + bracketH);

    // Name or signature mark inside bracket
    if (sig.signed && sig.name) {
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(8);
      doc.setTextColor(30, 64, 175);
      doc.text(sig.name, centerX, bracketY + (bracketH / 2) + 1.5, { align: 'center' });
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(20, 20, 20);
    }
  });


  // -------------------------------------------------------------
  // 7. PAYMENT DATE (Bottom Left)
  // -------------------------------------------------------------
  const paymentDateY = 230;
  let paymentDateStr = '-';
  if (request.status === 'selesai') {
    const finishedAction = financeActions.find(f => f.status === 'proses');
    if (finishedAction?.processedAt) {
      paymentDateStr = new Date(finishedAction.processedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } else {
      paymentDateStr = formattedDate;
    }
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text(`Payment Date :  ${paymentDateStr}`, margin, paymentDateY);

  // Save document
  const fileName = `Voucher_Advance_${request.requestCode || request.id.slice(0, 8)}.pdf`;
  doc.save(fileName);
}
