import { jsPDF } from "jspdf";
import type { DiscountCampaignWithCodes } from "@/lib/types";

/** Texts printed on the PDF, already translated. */
export interface PdfLabels {
  title: string;
  generatedAt: string; // "{date}"
  discount: string;
  codesCount: string; // "{count}"
  createdAt: string;
  page: string; // "{page}" "{total}"
  from: string; // "{date}"
  until: string; // "{date}"
  always: string;
}

function dateTimeFormatter(intlLocale: string, timeZone: string) {
  const formatter = new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium", timeStyle: "short", timeZone });
  return (value: string) => formatter.format(new Date(value));
}

function formatValidity(l: PdfLabels, c: Pick<DiscountCampaignWithCodes, "validFrom" | "validTo">, formatDate: (v: string) => string) {
  if (c.validFrom && c.validTo) return `${formatDate(c.validFrom)} – ${formatDate(c.validTo)}`;
  if (c.validFrom) return l.from.replace("{date}", formatDate(c.validFrom));
  if (c.validTo) return l.until.replace("{date}", formatDate(c.validTo));
  return l.always;
}

type RGB = [number, number, number];

// Black and greys on the tickets: they are printed and cut, ink and paper matter.
// The MySagra colors only on the recap.
const TEXT: RGB = [24, 24, 27];
const MUTED: RGB = [113, 113, 122];
const CUT_LINE: RGB = [161, 161, 170];
const YELLOW: RGB = [254, 204, 1];
const BROWN: RGB = [146, 64, 14];

const LOGO_URL = "/icona.png";
const LOGO_MONO_URL = "/icona-mono.png";
const SITE = "mysagra.com";
const MARGIN = 10;
const FOOTER_HEIGHT = 8;
const COLUMNS = 4;
const TICKET_HEIGHT = 23;
const TICKET_PADDING = 3;

// The built-in PDF fonts don't have the narrow spaces Intl puts in dates and amounts
const pdfText = (text: string) => text.replace(/[  ]/g, " ");

// Cuts the text with an ellipsis so it fits maxWidth in the current font
function fitText(doc: jsPDF, text: string, maxWidth: number) {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

async function loadImage(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
  } catch {
    // the PDF is still useful without the logo
    return null;
  }
}

// Dashed cut lines of a block of tickets: shared edges are drawn once, as whole lines
function drawCutLines(doc: jsPDF, x: number, y: number, count: number, ticketWidth: number) {
  const rows = Math.ceil(count / COLUMNS);
  const columnsInRow = (row: number) =>
    row < 0 || row >= rows ? 0 : row < rows - 1 ? COLUMNS : count - (rows - 1) * COLUMNS;

  doc.setDrawColor(...CUT_LINE);
  doc.setLineWidth(0.2);
  doc.setLineDashPattern([1.5, 1.2], 0);

  for (let row = 0; row <= rows; row++) {
    const span = Math.max(columnsInRow(row - 1), columnsInRow(row));
    const lineY = y + row * TICKET_HEIGHT;
    doc.line(x, lineY, x + span * ticketWidth, lineY);
  }
  for (let column = 0; column <= COLUMNS; column++) {
    // full rows come first, so the rows having this edge are the top ones
    let rowsWithEdge = 0;
    while (rowsWithEdge < rows && columnsInRow(rowsWithEdge) >= Math.max(column, 1)) rowsWithEdge++;
    if (rowsWithEdge === 0) continue;
    const lineX = x + column * ticketWidth;
    doc.line(lineX, y, lineX, y + rowsWithEdge * TICKET_HEIGHT);
  }

  doc.setLineDashPattern([], 0);
}

