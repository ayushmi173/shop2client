import { existsSync } from 'fs';
import * as path from 'path';
import sharp from 'sharp';

/**
 * Pure TypeScript PDF 1.4 generator for MistriPe Letterhead Quotations & Invoices.
 * Uses standard Type1 Helvetica / Helvetica-Bold fonts and embeds the official
 * Bitovate Developers stamp and Founder & CEO Ayush Mishra signature.
 */

interface EmbeddedPdfImage {
  width: number;
  height: number;
  jpegBytes: Buffer;
}

let cachedAssetsPromise: Promise<{
  logo: EmbeddedPdfImage | null;
  stamp: EmbeddedPdfImage | null;
  signature: EmbeddedPdfImage | null;
  verifiedBadge: EmbeddedPdfImage | null;
}> | null = null;

function resolveAssetPath(filename: string): string | null {
  const candidates = [
    path.join(__dirname, 'assets', filename),
    path.resolve(__dirname, '../../../src/service-requests/assets', filename),
    path.resolve(process.cwd(), 'src/service-requests/assets', filename),
    path.resolve(
      process.cwd(),
      'packages/backend/src/service-requests/assets',
      filename,
    ),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

async function loadPdfImage(
  filename: string,
  maxWidth: number,
  bg: { r: number; g: number; b: number } = { r: 255, g: 255, b: 255 },
): Promise<EmbeddedPdfImage | null> {
  const filePath = resolveAssetPath(filename);
  if (!filePath) return null;
  const { data, info } = await sharp(
    filePath,
    filename.endsWith('.svg') ? { density: 240 } : undefined,
  )
    .resize({ width: maxWidth, withoutEnlargement: false })
    .flatten({ background: bg })
    .toColorspace('srgb')
    .jpeg({ quality: 94 })
    .toBuffer({ resolveWithObject: true });

  return {
    width: info.width,
    height: info.height,
    jpegBytes: data,
  };
}

function getSignatoryAssets() {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = Promise.all([
      loadPdfImage('logo.png', 420, { r: 250, g: 250, b: 255 }),
      loadPdfImage('stamp.png', 360),
      loadPdfImage('signature.png', 420),
      loadPdfImage('verified-badge.png', 64),
    ])
      .then(([logo, stamp, signature, verifiedBadge]) => ({
        logo,
        stamp,
        signature,
        verifiedBadge,
      }))
      .catch(() => ({
        logo: null,
        stamp: null,
        signature: null,
        verifiedBadge: null,
      }));
  }
  return cachedAssetsPromise;
}

export interface QuotationPdfInput {
  requestNumber: string;
  title: string;
  description?: string;
  professionName: string;
  status: string;
  createdAt: Date;
  completedAt?: Date | null;
  customerName: string;
  customerPhone?: string | null;
  serviceAddress?: string | null;
  workerName: string;
  workerPhone?: string | null;
  workerVerified?: boolean;
  labourCharges: number;
  materialCharges: number;
  visitingCharges: number;
  additionalCharges: number;
  totalAmount: number;
  warrantyMonths: number;
  estimateApprovedByWorker: boolean;
  estimateApprovedByCustomer: boolean;
  paymentStatus?: string;
  paymentMethod?: string | null;
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMoney(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Accurate-enough width in points for Helvetica / Helvetica-Bold at given font size. */
function approxTextWidth(str: string, fontSize: number, bold = false): number {
  const clean = sanitizePdfText(str);
  let units = 0;
  for (const ch of clean) {
    if (
      ch === ' ' ||
      ch === '.' ||
      ch === ',' ||
      ch === ':' ||
      ch === 'i' ||
      ch === 'l' ||
      ch === 'I' ||
      ch === '|'
    ) {
      units += 0.28;
    } else if (ch === 'm' || ch === 'w' || ch === 'M' || ch === 'W') {
      units += bold ? 0.82 : 0.78;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += bold ? 0.66 : 0.62;
    } else {
      units += bold ? 0.54 : 0.49;
    }
  }
  return units * fontSize;
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current ? `${current} ${word}` : word).length <= maxChars) {
      current = current ? `${current} ${word}` : word;
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function buildQuotationPdf(
  data: QuotationPdfInput,
): Promise<Buffer> {
  const { logo, stamp, signature, verifiedBadge } = await getSignatoryAssets();
  const W = 595.28;
  const H = 841.89;
  const M = 40;
  const CW = W - M * 2;
  const cmds: string[] = [];

  const text = (
    x: number,
    y: number,
    str: string,
    opts: {
      font?: 'F1' | 'F2';
      size?: number;
      color?: string;
      align?: 'left' | 'right' | 'center';
    } = {},
  ) => {
    const font = opts.font ?? 'F1';
    const size = opts.size ?? 10;
    const color = opts.color ?? '0.10 0.13 0.19';
    const clean = sanitizePdfText(str);
    let drawX = x;
    if (opts.align === 'right') {
      drawX = x - approxTextWidth(clean, size, font === 'F2');
    } else if (opts.align === 'center') {
      drawX = x - approxTextWidth(clean, size, font === 'F2') / 2;
    }
    cmds.push(
      `BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${drawX.toFixed(
        2,
      )} ${y.toFixed(2)} Tm (${clean}) Tj ET`,
    );
  };

  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: string,
    strokeRgb?: string,
    lineWidth = 0.75,
  ) => {
    if (strokeRgb) {
      cmds.push(
        `${fillRgb} rg ${strokeRgb} RG ${lineWidth} w ${x.toFixed(
          2,
        )} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`,
      );
    } else {
      cmds.push(
        `${fillRgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(
          2,
        )} ${h.toFixed(2)} re f`,
      );
    }
  };

  const circle = (cx: number, cy: number, r: number, fillRgb: string) => {
    const k = 0.5522847498 * r;
    cmds.push(
      `${fillRgb} rg ` +
        `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m ` +
        `${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(
          2,
        )} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c ` +
        `${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(
          2,
        )} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c ` +
        `${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(
          2,
        )} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c ` +
        `${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(
          2,
        )} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c f`,
    );
  };

  const line = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb = '0.86 0.89 0.94',
    width = 0.75,
  ) => {
    cmds.push(
      `${rgb} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(
        2,
      )} ${y2.toFixed(2)} l S`,
    );
  };

  const ring = (
    cx: number,
    cy: number,
    r: number,
    strokeRgb: string,
    lineWidth = 1.2,
  ) => {
    const k = 0.5522847498 * r;
    cmds.push(
      `${strokeRgb} RG ${lineWidth} w ` +
        `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m ` +
        `${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(
          2,
        )} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c ` +
        `${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(
          2,
        )} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c ` +
        `${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(
          2,
        )} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c ` +
        `${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(
          2,
        )} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c S`,
    );
  };

  const isCompleted = data.status === 'COMPLETED';
  const docLabel = isCompleted
    ? 'FINAL INVOICE & WARRANTY'
    : 'DIGITAL QUOTATION';

  // Subtle full-page outer frame
  rect(16, 16, W - 32, H - 32, '1 1 1', '0.88 0.90 0.95', 0.75);

  // 1. MistriPe Executive Letterhead Header (website Sparkles + MistriPe wordmark)
  rect(16, H - 24, W - 32, 8, '0.24 0.21 0.76');
  rect(16, H - 122, W - 32, 98, '0.98 0.98 1');
  line(16, H - 122, W - 16, H - 122, '0.24 0.21 0.76', 2);
  line(16, H - 125, W - 16, H - 125, '0.82 0.85 0.95', 0.75);

  // Vector Sparkles icon (matches website Header Logo)
  const spX = M;
  const spY = H - 72;
  const spS = 1.15;
  // Main 4-point sparkle centered at (spX + 12, spY + 12)
  const scx = spX + 12 * spS;
  const scy = spY + 12 * spS;
  cmds.push(
    `0.29 0.25 0.85 RG 1.8 w 1 J 1 j ` +
      `${scx.toFixed(2)} ${(scy + 11 * spS).toFixed(2)} m ` +
      `${(scx + 2.5 * spS).toFixed(2)} ${(scy + 2.5 * spS).toFixed(2)} ${(
        scx +
        2.5 * spS
      ).toFixed(2)} ${(scy + 2.5 * spS).toFixed(2)} ${(scx + 11 * spS).toFixed(
        2,
      )} ${scy.toFixed(2)} c ` +
      `${(scx + 2.5 * spS).toFixed(2)} ${(scy - 2.5 * spS).toFixed(2)} ${(
        scx +
        2.5 * spS
      ).toFixed(2)} ${(scy - 2.5 * spS).toFixed(2)} ${scx.toFixed(2)} ${(
        scy -
        11 * spS
      ).toFixed(2)} c ` +
      `${(scx - 2.5 * spS).toFixed(2)} ${(scy - 2.5 * spS).toFixed(2)} ${(
        scx -
        2.5 * spS
      ).toFixed(2)} ${(scy - 2.5 * spS).toFixed(2)} ${(scx - 11 * spS).toFixed(
        2,
      )} ${scy.toFixed(2)} c ` +
      `${(scx - 2.5 * spS).toFixed(2)} ${(scy + 2.5 * spS).toFixed(2)} ${(
        scx -
        2.5 * spS
      ).toFixed(2)} ${(scy + 2.5 * spS).toFixed(2)} ${scx.toFixed(2)} ${(
        scy +
        11 * spS
      ).toFixed(2)} c S`,
  );
  // Top-right mini sparkle (+ cross)
  const mx = spX + 23 * spS;
  const my = spY + 21 * spS;
  cmds.push(
    `0.29 0.25 0.85 RG 1.5 w 1 J ` +
      `${mx.toFixed(2)} ${(my - 3 * spS).toFixed(2)} m ${mx.toFixed(2)} ${(
        my +
        3 * spS
      ).toFixed(2)} l ` +
      `${(mx - 3 * spS).toFixed(2)} ${my.toFixed(2)} m ${(mx + 3 * spS).toFixed(
        2,
      )} ${my.toFixed(2)} l S`,
  );
  // Bottom-left mini dot
  circle(spX + 3.5 * spS, spY + 3.5 * spS, 1.5 * spS, '0.29 0.25 0.85');

  // MistriPe wordmark
  text(spX + 34, H - 64, 'MistriPe', {
    font: 'F2',
    size: 23,
    color: '0.06 0.09 0.16',
  });

  text(M, H - 88, 'Verified Local Services  |  Transparent Digital Pricing', {
    font: 'F2',
    size: 8.8,
    color: '0.32 0.36 0.45',
  });
  text(
    M,
    H - 102,
    'https://mistripe.com   |   support@mistripe.com   |   Pan-India Network',
    {
      font: 'F1',
      size: 8,
      color: '0.45 0.50 0.58',
    },
  );

  // Right-side Document Type Pill & Reference
  const badgeW = 176;
  const badgeX = W - M - badgeW;
  rect(badgeX, H - 70, badgeW, 24, '0.24 0.21 0.76');
  text(badgeX + badgeW / 2, H - 61.5, docLabel, {
    font: 'F2',
    size: 9,
    color: '1 1 1',
    align: 'center',
  });
  text(W - M, H - 88, `Document Ref: ${data.requestNumber}`, {
    font: 'F2',
    size: 8.5,
    color: '0.20 0.24 0.32',
    align: 'right',
  });
  text(
    W - M,
    H - 102,
    `Issued: ${data.createdAt.toLocaleDateString('en-IN')}`,
    {
      font: 'F1',
      size: 8,
      color: '0.45 0.50 0.58',
      align: 'right',
    },
  );

  // 2. Document Metadata Grid
  let y = H - 142;
  rect(M, y - 40, CW, 42, '0.97 0.98 0.99', '0.86 0.89 0.94');
  text(M + 14, y - 14, 'BOOKING NUMBER', {
    font: 'F2',
    size: 7.5,
    color: '0.45 0.50 0.58',
  });
  text(M + 14, y - 28, data.requestNumber, { font: 'F2', size: 10 });

  text(M + 158, y - 14, 'ISSUE DATE', {
    font: 'F2',
    size: 7.5,
    color: '0.45 0.50 0.58',
  });
  text(M + 158, y - 28, data.createdAt.toLocaleDateString('en-IN'), {
    font: 'F2',
    size: 10,
  });

  text(M + 275, y - 14, 'CATEGORY', {
    font: 'F2',
    size: 7.5,
    color: '0.45 0.50 0.58',
  });
  text(M + 275, y - 28, data.professionName, { font: 'F2', size: 10 });

  text(W - M - 14, y - 14, 'STATUS / PAYMENT', {
    font: 'F2',
    size: 7.5,
    color: '0.45 0.50 0.58',
    align: 'right',
  });
  text(
    W - M - 14,
    y - 28,
    `${data.status}${data.paymentStatus ? ` · ${data.paymentStatus}` : ''}`,
    { font: 'F2', size: 9.5, color: '0.24 0.21 0.76', align: 'right' },
  );

  // 3. Billed To & Service Professional Cards
  y -= 58;
  const colW = (CW - 14) / 2;
  rect(M, y - 86, colW, 86, '1 1 1', '0.86 0.89 0.94');
  rect(M, y - 22, colW, 22, '0.96 0.97 0.99', '0.86 0.89 0.94');
  text(M + 12, y - 14, 'CUSTOMER / BILLED TO', {
    font: 'F2',
    size: 8,
    color: '0.24 0.21 0.76',
  });
  text(M + 12, y - 38, data.customerName || 'Customer', {
    font: 'F2',
    size: 10.5,
  });
  if (data.customerPhone) {
    text(M + 12, y - 52, `Phone: ${data.customerPhone}`, {
      font: 'F1',
      size: 8.8,
      color: '0.35 0.40 0.48',
    });
  }
  const addrLines = wrapText(
    data.serviceAddress || 'Address provided in booking',
    38,
  ).slice(0, 2);
  addrLines.forEach((ln, idx) => {
    text(M + 12, y - 65 - idx * 11, ln, {
      font: 'F1',
      size: 8.5,
      color: '0.35 0.40 0.48',
    });
  });

  const rx = M + colW + 14;
  rect(rx, y - 86, colW, 86, '1 1 1', '0.86 0.89 0.94');
  rect(rx, y - 22, colW, 22, '0.96 0.97 0.99', '0.86 0.89 0.94');
  text(rx + 12, y - 14, 'SERVICE PROFESSIONAL', {
    font: 'F2',
    size: 8,
    color: '0.24 0.21 0.76',
  });
  const proDisplayName = data.workerName || 'Assigned Pro';
  text(rx + 12, y - 38, proDisplayName, { font: 'F2', size: 10.5 });
  if (data.workerVerified) {
    const nameWidth = approxTextWidth(proDisplayName + ' ', 10.5, true);
    const badgeSize = 12;
    const badgeX = Math.min(rx + 16 + nameWidth, rx + colW - 22);
    const badgeY = y - 40.5;
    if (verifiedBadge) {
      cmds.push(
        `q ${badgeSize.toFixed(2)} 0 0 ${badgeSize.toFixed(2)} ${badgeX.toFixed(
          2,
        )} ${badgeY.toFixed(2)} cm /ImVerified Do Q`,
      );
    } else {
      circle(badgeX + 6, badgeY + 6, 5.5, '0.11 0.61 0.94');
      cmds.push(
        `1 1 1 RG 1.2 w 1 J 1 j ${(badgeX + 3.2).toFixed(2)} ${(
          badgeY + 6
        ).toFixed(2)} m ${(badgeX + 5.2).toFixed(2)} ${(badgeY + 4).toFixed(
          2,
        )} l ${(badgeX + 8.8).toFixed(2)} ${(badgeY + 8.2).toFixed(2)} l S`,
      );
    }
  }
  if (data.workerPhone) {
    text(rx + 12, y - 52, `Phone: ${data.workerPhone}`, {
      font: 'F1',
      size: 8.8,
      color: '0.35 0.40 0.48',
    });
  }
  text(rx + 12, y - 65, `Trade: ${data.professionName}`, {
    font: 'F1',
    size: 8.5,
    color: '0.35 0.40 0.48',
  });

  // 4. Service Scope Box
  y -= 104;
  rect(M, y - 56, CW, 56, '0.99 0.99 1', '0.86 0.89 0.94');
  text(M + 12, y - 15, 'SERVICE SCOPE', {
    font: 'F2',
    size: 8,
    color: '0.24 0.21 0.76',
  });
  text(M + 12, y - 30, data.title, { font: 'F2', size: 11 });
  const descLines = wrapText(
    data.description || 'Standard service visit',
    92,
  ).slice(0, 2);
  descLines.forEach((ln, idx) => {
    text(M + 12, y - 43 - idx * 11, ln, {
      font: 'F1',
      size: 8.5,
      color: '0.38 0.43 0.50',
    });
  });

  // 5. Itemized Charges Table
  y -= 74;
  rect(M, y - 26, CW, 26, '0.24 0.21 0.76');
  text(M + 12, y - 16, '#', { font: 'F2', size: 8.5, color: '1 1 1' });
  text(M + 42, y - 16, 'CHARGE ITEM', {
    font: 'F2',
    size: 8.5,
    color: '1 1 1',
  });
  text(M + 215, y - 16, 'DESCRIPTION', {
    font: 'F2',
    size: 8.5,
    color: '1 1 1',
  });
  text(W - M - 14, y - 16, 'AMOUNT (INR)', {
    font: 'F2',
    size: 8.5,
    color: '1 1 1',
    align: 'right',
  });
  y -= 26;

  const rows: Array<{
    no: string;
    label: string;
    desc: string;
    value: number;
  }> = [
    {
      no: '01',
      label: 'Labour Charges',
      desc: 'Professional workmanship & service time',
      value: data.labourCharges,
    },
    {
      no: '02',
      label: 'Material Charges',
      desc: 'Parts, fittings & consumables',
      value: data.materialCharges,
    },
    {
      no: '03',
      label: 'Visiting Charges',
      desc: 'Site inspection & travel fee',
      value: data.visitingCharges,
    },
    {
      no: '04',
      label: 'Additional Work',
      desc: 'Extra scope approved digitally',
      value: data.additionalCharges,
    },
  ];

  rows.forEach((row, idx) => {
    const rowY = y - 28;
    rect(
      M,
      rowY,
      CW,
      28,
      idx % 2 === 0 ? '1 1 1' : '0.97 0.98 0.99',
      '0.88 0.90 0.94',
    );
    text(M + 12, rowY + 10, row.no, {
      font: 'F1',
      size: 9,
      color: '0.45 0.50 0.58',
    });
    text(M + 42, rowY + 10, row.label, { font: 'F2', size: 9.5 });
    text(M + 215, rowY + 10, row.desc, {
      font: 'F1',
      size: 8.5,
      color: '0.42 0.46 0.54',
    });
    text(W - M - 14, rowY + 10, formatMoney(row.value), {
      font: 'F2',
      size: 9.5,
      align: 'right',
    });
    y = rowY;
  });

  // 6. Right-aligned Summary & Total Box
  y -= 12;
  const sumW = 240;
  const sumX = W - M - sumW;
  rect(sumX, y - 54, sumW, 54, '0.96 0.97 0.99', '0.86 0.89 0.94');
  text(sumX + 14, y - 16, 'Subtotal', {
    font: 'F1',
    size: 9,
    color: '0.38 0.43 0.50',
  });
  text(W - M - 14, y - 16, formatMoney(data.totalAmount), {
    font: 'F1',
    size: 9,
    align: 'right',
  });

  rect(sumX, y - 54, sumW, 28, '0.24 0.21 0.76');
  text(
    sumX + 14,
    y - 44,
    isCompleted ? 'FINAL BILL TOTAL' : 'ESTIMATED TOTAL',
    {
      font: 'F2',
      size: 10,
      color: '1 1 1',
    },
  );
  text(W - M - 14, y - 44, formatMoney(data.totalAmount), {
    font: 'F2',
    size: 11.5,
    color: '1 1 1',
    align: 'right',
  });

  // Left-side Payment Method badge next to Total
  if (data.paymentStatus || data.paymentMethod) {
    rect(M, y - 54, CW - sumW - 14, 54, '1 1 1', '0.86 0.89 0.94');
    text(M + 12, y - 18, 'PAYMENT SUMMARY', {
      font: 'F2',
      size: 8,
      color: '0.24 0.21 0.76',
    });
    text(
      M + 12,
      y - 36,
      `Status: ${data.paymentStatus || 'UNPAID'}${
        data.paymentMethod ? `  |  Method: ${data.paymentMethod}` : ''
      }`,
      { font: 'F2', size: 9.5 },
    );
  }

  y -= 66;

  // 7. Two-Column Digital Approvals & Warranty Cards
  rect(M, y - 70, colW, 70, '0.98 0.99 1', '0.86 0.89 0.94');
  text(M + 12, y - 16, 'DIGITAL APPROVALS', {
    font: 'F2',
    size: 8.5,
    color: '0.24 0.21 0.76',
  });

  circle(
    M + 17,
    y - 33,
    3.5,
    data.estimateApprovedByWorker ? '0.09 0.64 0.29' : '0.85 0.55 0.09',
  );
  text(
    M + 26,
    y - 36,
    `Worker: ${
      data.estimateApprovedByWorker ? 'Signed & Approved' : 'Pending'
    }`,
    { font: 'F1', size: 9 },
  );

  circle(
    M + 17,
    y - 52,
    3.5,
    data.estimateApprovedByCustomer ? '0.09 0.64 0.29' : '0.85 0.55 0.09',
  );
  text(
    M + 26,
    y - 55,
    `Customer: ${
      data.estimateApprovedByCustomer
        ? 'Digitally Approved'
        : 'Awaiting Approval'
    }`,
    { font: 'F1', size: 9 },
  );

  rect(rx, y - 70, colW, 70, '0.96 0.99 0.97', '0.75 0.88 0.80');
  text(rx + 12, y - 16, 'SERVICE WARRANTY', {
    font: 'F2',
    size: 8.5,
    color: '0.07 0.45 0.28',
  });
  text(
    rx + 12,
    y - 36,
    data.warrantyMonths > 0
      ? `${data.warrantyMonths} Months Coverage`
      : 'Standard Service Terms',
    { font: 'F2', size: 11, color: '0.07 0.45 0.28' },
  );
  text(rx + 12, y - 53, 'Applies to workmanship on listed scope items.', {
    font: 'F1',
    size: 8.5,
    color: '0.25 0.42 0.34',
  });

  // 8. Official Stamp & Founder / CEO Signature (clean classic executive layout)
  const sigY = 102;

  // Official Bitovate Developers circular stamp cleanly positioned beside the signature
  if (stamp) {
    const stampSize = 62;
    const stampX = W - M - 214;
    const stampY = sigY - 4;
    cmds.push(
      `q ${stampSize.toFixed(2)} 0 0 ${stampSize.toFixed(2)} ${stampX.toFixed(
        2,
      )} ${stampY.toFixed(2)} cm /Im1 Do Q`,
    );
  } else {
    const stampCx = W - M - 183;
    const stampCy = sigY + 26;
    ring(stampCx, stampCy, 25, '0.24 0.21 0.76', 1.6);
    ring(stampCx, stampCy, 20, '0.24 0.21 0.76', 0.7);
    text(stampCx, stampCy - 3, 'OFFICIAL', {
      font: 'F2',
      size: 7,
      color: '0.24 0.21 0.76',
      align: 'center',
    });
  }

  // Signature image (above Ayush Mishra line)
  if (signature) {
    const sigW = 136;
    const sigH = sigW * (signature.height / signature.width);
    const sigImgX = W - M - 140;
    const sigImgY = sigY + 4;
    cmds.push(
      `q ${sigW.toFixed(2)} 0 0 ${sigH.toFixed(2)} ${sigImgX.toFixed(
        2,
      )} ${sigImgY.toFixed(2)} cm /Im2 Do Q`,
    );
  }

  line(W - M - 145, sigY - 2, W - M, sigY - 2, '0.72 0.76 0.84', 0.75);
  text(W - M - 72, sigY - 14, 'Ayush Mishra', {
    font: 'F2',
    size: 9.5,
    color: '0.10 0.13 0.19',
    align: 'center',
  });
  text(W - M - 72, sigY - 25, 'Founder & CEO, MistriPe', {
    font: 'F1',
    size: 8,
    color: '0.35 0.40 0.48',
    align: 'center',
  });

  // Left-side authorization note
  text(M, sigY - 2, 'AUTHORIZED DIGITAL SIGNATORY', {
    font: 'F2',
    size: 8,
    color: '0.24 0.21 0.76',
  });
  text(M, sigY - 14, 'Issued under MistriPe Digital Transparency Guarantee.', {
    font: 'F1',
    size: 8.5,
    color: '0.38 0.43 0.50',
  });
  text(M, sigY - 25, 'All charges & warranty terms are digitally recorded.', {
    font: 'F1',
    size: 8,
    color: '0.45 0.50 0.58',
  });

  // 9. Executive Letterhead Footer
  line(M, 62, W - M, 62, '0.84 0.87 0.92', 0.75);
  text(
    M,
    46,
    'This is an electronically generated MistriPe quotation/invoice bearing the authorized seal & signature.',
    { font: 'F1', size: 8, color: '0.45 0.50 0.58' },
  );
  text(
    M,
    34,
    'MistriPe Platform  |  Verified Professionals  |  https://mistripe.com',
    {
      font: 'F1',
      size: 8,
      color: '0.45 0.50 0.58',
    },
  );
  text(W - M, 34, 'Page 1 of 1', {
    font: 'F1',
    size: 8,
    color: '0.45 0.50 0.58',
    align: 'right',
  });

  const streamBuf = Buffer.from(cmds.join('\n'), 'utf8');
  const xObjects: string[] = [];
  let nextObj = 7;
  const imageObjs: Array<{ objNum: number; img: EmbeddedPdfImage }> = [];

  if (logo) {
    xObjects.push(`/ImLogo ${nextObj} 0 R`);
    imageObjs.push({ objNum: nextObj++, img: logo });
  }
  if (stamp) {
    xObjects.push(`/Im1 ${nextObj} 0 R`);
    imageObjs.push({ objNum: nextObj++, img: stamp });
  }
  if (signature) {
    xObjects.push(`/Im2 ${nextObj} 0 R`);
    imageObjs.push({ objNum: nextObj++, img: signature });
  }
  if (verifiedBadge) {
    xObjects.push(`/ImVerified ${nextObj} 0 R`);
    imageObjs.push({ objNum: nextObj++, img: verifiedBadge });
  }
  const xObjEntry =
    xObjects.length > 0 ? ` /XObject << ${xObjects.join(' ')} >>` : '';

  const objParts: Buffer[] = [
    Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'utf8'),
    Buffer.from(
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      'utf8',
    ),
    Buffer.from(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${xObjEntry} >> /Contents 6 0 R >>\nendobj\n`,
      'utf8',
    ),
    Buffer.from(
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      'utf8',
    ),
    Buffer.from(
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
      'utf8',
    ),
    Buffer.concat([
      Buffer.from(
        `6 0 obj\n<< /Length ${streamBuf.length} >>\nstream\n`,
        'utf8',
      ),
      streamBuf,
      Buffer.from('\nendstream\nendobj\n', 'utf8'),
    ]),
  ];

  const appendImageObj = (objNum: number, img: EmbeddedPdfImage) => {
    objParts.push(
      Buffer.concat([
        Buffer.from(
          `${objNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpegBytes.length} >>\nstream\n`,
          'utf8',
        ),
        img.jpegBytes,
        Buffer.from('\nendstream\nendobj\n', 'utf8'),
      ]),
    );
  };

  for (const { objNum, img } of imageObjs) {
    appendImageObj(objNum, img);
  }

  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n', 'utf8')];
  let byteLen = chunks[0].length;
  const offsets: number[] = [0];

  for (const part of objParts) {
    offsets.push(byteLen);
    chunks.push(part);
    byteLen += part.length;
  }

  const xrefOffset = byteLen;
  let xref = `xref\n0 ${objParts.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objParts.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${
    objParts.length + 1
  } /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'utf8'));

  return Buffer.concat(chunks);
}
