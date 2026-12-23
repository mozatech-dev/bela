/**
 * BELA: tool `pdf.render`.
 *
 * Render dokumen DRAFT/FINAL menjadi PDF valid memakai `pdf-lib` (font standar
 * Helvetica, tanpa Chromium/headless), simpan ke object storage, hitung SHA-256,
 * dan kembalikan metadata dokumen. Teks non-ASCII dinormalkan agar aman untuk
 * font standar. FINAL wajib menyertakan approvalId (defense in depth).
 */

import { createHash, randomUUID } from "node:crypto";

import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { z } from "zod";

import type { PdfRenderInput, PdfRenderOutput } from "../contracts/tools";
import {
  asciiSafe,
  buildDocumentContent,
  type DocumentTextContent,
} from "./document-text";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const HEADER_HEIGHT = 74;
const FOOTER_TOP = 104;
const BODY_BOTTOM = 110;

function wrapLine(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const safe = asciiSafe(text).replace(/\r/g, "");
  if (!safe.trim()) return [""];
  const result: string[] = [];
  for (const rawLine of safe.split("\n")) {
    if (!rawLine.trim()) {
      result.push("");
      continue;
    }
    const words = rawLine.split(/\s+/).filter(Boolean);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        if (font.widthOfTextAtSize(word, size) <= maxWidth) {
          current = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) result.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) result.push(current);
  }
  return result.length > 0 ? result : [""];
}

function drawPageHeader(
  page: PDFPage,
  content: DocumentTextContent,
  fonts: { regular: PDFFont; bold: PDFFont },
  color: ReturnType<typeof rgb>,
): void {
  const maxWidth = PAGE_WIDTH - MARGIN * 2;
  let y = PAGE_HEIGHT - MARGIN;
  const titleLines = wrapLine(content.title, fonts.bold, 12, maxWidth).slice(0, 2);
  for (const line of titleLines) {
    page.drawText(line, {
      x: MARGIN,
      y,
      size: 12,
      font: fonts.bold,
      color: rgb(0.08, 0.1, 0.15),
    });
    y -= 15;
  }
  page.drawText(asciiSafe(content.watermarkLine), {
    x: MARGIN,
    y: y - 1,
    size: 11,
    font: fonts.bold,
    color,
  });
  if (content.approvalLine) {
    page.drawText(asciiSafe(content.approvalLine), {
      x: MARGIN,
      y: y - 14,
      size: 8,
      font: fonts.regular,
      color: rgb(0.25, 0.28, 0.34),
    });
  }
  const lineY = PAGE_HEIGHT - HEADER_HEIGHT + 6;
  page.drawLine({
    start: { x: MARGIN, y: lineY },
    end: { x: PAGE_WIDTH - MARGIN, y: lineY },
    thickness: 0.8,
    color: rgb(0.7, 0.73, 0.78),
  });
}

function drawPageFooter(
  page: PDFPage,
  content: DocumentTextContent,
  fonts: { regular: PDFFont; bold: PDFFont },
  color: ReturnType<typeof rgb>,
  pageNumber: number,
  pageCount: number,
): void {
  const maxWidth = PAGE_WIDTH - MARGIN * 2;
  page.drawLine({
    start: { x: MARGIN, y: FOOTER_TOP - 6 },
    end: { x: PAGE_WIDTH - MARGIN, y: FOOTER_TOP - 6 },
    thickness: 0.6,
    color: rgb(0.75, 0.78, 0.82),
  });
  page.drawText(asciiSafe(content.watermarkLine), {
    x: MARGIN,
    y: FOOTER_TOP - 20,
    size: 9,
    font: fonts.bold,
    color,
  });
  const pageLabel = `Halaman ${pageNumber} / ${pageCount}`;
  const pageLabelWidth = fonts.regular.widthOfTextAtSize(pageLabel, 8);
  page.drawText(pageLabel, {
    x: PAGE_WIDTH - MARGIN - pageLabelWidth,
    y: FOOTER_TOP - 20,
    size: 8,
    font: fonts.regular,
    color: rgb(0.35, 0.38, 0.44),
  });
  let footerY = FOOTER_TOP - 33;
  if (content.approvalLine) {
    const lines = wrapLine(content.approvalLine, fonts.regular, 7.5, maxWidth);
    for (const line of lines.slice(0, 2)) {
      page.drawText(line, {
        x: MARGIN,
        y: footerY,
        size: 7.5,
        font: fonts.regular,
        color: rgb(0.3, 0.33, 0.39),
      });
      footerY -= 9;
    }
  }
  const disclaimerLines = wrapLine(
    content.footerLine,
    fonts.regular,
    7.5,
    maxWidth,
  );
  for (const line of disclaimerLines.slice(0, 3)) {
    page.drawText(line, {
      x: MARGIN,
      y: footerY,
      size: 7.5,
      font: fonts.regular,
      color: rgb(0.35, 0.38, 0.44),
    });
    footerY -= 9;
  }
}

