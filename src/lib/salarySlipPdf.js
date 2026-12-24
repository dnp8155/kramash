import { jsPDF } from "jspdf";
import { formatDate } from "@/lib/dates";
import { stampMadeWithPdf } from "@/lib/pdfBranding";
import { slipNumber } from "@/lib/salarySlip";
import { groupingLocale } from "@/utils/format";

// The salary slip PDF (Team → member page → Salary slip), in the app's look like the payment receipt: brand blue,
// soft warm panels, rounded cards. Opened in the app's PDF preview (download / print / share).

const PRIMARY = [55, 83, 154];
const INK = [28, 34, 48];
const MUTED = [98, 106, 122];
const SOFT = [248, 246, 241];
const BORDER = [235, 229, 218];
const SUCCESS = [31, 143, 95];
const WARNING = [180, 110, 20];
const WHITE = [255, 255, 255];

// jsPDF's built-in fonts have no ₹ sign, so rupees print as "Rs.". Digits are grouped the business's way
// (1,00,000 or 100,000), as everywhere in the app.
const money = (amount, currency) =>
  new Intl.NumberFormat(groupingLocale(), { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 })
    .format(Number(amount) || 0).replace("₹", "Rs. ");

const cleanName = (s) => String(s || "").replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_").slice(0, 40) || "Member";
export const salarySlipFilename = (member, from) => `Salary_Slip_${cleanName(member?.name)}_${String(from || "").slice(0, 7)}.pdf`;

