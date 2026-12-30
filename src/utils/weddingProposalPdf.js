import { createPdf, pdfSafe } from "./pdfSafeText";
import { formatCurrency, formatDateBR, getTodayLocalISO } from "./formatters";
import { deliveryTimeline, personalIntro, proofFor } from "@/lib/proposalCopy";
import { proposalKind, readLines, readPairs, readSteps, weddingContent, weddingPackages, weddingPhotos } from "@/lib/weddingContent";

// ---------------------------------------------------------------------------
// Proposta de casamento: páginas altas (formato de celular), fundo creme com um oval claro,
// títulos em serifa, uma página por pacote e botão "Quero este pacote".
// ---------------------------------------------------------------------------

const W = 180;
const H = 320;
const M = 18;
const CW = W - M * 2;

const C = {
  beige: [236, 228, 218],
  oval: [251, 248, 244],
  ink: [34, 30, 27],
  text: [84, 76, 69],
  soft: [136, 126, 116],
  gold: [166, 132, 84],
  line: [221, 211, 198],
  dark: [26, 24, 22],
  cream: [246, 240, 232],
};

const fill = (doc, rgb) => doc.setFillColor(...rgb);
const color = (doc, rgb) => doc.setTextColor(...rgb);
const draw = (doc, rgb) => doc.setDrawColor(...rgb);
const clean = (value) => String(value ?? "").replace(/\r/g, "").trim();
const firstName = (name) => clean(name).split(/\s+/)[0] || "";

// ---------- fotos ----------
function loadImage(src, maxSide = 1400, quality = 0.84) {
  return new Promise((resolve) => {
    if (!src || typeof Image === "undefined") return resolve("");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve("");
      }
    };
    img.onerror = () => resolve("");
    img.src = src;
  });
}

// Logo branco do site; a versão escura é o mesmo desenho pintado (sem a sombra)
function loadLogos(src = "/emerson-honorato-logo.png") {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve({});
    const img = new Image();
    img.onload = () => {
      const size = 700;
      const paint = (rgb) => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          const lum = (px[i] + px[i + 1] + px[i + 2]) / 3;
          px[i + 3] = lum > 200 ? px[i + 3] : 0; // tira a sombra cinza
          px[i] = rgb[0];
          px[i + 1] = rgb[1];
          px[i + 2] = rgb[2];
        }
        ctx.putImageData(data, 0, 0);
        try {
          return canvas.toDataURL("image/png");
        } catch {
          return "";
        }
      };
      resolve({ light: paint(C.cream), dark: paint(C.ink) });
    };
    img.onerror = () => resolve({});
    img.src = src;
  });
}

// Escurece o alto e a parte de baixo da capa (para o logo e o texto aparecerem), sem faixas
function gradientImage() {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "rgba(14,11,9,0.55)");
  g.addColorStop(0.2, "rgba(14,11,9,0)");
  g.addColorStop(0.45, "rgba(14,11,9,0)");
  g.addColorStop(0.75, "rgba(14,11,9,0.6)");
  g.addColorStop(1, "rgba(14,11,9,0.85)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 512);
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

// Foto recortada para preencher a caixa, centrada no rosto (focus "x% y%")
function photo(doc, data, x, y, w, h, focus = "50% 40%", shape = "rect") {
  if (!data) {
    fill(doc, C.line);
    if (shape === "oval") doc.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, "F");
    else doc.rect(x, y, w, h, "F");
    return;
  }
  try {
    const props = doc.getImageProperties(data);
    const ratio = props.width / props.height;
    let iw = w;
    let ih = w / ratio;
    if (ih < h) {
      ih = h;
      iw = h * ratio;
    }
    const [fx, fy] = String(focus || "50% 40%").split(/\s+/).map((v) => (parseFloat(v) || 50) / 100);
    const ox = Math.min(0, Math.max(w - iw, w / 2 - iw * fx));
    const oy = Math.min(0, Math.max(h - ih, h / 2 - ih * fy));
    doc.saveGraphicsState();
    if (shape === "oval") doc.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, null);
    else doc.rect(x, y, w, h, null);
    doc.clip();
    doc.discardPath();
    doc.addImage(data, "JPEG", x + ox, y + oy, iw, ih, undefined, "FAST");
    doc.restoreGraphicsState();
  } catch {
    /* sem a foto, segue */
  }
}