export async function exportDiscountCodesToPdf(
  campaign: DiscountCampaignWithCodes,
  l: PdfLabels,
  intlLocale: string,
  // sagra name and settings: amounts in its currency, times in its time zone
  { sagraName, currency, timeZone }: { sagraName: string; currency: string; timeZone: string }
) {
  const [logo, logoMono] = await Promise.all([loadImage(LOGO_URL), loadImage(LOGO_MONO_URL)]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN * 2;
  const formatDate = dateTimeFormatter(intlLocale, timeZone);
  const money = new Intl.NumberFormat(intlLocale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
  // shown as on a voucher: its value, without a minus sign
  const discount = pdfText(
    campaign.type === "PERCENT"
      ? `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 }).format(Number(campaign.value))}%`
      : money.format(Number(campaign.value))
  );
  const codes = campaign.codes ?? [];
  const sagra = pdfText(sagraName);

  // Recap: a few lines above the tickets, beside the logo
  const textX = logo ? MARGIN + 17 : MARGIN;
  const textWidth = pageWidth - MARGIN - textX;
  if (logo) doc.addImage(logo, "PNG", MARGIN - 1.5, MARGIN - 2.5, 17, 17);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...BROWN);
  doc.text(`${sagra} · ${pdfText(l.title)}`.toUpperCase(), textX, MARGIN + 2, { charSpace: 0.3 });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text(
    pdfText(l.generatedAt.replace("{date}", formatDate(new Date().toISOString()))),
    pageWidth - MARGIN,
    MARGIN + 2,
    { align: "right" }
  );

  let y = MARGIN + 8.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...TEXT);
  const nameLines = doc.splitTextToSize(pdfText(campaign.name), textWidth);
  doc.text(nameLines, textX, y);
  y += nameLines.length * 5.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const details = [
    `${l.discount} ${discount}`,
    formatValidity(l, campaign, formatDate),
    l.codesCount.replace("{count}", String(campaign.codesCount)),
    `${l.createdAt} ${formatDate(campaign.createdAt)}`,
  ].join("  ·  ");
  const detailLines = doc.splitTextToSize(pdfText(details), textWidth);
  doc.text(detailLines, textX, y);
  y += detailLines.length * 4;

  if (campaign.description) {
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(pdfText(campaign.description), textWidth);
    doc.text(lines, textX, y);
    y += lines.length * 4;
  }

  // yellow rule between the recap and the tickets
  y = Math.max(y, MARGIN + 15) + 1;
  doc.setFillColor(...YELLOW);
  doc.rect(MARGIN, y, contentWidth, 0.8, "F");
  y += 4;

  // Tickets grid, continued on as many pages as needed
  const ticketWidth = contentWidth / COLUMNS;
  const bottom = pageHeight - MARGIN - FOOTER_HEIGHT;
  let index = 0;
  while (index < codes.length) {
    const rowsFit = Math.floor((bottom - y) / TICKET_HEIGHT);
    if (rowsFit < 1) {
      doc.addPage();
      y = MARGIN;
      continue;
    }

    const count = Math.min(rowsFit * COLUMNS, codes.length - index);
    codes.slice(index, index + count).forEach((code, i) => {
      const left = MARGIN + (i % COLUMNS) * ticketWidth;
      const right = left + ticketWidth - TICKET_PADDING;
      const centerX = left + ticketWidth / 2;
      const top = y + Math.floor(i / COLUMNS) * TICKET_HEIGHT;

      // value top right, sagra name top left in the space that is left
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...TEXT);
      doc.text(discount, right, top + 5.5, { align: "right" });
      const nameWidth = right - doc.getTextWidth(discount) - 2 - (left + TICKET_PADDING);
      doc.setFontSize(7);
      doc.text(fitText(doc, sagra, nameWidth), left + TICKET_PADDING, top + 5.3);

      doc.setFont("courier", "bold");
      doc.setFontSize(15);
      doc.text(code.code, centerX, top + 13.8, { align: "center" });

      // small black and white logo before the site, centered together
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      const logoSize = logoMono ? 3.2 : 0;
      const gap = logoMono ? 0.8 : 0;
      const startX = centerX - (logoSize + gap + doc.getTextWidth(SITE)) / 2;
      if (logoMono) doc.addImage(logoMono, "PNG", startX, top + 17.1, logoSize, logoSize, "mysagra-logo-mono");
      doc.text(SITE, startX + logoSize + gap, top + 19.5);
    });
    drawCutLines(doc, MARGIN, y, count, ticketWidth);

    index += count;
    if (index < codes.length) {
      doc.addPage();
      y = MARGIN;
    }
  }

  // Page number on every page, once the page count is known
  const pageCount = doc.getNumberOfPages();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    doc.text(
      pdfText(l.page.replace("{page}", String(page)).replace("{total}", String(pageCount))),
      pageWidth - MARGIN,
      pageHeight - MARGIN,
      { align: "right" }
    );
  }

  const slug = campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "campagna";
  doc.save(`codici-${slug}.pdf`);
}