export interface EmbeddedEvidenceAttachment {
  id: string;
  kind: string;
  fileName: string | null;
  mimeType: string;
  bytes: Uint8Array;
}

const MAX_EMBEDDED_IMAGES = 6;

async function renderDocumentPdf(
  content: DocumentTextContent,
  now: Date,
  attachments: EmbeddedEvidenceAttachment[] = [],
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.create();
  doc.setTitle(asciiSafe(content.title));
  doc.setAuthor("BELA Demo");
  doc.setSubject(`BELA ${content.docType} ${content.watermark} (data sintetis)`);
  doc.setProducer("BELA");
  doc.setCreator("BELA");
  doc.setCreationDate(now);
  doc.setModificationDate(now);

  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const watermarkColor =
    content.watermark === "DRAFT"
      ? rgb(0.72, 0.12, 0.12)
      : rgb(0.05, 0.45, 0.2);
  const bodyColor = rgb(0.1, 0.12, 0.16);
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  drawPageHeader(page, content, fonts, watermarkColor);
  let y = PAGE_HEIGHT - HEADER_HEIGHT - 10;

  const newPage = (): void => {
    page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawPageHeader(page, content, fonts, watermarkColor);
    y = PAGE_HEIGHT - HEADER_HEIGHT - 10;
  };

  const ensureSpace = (needed: number): void => {
    if (y - needed < BODY_BOTTOM) newPage();
  };

  for (const section of content.sections) {
    const headingLines = wrapLine(section.heading.toUpperCase(), fonts.bold, 10, maxWidth);
    ensureSpace(headingLines.length * 14 + 16);
    for (const line of headingLines) {
      page.drawText(line, {
        x: MARGIN,
        y,
        size: 10,
        font: fonts.bold,
        color: rgb(0.12, 0.16, 0.24),
      });
      y -= 14;
    }
    y -= 2;
    for (const raw of section.lines) {
      const wrapped = wrapLine(raw, fonts.regular, 9.5, maxWidth);
      for (const line of wrapped) {
        ensureSpace(13);
        if (line) {
          page.drawText(line, {
            x: MARGIN,
            y,
            size: 9.5,
            font: fonts.regular,
            color: bodyColor,
          });
        }
        y -= 13;
      }
    }
    y -= 9;
  }

  // Lampiran bukti visual (hanya non-KTP PNG/JPEG; KTP tidak pernah disimpan atau dilampirkan).
  if (attachments.length > 0) {
    const validImgs: Array<{
      att: EmbeddedEvidenceAttachment;
      embedded: Awaited<ReturnType<PDFDocument["embedPng"]>>;
    }> = [];
    for (const att of attachments.slice(0, MAX_EMBEDDED_IMAGES)) {
      try {
        const mime = att.mimeType.toLowerCase();
        const embedded =
          mime === "image/png"
            ? await doc.embedPng(att.bytes)
            : mime === "image/jpeg" || mime === "image/jpg"
              ? await doc.embedJpg(att.bytes)
              : null;
        if (embedded) validImgs.push({ att, embedded });
      } catch {
        // Lewati gambar yang tidak bisa di-embed (mis. berkas sintetis non-standar) tanpa menggagalkan PDF.
      }
    }
    if (validImgs.length > 0) {
      newPage();
      page.drawText("LAMPIRAN BUKTI VISUAL (NON-KTP)", {
        x: MARGIN,
        y,
        size: 10,
        font: fonts.bold,
        color: rgb(0.12, 0.16, 0.24),
      });
      y -= 14;
      page.drawText(
        "Catatan privasi: gambar KTP tidak pernah disimpan dan tidak dilampirkan di berkas PDF.",
        {
          x: MARGIN,
          y,
          size: 8.5,
          font: fonts.regular,
          color: rgb(0.35, 0.38, 0.44),
        },
      );
      y -= 18;

      const maxImgHeight = 270;
      for (const { att, embedded } of validImgs) {
        const dims = embedded.scale(1);
        const scale = Math.min(
          1,
          maxWidth / Math.max(1, dims.width),
          maxImgHeight / Math.max(1, dims.height),
        );
        const drawW = dims.width * scale;
        const drawH = dims.height * scale;
        ensureSpace(drawH + 34);
        const caption = asciiSafe(
          `${att.id} · ${att.kind}${att.fileName ? ` · ${att.fileName}` : ""}`,
        );
        page.drawText(caption, {
          x: MARGIN,
          y,
          size: 8.5,
          font: fonts.bold,
          color: rgb(0.15, 0.2, 0.28),
        });
        y -= 8;
        page.drawImage(embedded, {
          x: MARGIN,
          y: y - drawH,
          width: drawW,
          height: drawH,
        });
        page.drawRectangle({
          x: MARGIN,
          y: y - drawH,
          width: drawW,
          height: drawH,
          borderColor: rgb(0.75, 0.78, 0.82),
          borderWidth: 0.6,
        });
        y -= drawH + 18;
      }
    }
  }

  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    drawPageFooter(p, content, fonts, watermarkColor, idx + 1, pages.length);
    // Watermark diagonal besar (deterministik di posisi tetap).
    p.drawText(asciiSafe(content.watermarkLine), {
      x: 120,
      y: 330,
      size: 40,
      font: fonts.bold,
      color: watermarkColor,
      opacity: 0.08,
      rotate: degrees(30),
    });
  });

  const bytes = await doc.save({ useObjectStreams: false });
  return { bytes, pageCount: doc.getPageCount() };
}