// ---------- tipografia ----------
// jsPDF não conta o espaçamento entre letras ao centralizar: calculamos a largura aqui
function spaced(doc, text, x, y, align, space) {
  const value = pdfSafe(String(text));
  const width = doc.getTextWidth(value) + space * Math.max(0, value.length - 1);
  const left = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  doc.text(value, left, y, { charSpace: space });
  return width;
}

function caps(doc, text, x, y, opts = {}) {
  doc.setFont("helvetica", opts.bold ? "bold" : "normal");
  doc.setFontSize(opts.size || 6.4);
  color(doc, opts.color || C.soft);
  return spaced(doc, String(text).toUpperCase(), x, y, opts.align || "center", opts.space ?? 1.1);
}

function serif(doc, text, x, y, opts = {}) {
  doc.setFont("times", opts.italic ? "italic" : "normal");
  doc.setFontSize(opts.size || 22);
  color(doc, opts.color || C.ink);
  const raw = String(text).split("\n");
  const lines = opts.width ? raw.flatMap((part) => doc.splitTextToSize(pdfSafe(part), opts.width)) : raw.map(pdfSafe);
  const step = (opts.size || 22) * 0.3528 * (opts.lh || 1.15);
  lines.forEach((line, i) => {
    if (opts.space) spaced(doc, line, x, y + i * step, opts.align || "center", opts.space);
    else doc.text(line, x, y + i * step, { align: opts.align || "center" });
  });
  return lines.length * step;
}

function body(doc, text, x, y, width, opts = {}) {
  doc.setFont(opts.font || "helvetica", opts.style || "normal");
  doc.setFontSize(opts.size || 8.6);
  color(doc, opts.color || C.text);
  const lh = opts.lh || 1.5;
  let cy = y;
  String(text || "")
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((paragraph, index) => {
      if (index) cy += (opts.size || 8.6) * 0.3528 * 0.7;
      const lines = doc.splitTextToSize(pdfSafe(paragraph), width);
      doc.text(lines, x, cy, { align: opts.align || "left", lineHeightFactor: lh, maxWidth: opts.align === "center" ? undefined : width });
      cy += lines.length * (opts.size || 8.6) * 0.3528 * lh;
    });
  return cy - y;
}

function textHeight(doc, text, width, size = 8.6, lh = 1.5, font = "helvetica", style = "normal") {
  doc.setFont(font, style);
  doc.setFontSize(size);
  return String(text || "")
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .reduce((sum, p, i) => sum + (i ? size * 0.3528 * 0.7 : 0) + doc.splitTextToSize(pdfSafe(p), width).length * size * 0.3528 * lh, 0);
}

// ---------- página ----------
function ovalPage(doc, ctx, number) {
  if (number > 1) doc.addPage([W, H], "portrait");
  fill(doc, C.beige);
  doc.rect(0, 0, W, H, "F");
  fill(doc, C.oval);
  doc.ellipse(W / 2, H / 2, W * 0.62, H * 0.55, "F");
  footer(doc, ctx, number);
}

function footer(doc, ctx, number, dark = false) {
  const y = H - 8;
  const tone = dark ? [150, 140, 128] : C.soft;
  caps(doc, ctx.studio, M, y, { align: "left", size: 5, color: tone, space: 0.8 });
  caps(doc, String(number).padStart(2, "0"), W / 2, y, { size: 5, color: tone });
  if (number > 2) {
    caps(doc, "Índice", W - M, y, { align: "right", size: 5, color: tone, space: 0.8 });
    doc.link(W - M - 14, y - 4, 16, 6, { pageNumber: 2 });
  }
}

function button(doc, label, x, y, w, url, opts = {}) {
  const h = opts.h || 10;
  fill(doc, opts.fill || C.dark);
  if (opts.outline) {
    draw(doc, opts.outline);
    doc.setLineWidth(0.35);
    doc.rect(x, y, w, h, opts.fill ? "FD" : "S");
  } else doc.rect(x, y, w, h, "F");
  caps(doc, label, x + w / 2, y + h / 2 + 1.1, { size: 6.4, color: opts.color || C.cream, space: 1.2 });
  if (url) doc.link(x, y, w, h, { url });
}

function rule(doc, x1, x2, y) {
  draw(doc, C.line);
  doc.setLineWidth(0.25);
  doc.line(x1, y, x2, y);
}