// slip: buildSalarySlip(...). member: the TeamMember row. workspace: the business (name, address, city, state, phone, email).
// output: "bloburl" (the app's preview), "blob" (sharing) or "arraybuffer" (tests).
export function generateSalarySlipPdf({ slip, member, workspace, currency = "INR", output = "bloburl" }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 18, CW = W - M * 2;
  const number = slipNumber(member?.id, slip.from);
  doc.setProperties({ title: `Salary Slip ${number}`, subject: `Salary slip for ${member?.name || ""}`, author: workspace?.name || "", creator: "Kramasha" });

  // ---- Header band: the business, and the slip's number and period ----
  doc.setFillColor(...SOFT);
  doc.rect(0, 0, W, 46, "F");
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  const bizLines = doc.splitTextToSize(workspace?.name || "Your business", CW * 0.55);
  doc.text(bizLines.slice(0, 2), M, 19);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const place = [workspace?.address, workspace?.city, workspace?.state].filter(Boolean).join(", ");
  const contact = [workspace?.phone, workspace?.email].filter(Boolean).join(" · ");
  let hy = 19 + bizLines.slice(0, 2).length * 6;
  for (const line of [place, contact].filter(Boolean)) {
    const wrapped = doc.splitTextToSize(line, CW * 0.55).slice(0, 2);
    doc.text(wrapped, M, hy);
    hy += wrapped.length * 4.2;
  }

  doc.setTextColor(...PRIMARY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("SALARY SLIP", W - M, 20, { align: "right" });
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "normal");
  doc.text(`Slip no. ${number}`, W - M, 26.5, { align: "right" });
  doc.text(`Period ${formatDate(slip.from)} to ${formatDate(slip.to)}`, W - M, 31.5, { align: "right" });

  // ---- Paid to ----
  let y = 58;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text("PAID TO", M, y);
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text(member?.name || "—", M, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const who = [member?.profession, member?.phone, member?.email].filter(Boolean).join(" · ");
  if (who) doc.text(doc.splitTextToSize(who, CW).slice(0, 2), M, y + 11);
  y += who ? 22 : 16;

  // ---- Tables ----
  const ensure = (needed) => {
    if (y + needed > H - 22) { doc.addPage(); y = 20; return true; }
    return false;
  };
  const table = (title, head, rows, total) => {
    // Title, header and the first row stay together (a row is up to about 21 mm).
    ensure(34);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(title.toUpperCase(), M, y);
    y += 3;
    const drawHead = () => {
      doc.setFillColor(...PRIMARY);
      doc.roundedRect(M, y, CW, 8, 2, 2, "F");
      doc.setTextColor(...WHITE);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(head[0], M + 4, y + 5.4);
      doc.text(head[1], M + 34, y + 5.4);
      doc.text(head[2], W - M - 4, y + 5.4, { align: "right" });
      y += 8;
    };
    drawHead();
    if (!rows.length) {
      doc.setDrawColor(...BORDER);
      doc.rect(M, y, CW, 10, "S");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text("None in this period", M + 4, y + 6.5);
      y += 14;
      return;
    }
    for (const r of rows) {
      const mainLines = doc.splitTextToSize(r.main, CW - 34 - 40).slice(0, 2);
      const h = 6 + mainLines.length * 4.4 + (r.sub ? 4.2 : 0);
      if (ensure(h + 2)) drawHead();
      doc.setDrawColor(...BORDER);
      doc.setFillColor(...WHITE);
      doc.rect(M, y, CW, h, "S");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(r.date, M + 4, y + 5.6);
      doc.setFont("helvetica", "bold");
      doc.text(mainLines, M + 34, y + 5.6);
      if (r.sub) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(doc.splitTextToSize(r.sub, CW - 34 - 40)[0], M + 34, y + 5.6 + mainLines.length * 4.4);
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(r.amount, W - M - 4, y + 5.6, { align: "right" });
      y += h;
    }
    ensure(10);
    doc.setFillColor(...SOFT);
    doc.rect(M, y, CW, 8.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text("Total", M + 4, y + 5.8);
    doc.text(total, W - M - 4, y + 5.8, { align: "right" });
    y += 15;
  };

  table("Work in this period", ["DATE", "WORK", "AMOUNT"],
    slip.work.map((w) => ({ date: formatDate(w.date), main: w.title, sub: w.detail, amount: money(w.amount, currency) })),
    money(slip.earned, currency));
  table("Payments in this period", ["DATE", "PAID BY", "AMOUNT"],
    slip.payments.map((p) => ({ date: formatDate(p.date), main: p.method || "Payment", sub: [p.note, p.reference && `Ref ${p.reference}`].filter(Boolean).join(" · "), amount: money(p.amount, currency) })),
    money(slip.paid, currency));

  // ---- Summary ---- (its heading and box: about 34 mm; kept together)
  ensure(36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text("SUMMARY", M, y);
  y += 3;
  const lines = [
    ["Earned in this period", money(slip.earned, currency), INK],
    ["Paid in this period", money(slip.paid, currency), SUCCESS],
    slip.advance > 0
      ? [`Paid in advance as of ${formatDate(slip.asOf || slip.to)}`, money(slip.advance, currency), PRIMARY]
      : [`Balance due as of ${formatDate(slip.asOf || slip.to)}`, money(slip.balanceDue, currency), slip.balanceDue > 0 ? WARNING : SUCCESS],
  ];
  doc.setDrawColor(...BORDER);
  doc.roundedRect(M, y, CW, lines.length * 9 + 2, 2.5, 2.5, "S");
  lines.forEach(([k, v, color], i) => {
    const ry = y + 7 + i * 9;
    const last = i === lines.length - 1;
    doc.setFont("helvetica", last ? "bold" : "normal");
    doc.setFontSize(last ? 10 : 9);
    doc.setTextColor(...(last ? INK : MUTED));
    doc.text(k, M + 4, ry);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...color);
    doc.text(v, W - M - 4, ry, { align: "right" });
    if (!last) { doc.setDrawColor(...BORDER); doc.line(M + 4, ry + 3, W - M - 4, ry + 3); }
  });
  y += lines.length * 9 + 10;

  // ---- Footer on every page ----
  const pages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text("A computer-generated salary slip for your records. It needs no signature.", W / 2, H - 16, { align: "center" });
    if (pages > 1) doc.text(`Page ${p} of ${pages}`, W - M, H - 10, { align: "right" });
  }
  stampMadeWithPdf(doc, H - 10);

  const filename = salarySlipFilename(member, slip.from);
  if (output === "arraybuffer") return { data: doc.output("arraybuffer"), filename };
  if (output === "blob") return { blob: doc.output("blob"), filename };
  return { url: doc.output("bloburl"), filename };
}