const inputSchema = z.object({
  incidentId: z.string().min(1),
  docType: z.enum(["form_iasc", "surat_bank", "aduan_cekrekening"]),
  templateVersion: z.string().min(1),
  dataSnapshot: z.record(z.string(), z.unknown()),
  watermark: z.enum(["DRAFT", "FINAL"]),
  approvalId: z.string().optional(),
});

export async function generatePdfBytes(
  content: DocumentTextContent,
  now: Date,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  return renderDocumentPdf(content, now);
}

export const pdfRenderTool: ToolImpl<PdfRenderInput, PdfRenderOutput> = {
  id: "pdf.render",
  description:
    "Render dokumen laporan (DRAFT/FINAL) menjadi PDF dan hash SHA-256.",
  status: "implemented",
  cacheable: false,
  liveCapable: false,
  autoFallback: false,
  inputSchema,
  async run(input, ctx) {
    if (input.watermark === "FINAL" && !input.approvalId?.trim()) {
      throw new ToolError(
        "approval_required",
        "Dokumen FINAL hanya boleh dirender dengan approvalId Gerbang 2 yang valid.",
      );
    }
    const now = ctx.now();
    const renderedAt = now.toISOString();
    const extras = {
      approvalId: input.approvalId,
      renderedAt,
    };
    const enrichedSnapshot: Record<string, unknown> = {
      ...input.dataSnapshot,
      incidentId: input.dataSnapshot.incidentId ?? input.incidentId,
      renderedAt,
    };
    const content = buildDocumentContent(
      enrichedSnapshot,
      input.docType,
      input.watermark,
      extras,
    );
    const attachments: EmbeddedEvidenceAttachment[] = [];
    if (ctx.incident && Array.isArray(ctx.incident.evidences)) {
      for (const ev of ctx.incident.evidences) {
        if (attachments.length >= MAX_EMBEDDED_IMAGES) break;
        if (ev.kind === "ktp") continue;
        const mime = ev.mimeType.trim().toLowerCase();
        if (mime !== "image/png" && mime !== "image/jpeg" && mime !== "image/jpg") {
          continue;
        }
        try {
          const buf = await ctx.storage.get(ev.storageKey);
          if (buf && buf.byteLength > 0) {
            attachments.push({
              id: ev.id,
              kind: ev.kind,
              fileName: ev.fileName,
              mimeType: mime,
              bytes: new Uint8Array(buf),
            });
          }
        } catch {
          // Abaikan bila berkas tidak ada di storage (mis. uji terisolasi)
        }
      }
    }
    const { bytes, pageCount } = await renderDocumentPdf(content, now, attachments);
    const sha256 = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
    const documentId = ctx.documentId ?? `doc_${randomUUID()}`;
    const version = ctx.version ?? 1;
    const storageKey = `incidents/${input.incidentId}/documents/${documentId}-${input.watermark}.pdf`;
    await ctx.storage.put(storageKey, bytes, "application/pdf");
    return {
      documentId,
      docType: input.docType,
      version,
      sha256,
      pageCount,
      storageKey,
      watermark: input.watermark,
      renderedAt,
    };
  },
};