function whatsappUrl(phone, text) {
  const digits = String(phone || "").replace(/\D/g, "") || "5548999652317";
  const full = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

function paymentLine(record, price, until = "até o casamento") {
  const terms = clean(record.contractPaymentMethod) || `50% para reservar a data e o restante parcelado ${until}.`;
  const pct = Number((terms.match(/(\d{1,3})\s*%/) || [])[1] || 0);
  if (pct > 0 && pct < 100 && price > 0) return `Sinal de ${pct}% (${formatCurrency((price * pct) / 100)}) para reservar a data • restante parcelado ${until}`;
  return terms;
}

// ---------------------------------------------------------------------------
export async function generateWeddingProposalPDF(record = {}, settings = {}) {
  const content = weddingContent(record);
  const photos = weddingPhotos(record);
  const kind = proposalKind(record) || "casamento";
  const event = clean(content.wedEvent) || "casamento";
  const until = clean(content.wedUntil) || "até o casamento";
  const packages = weddingPackages(record);
  const proof = proofFor(record);
  const chosenIndex = Number.isInteger(record.chosenPackage) ? record.chosenPackage : -1;

  const heroList = photos.hero.length ? photos.hero : kind === "casamento" ? [{ src: "/images/galeria/11-casal-noite.jpg", focus: "60% 42%" }] : [];
  const pick = (i) => (heroList.length ? heroList[i % heroList.length] : null);
  const coverPhoto = pick(0);
  const packagePhotos = packages.map((_, i) => pick(i + 1));
  const addonsPhoto = photos.cta[0] || pick(4);
  const whyPhotos = photos.proof.length ? photos.proof : photos.intro;
  const contactPhoto = photos.intro[0] || pick(3);

  const processPhoto0 = photos.intro[1] || pick(5);
  const wanted = [coverPhoto, processPhoto0, ...packagePhotos, addonsPhoto, ...whyPhotos.slice(0, 3), contactPhoto].filter(Boolean).map((p) => p.src);
  const [images, logos, aboutUs] = await Promise.all([
    Promise.all([...new Set(wanted)].map(async (src) => [src, await loadImage(src)])).then(Object.fromEntries),
    loadLogos(),
    loadImage(photos.about[0]?.src || "/images/quem-somos.jpg", 1100),
  ]);
  const img = (p) => images[p?.src] || "";

  const issueISO = String(record.budgetSentAt || "").slice(0, 10) || getTodayLocalISO();
  const validity = Number(record.budgetValidityDays || settings.budgetValidityDays || 7);
  const validUntil = new Date(`${issueISO}T12:00:00`);
  validUntil.setDate(validUntil.getDate() + validity);
  const validISO = validUntil.toISOString().slice(0, 10);
  const year = /^\d{4}/.test(String(record.eventDate || "")) ? String(record.eventDate).slice(0, 4) : content.wedHeroYear;
  const clientName = clean(record.clientName);
  const studio = clean(settings.studioName) || "Emerson Honorato Retratos";
  const phone = settings.studioPhone || "5548999652317";
  const instagram = clean(settings.studioInstagram) || "@emersonhonoratoretratos";
  const number = clean(record.budgetNumber);
  const ctx = { studio };

  const want = (name) =>
    record.approvalLink
      ? record.approvalLink
      : whatsappUrl(phone, `Olá! Vi a proposta de ${event}${clientName ? ` (${clientName})` : ""} e quero o pacote ${name}.`);

  const doc = createPdf({ unit: "mm", format: [W, H], orientation: "portrait", compress: true });
  doc.setProperties({ title: `${clean(content.wedHeroTitle) || "Proposta"}${clientName ? ` - ${clientName}` : ""}`, author: studio });

  // Ordem das páginas (para o índice)
  const pages = {
    cover: 1,
    about: 2,
    process: 3,
    packages: packages.map((_, i) => 4 + i),
  };
  pages.addons = 4 + packages.length;
  pages.why = pages.addons + 1;
  pages.faq = pages.why + 1;
  pages.contact = pages.faq + 1;

  // ---------- 1. Capa ----------
  if (img(coverPhoto)) photo(doc, img(coverPhoto), 0, 0, W, H, coverPhoto.focus);
  else {
    fill(doc, C.dark);
    doc.rect(0, 0, W, H, "F");
  }
  // escurece de leve embaixo para o texto aparecer
  const shade = gradientImage();
  if (shade) doc.addImage(shade, "PNG", 0, 0, W, H, "cover-shade");
  if (logos.light) doc.addImage(logos.light, "PNG", W / 2 - 17, 18, 34, 34);
  caps(doc, `${content.wedHeroTitle || "Proposta de casamento"} • ${year}`, W / 2, H - 92, { size: 6.4, color: [235, 225, 212], space: 1.6 });
  serif(doc, clientName ? `Para ${clientName}` : "Para vocês", W / 2, H - 78, { size: 26, italic: true, color: [255, 252, 247], width: CW });
  body(doc, content.wedHeroText, W / 2, H - 56, CW - 16, { align: "center", font: "times", style: "italic", size: 11, color: [238, 230, 219], lh: 1.35 });
  const dateLine = [record.eventDate ? formatDateBR(record.eventDate) : "", clean(record.location)].filter(Boolean).join("  •  ");
  if (dateLine) caps(doc, dateLine, W / 2, H - 28, { size: 6, color: [215, 204, 190], space: 1 });
  caps(doc, `por Emerson e Isabel`, W / 2, H - 20, { size: 5.6, color: [190, 178, 164], space: 1.4 });

  // ---------- 2. Quem somos + índice ----------
  ovalPage(doc, ctx, 2);
  caps(doc, `Proposta de fotografia para ${event}`, W / 2, 24);
  const aboutTop = 36;
  photo(doc, aboutUs, M + 2, aboutTop, 66, 92, photos.about[0]?.focus || "50% 35%");
  const tx = M + 75;
  caps(doc, clean(content.wedKicker) || "Fotógrafos de casamento", tx, aboutTop + 4, { align: "left", size: 5.4 });
  serif(doc, "Oi, nós somos\nEmerson e Isabel", tx, aboutTop + 14, { size: 17, align: "left" });
  body(doc, content.wedIntroText, tx, aboutTop + 32, W - M - tx, { size: 7.3, lh: 1.5 });

  let iy = aboutTop + 116;
  serif(doc, "Nesta proposta", M + 4, iy, { size: 14, italic: true, align: "left" });
  iy += 6;
  const index = [
    ...packages.map((pkg, i) => [pages.packages[i], `Pacote ${pkg.name}`, hoursOf(pkg.items)]),
    [pages.addons, clean(content.wedAddonsTitle) || "Adicionais", "adicionais e álbuns"],
    [pages.why, "Por que nós", ""],
    [pages.process, clean(content.wedProcessTitle) || "Antes do grande dia", "como funciona"],
    [pages.faq, "Antes de reservar", "perguntas frequentes"],
    [pages.contact, "Contato", ""],
  ].sort((a, b) => a[0] - b[0]);
  index.forEach(([page, title, hint]) => {
    rule(doc, M + 4, W - M - 4, iy);
    iy += 7.2;
    caps(doc, String(page).padStart(2, "0"), M + 4, iy, { align: "left", size: 5.6, space: 0.6 });
    caps(doc, title, M + 15, iy, { align: "left", size: 6.6, color: C.ink, space: 1.3 });
    if (hint) {
      doc.setFont("times", "italic");
      doc.setFontSize(7.6);
      color(doc, C.soft);
      doc.text(pdfSafe(hint), W - M - 10, iy, { align: "right" });
    }
    caps(doc, "›", W - M - 4, iy, { align: "right", size: 8, color: C.soft, space: 0 });
    doc.link(M + 4, iy - 5, CW - 8, 7.2, { pageNumber: page });
    iy += 3;
  });
  rule(doc, M + 4, W - M - 4, iy);

  // ---------- 3. Antes do grande dia ----------
  ovalPage(doc, ctx, 3);
  caps(doc, "Como trabalhamos", W / 2, 26);
  serif(doc, clean(content.wedProcessTitle) || "Antes do grande dia", W / 2, 40, { size: 24, italic: true });
  let py = 52;
  py += body(doc, personalIntro(record), W / 2, py, CW - 10, { align: "center", font: "times", style: "italic", size: 11, color: C.text, lh: 1.35 });
  py += 8;
  readSteps(content.wedProcessSteps).forEach((step, i) => {
    rule(doc, M + 6, W - M - 6, py);
    py += 8;
    caps(doc, String(i + 1).padStart(2, "0"), M + 6, py, { align: "left", size: 6, color: C.gold });
    serif(doc, step.title, M + 16, py, { size: 12.5, align: "left" });
    py += 5;
    py += body(doc, step.text, M + 16, py, CW - 28, { size: 7.8, lh: 1.5 }) + 3;
  });
  py += 6;
  caps(doc, "Prazos", W / 2, py, { color: C.gold });
  py += 8;
  const steps = deliveryTimeline(record);
  const stepW = (CW - 8) / steps.length;
  draw(doc, C.gold);
  doc.setLineWidth(0.3);
  doc.line(M + 4 + stepW / 2, py, M + 4 + stepW * (steps.length - 0.5), py);
  steps.forEach((step, i) => {
    const cx = M + 4 + stepW * i + stepW / 2;
    fill(doc, i === steps.length - 1 ? C.gold : C.oval);
    draw(doc, C.gold);
    doc.circle(cx, py, 1.6, "FD");
    serif(doc, step.title, cx, py + 7, { size: 10 });
    body(doc, step.text, cx, py + 11.5, stepW - 4, { align: "center", size: 6.6, color: C.soft, lh: 1.35 });
  });
  const processPhoto = photos.intro[1] || pick(5);
  const photoTop = py + 26;
  if (H - 20 - photoTop > 40) photo(doc, img(processPhoto), M + 14, photoTop, CW - 28, H - 22 - photoTop, processPhoto?.focus, "oval");

  // ---------- Pacotes (uma página cada) ----------
  packages.forEach((pkg, i) => {
    const pageNo = pages.packages[i];
    ovalPage(doc, ctx, pageNo);
    const featured = Boolean(pkg.highlight);
    const tag = i === chosenIndex ? "Sugerido para vocês" : featured ? "O mais escolhido" : hoursOf(pkg.items);
    caps(doc, tag, W / 2, 24, { color: featured || i === chosenIndex ? C.gold : C.soft, size: 5.8 });
    serif(doc, `PACOTE ${String(pkg.name).toUpperCase()}`, W / 2, 36, { size: 18, space: 1.6 });
    photo(doc, img(packagePhotos[i]), M, 44, CW, 96, packagePhotos[i]?.focus);
    let y = 152;
    if (clean(pkg.subtitle)) {
      serif(doc, pkg.subtitle, W / 2, y, { size: 12, italic: true, color: C.text, width: CW - 10 });
      y += 10;
    }
    const items = readLines(pkg.items);
    doc.setFont("times", "italic");
    const itemSize = items.length > 8 ? 9.6 : 10.4;
    items.forEach((line) => {
      doc.setFont("times", "italic");
      doc.setFontSize(itemSize);
      const lines = doc.splitTextToSize(pdfSafe(line), CW - 18);
      color(doc, C.gold);
      doc.text("·", M + 8, y);
      color(doc, C.text);
      doc.text(lines, M + 12, y);
      y += lines.length * itemSize * 0.3528 * 1.25 + 2.6;
    });
    const priceY = Math.max(y + 18, H - 66);
    serif(doc, formatCurrency(pkg.price).replace(/,00$/, ""), W / 2, priceY, { size: 34, space: 0.6 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.6);
    color(doc, C.soft);
    const pay = doc.splitTextToSize(pdfSafe(`Pagamento: ${paymentLine(record, Number(pkg.price), until)}`.toUpperCase()), CW - 40);
    pay.forEach((line, k) => spaced(doc, line, W / 2, priceY + 8 + k * 3.2, "center", 0.45));
    button(doc, "Quero este pacote", W / 2 - 30, priceY + 10 + pay.length * 3.2, 60, want(pkg.name));
  });

  // ---------- Adicionais e álbuns ----------
  ovalPage(doc, ctx, pages.addons);
  caps(doc, "Para acrescentar à sua cobertura", W / 2, 24, { size: 5.8 });
  serif(doc, clean(content.wedAddonsTitle) || "Valores adicionais", W / 2, 38, { size: 24, italic: true });
  photo(doc, img(addonsPhoto), M, 46, CW, 58, addonsPhoto?.focus);
  let ay = 116;
  const priceRow = (name, value, sizeName = 11) => {
    serif(doc, name, M + 2, ay, { size: sizeName, align: "left" });
    if (value) {
      doc.setFont("times", "normal");
      doc.setFontSize(11);
      color(doc, C.ink);
      doc.text(pdfSafe(value), W - M - 2, ay, { align: "right" });
    }
    ay += 4;
    rule(doc, M + 2, W - M - 2, ay);
    ay += 7;
  };
  readPairs(content.wedAddons).forEach(([name, value]) => priceRow(name, value));
  // itens extras que o Emerson colocou neste orçamento
  const extras = (Array.isArray(record.items) ? record.items : []).filter((item) => !item.fromPackage && Number(item.unitPrice) !== 0 && clean(item.name));
  if (extras.length) {
    ay += 2;
    caps(doc, "Já incluído na sua proposta", W / 2, ay, { color: C.gold, size: 5.8 });
    ay += 8;
    extras.forEach((item) => priceRow(clean(item.name), formatCurrency(Number(item.unitPrice) * Number(item.quantity || 1)).replace(/,00$/, ""), 10));
  }
  ay += 4;
  caps(doc, clean(content.wedAlbumsTitle) || "Álbuns", W / 2, ay, { color: C.gold, size: 5.8 });
  ay += 6;
  ay += body(doc, content.wedAlbumsText, W / 2, ay, CW - 14, { align: "center", font: "times", style: "italic", size: 9.4, lh: 1.35 }) + 6;
  readPairs(content.wedAlbums).forEach(([name, value]) => priceRow(name, value, 10.4));
  if (clean(content.wedPackagesNote)) {
    body(doc, content.wedPackagesNote, W / 2, Math.min(ay + 2, H - 30), CW - 14, { align: "center", size: 6.8, color: C.soft });
  }
  button(doc, "Montar meu pacote pelo WhatsApp", W / 2 - 46, H - 24, 92, whatsappUrl(phone, `Olá! Quero montar meu pacote de ${event} com adicionais.`), { fill: C.oval, outline: C.ink, color: C.ink, h: 8.5 });

  // ---------- Por que nós ----------
  ovalPage(doc, ctx, pages.why);
  serif(doc, "POR QUE NÓS?", W / 2, 30, { size: 18, space: 1.8 });
  let wy = 44;
  const metricW = CW / 3;
  proof.metrics.forEach((metric, i) => {
    const cx = M + metricW * i + metricW / 2;
    serif(doc, pdfSafe(metric.value).replace("★", "").trim(), cx, wy, { size: 17 });
    caps(doc, metric.label, cx, wy + 6, { size: 4.8, space: 0.5 });
  });
  wy += 16;
  const reasons = [
    ...readSteps(content.wedReasons).map((step) => [step.title, step.text]),
    [clean(content.wedExclusiveTitle) || "Um casamento por data", clean(content.wedExclusiveText)],
  ];
  reasons.forEach(([title, text]) => {
    serif(doc, title.toUpperCase(), W / 2, wy, { size: 10, italic: true, space: 0.6 });
    wy += 5;
    wy += body(doc, text, W / 2, wy, CW - 8, { align: "center", size: 7.4, lh: 1.45 }) + 5;
  });
  const proofList = whyPhotos.slice(0, 3);
  if (proofList.length) {
    const gap = 3;
    const big = proofList[0];
    const rest = proofList.slice(1);
    const ph = 92;
    if (rest.length) {
      const bw = CW * 0.6;
      photo(doc, img(big), M, wy, bw, ph, big.focus);
      const sw = CW - bw - gap;
      const sh = (ph - gap * (rest.length - 1)) / rest.length;
      rest.forEach((p, i) => photo(doc, img(p), M + bw + gap, wy + i * (sh + gap), sw, sh, p.focus));
    } else photo(doc, img(big), M, wy, CW, ph, big.focus);
    wy += ph + 12;
  }
  serif(doc, `“${proof.testimonial.text}”`, W / 2, wy, { size: 10.6, italic: true, color: C.text, width: CW - 12, lh: 1.3 });
  wy += textHeight(doc, `“${proof.testimonial.text}”`, CW - 12, 10.6, 1.3, "times", "italic") + 3;
  caps(doc, `${proof.testimonial.author} • 5 estrelas no Google`, W / 2, wy, { size: 5.4 });

  // ---------- Perguntas frequentes ----------
  ovalPage(doc, ctx, pages.faq);
  caps(doc, "Perguntas frequentes", W / 2, 24, { size: 5.8 });
  serif(doc, "Antes de reservar", W / 2, 38, { size: 24, italic: true });
  const faq = readPairs(content.wedFaq);
  const qSize = 11;
  let aSize = 7.6;
  const faqHeight = () => faq.reduce((sum, [q, a]) => sum + textHeight(doc, q, CW - 16, qSize, 1.2, "times") + textHeight(doc, a, CW - 16, aSize, 1.5) + 12, 0);
  while (faqHeight() > 170 && aSize > 6.4) aSize -= 0.3;
  let fy = 54;
  faq.forEach(([q, a], i) => {
    rule(doc, M + 2, W - M - 2, fy);
    fy += 8;
    caps(doc, `${i + 1}.`, M + 3, fy, { align: "left", size: 5.6, space: 0 });
    fy += serif(doc, q, M + 10, fy, { size: qSize, align: "left", width: CW - 16, lh: 1.2 });
    fy += 0.5;
    fy += body(doc, a, M + 10, fy, CW - 16, { size: aSize, lh: 1.5 }) + 2;
  });
  rule(doc, M + 2, W - M - 2, fy);
  fy += 12;
  caps(doc, "Como reservar", W / 2, fy, { color: C.gold });
  fy += 8;
  const how = ["Escolham o pacote", "Contrato e sinal", "Data garantida"];
  const hw = CW / 3;
  how.forEach((label, i) => {
    const cx = M + hw * i + hw / 2;
    serif(doc, String(i + 1), cx, fy + 2, { size: 16, italic: true, color: C.gold });
    caps(doc, label, cx, fy + 9, { size: 5.4, color: C.ink, space: 0.8 });
  });
  fy += 20;
  body(doc, `Esta proposta vale até ${formatDateBR(validISO)} e depende da disponibilidade da data.${number ? ` Proposta ${number}.` : ""}`, W / 2, fy, CW - 10, { align: "center", font: "times", style: "italic", size: 9, color: C.soft });

  // ---------- Contato ----------
  doc.addPage([W, H], "portrait");
  fill(doc, C.dark);
  doc.rect(0, 0, W, H, "F");
  footer(doc, ctx, pages.contact, true);
  if (logos.light) doc.addImage(logos.light, "PNG", W / 2 - 15, 20, 30, 30);
  fill(doc, [250, 247, 242]);
  doc.rect(M - 2, 60, CW + 4, 102, "F");
  photo(doc, img(contactPhoto), M + 2, 64, CW - 4, 94, contactPhoto?.focus);
  serif(doc, `“${clean(content.wedHeroText)}”`, W / 2, 182, { size: 13, italic: true, color: C.cream, width: CW - 6, lh: 1.3 });
  caps(doc, "Emerson e Isabel", W / 2, 206, { size: 5.4, color: [150, 140, 128] });
  caps(doc, clean(content.wedCtaTitle) || "Vamos conversar?", W / 2, 232, { size: 5.8, color: [190, 178, 164], space: 1.5 });
  serif(doc, firstName(clientName) ? `${firstName(clientName)}, vamos reservar a sua data?` : (kind === "casamento" ? "Reserve a data do seu casamento" : "Reserve a data da festa"), W / 2, 244, { size: 15, italic: true, color: C.cream, width: CW });
  button(doc, "Chamar no WhatsApp", W / 2 - 32, 256, 64, record.approvalLink || whatsappUrl(phone, `Olá! Vi a proposta de ${event} e quero conversar.`), { fill: C.dark, outline: C.cream, color: C.cream });
  const contactLine = [formatPhoneBR(phone), instagram].filter(Boolean).join("     ");
  caps(doc, contactLine, W / 2, 280, { size: 5.8, color: [205, 195, 182], space: 0.8 });
  caps(doc, "emersonhonoratoretratos.com.br", W / 2, 287, { size: 5.4, color: [150, 140, 128], space: 0.8 });
  doc.link(M, 282, CW, 7, { url: kind === "casamento" ? "https://emersonhonoratoretratos.com.br/proposta-casamento" : "https://emersonhonoratoretratos.com.br" });

  const fileName = `proposta-${kind === "quinze" ? "15-anos" : "casamento"}-${(clientName || "cliente").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}.pdf`;
  if (settings.returnBlob) return doc.output("blob");
  doc.save(fileName);
  return null;
}

// "Cobertura de até 8 horas (...)" -> "até 8 horas de cobertura"
function hoursOf(text) {
  const match = String(text || "").match(/at[eé]\s+(\d+)\s*h(oras)?/i);
  return match ? `até ${match[1]} horas de cobertura` : "";
}

function formatPhoneBR(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}
