// Na planilha, quando não foi o Emerson sozinho, diz quem fotografou no tipo do evento
function typeWithPhotographer(item) {
  const type = item.event_type || "";
  if (item.photographer === "isabel") return `${type} (Fotógrafa: Isabel Honorato)`;
  if (item.photographer === "ambos") return `${type} (Fotógrafos: Emerson e Isabel)`;
  return type;
}

// Relatório de pagamento da AM Formaturas: cálculos e geração da planilha .xlsx
// no mesmo formato da planilha que o Emerson preenchia à mão.

export const MONTHS = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];


function n(value) {
  const v = Number(value);
  return Number.isFinite(v) ? v : 0;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

export function rates(report) {
  return {
    fuelPrice: n(report?.fuel_price) || 6.3,
    kmPerLiter: n(report?.km_per_liter) || 10,
    wearPerKm: report?.wear_per_km === null || report?.wear_per_km === undefined ? 0.25 : n(report.wear_per_km),
  };
}

export function itemCosts(item, report) {
  const { fuelPrice, kmPerLiter, wearPerKm } = rates(report);
  const km = n(item.km);
  const fuel = (km / kmPerLiter) * fuelPrice;
  const wear = km * wearPerKm;
  const total = n(item.amount) + fuel + wear + n(item.food) + n(item.toll);
  return { fuel: round2(fuel), wear: round2(wear), total: round2(total) };
}

export function reportTotals(items, report) {
  return items.reduce(
    (acc, item) => {
      const c = itemCosts(item, report);
      acc.count += 1;
      acc.amount += n(item.amount);
      acc.travel += c.fuel + c.wear + n(item.toll);
      acc.food += n(item.food);
      acc.km += n(item.km);
      acc.total += c.total;
      return acc;
    },
    { count: 0, amount: 0, travel: 0, food: 0, km: 0, total: 0 },
  );
}

export function sortItems(items) {
  return [...items].sort((a, b) => String(a.work_date || "9999").localeCompare(String(b.work_date || "9999")) || String(a.created_at || "").localeCompare(String(b.created_at || "")));
}

// "OUTUBRO 2026" -> "NOVEMBRO 2026"; se não reconhecer, usa o mês de hoje.
export function nextTitle(title, today = new Date()) {
  const match = String(title || "").toUpperCase().match(/([A-ZÇ]+)\s+(\d{4})/);
  const index = match ? MONTHS.indexOf(match[1]) : -1;
  if (index < 0) return `${MONTHS[today.getMonth()]} ${today.getFullYear()}`;
  const year = Number(match[2]) + (index === 11 ? 1 : 0);
  return `${MONTHS[(index + 1) % 12]} ${year}`;
}

export function reportFileName(report) {
  return `${String(report.number).padStart(3, "0")} - ${String(report.title || "").trim()}.xlsx`;
}

// Cada linha "Rótulo -> valor" (ou "Rótulo: valor") vira uma linha no fim da planilha.
export function paymentLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.*?)\s*(?:-\s*>|->|→|:)\s*(.*)$/);
      if (match && match[1]) return { label: `${match[1].trim()} ->`, value: match[2].trim() };
      return { label: "", value: line };
    });
}

function dateValue(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

const NAVY = "FF1F3864";
const BLUE = "FF2F5496";
const LIGHT = "FFD9E1F2";
const ZEBRA = "FFF5F7FB";
const GRID = "FFBFBFBF";
const MONEY = '"R$" #,##0.00;-"R$" #,##0.00;"–"';
const KM_FMT = '#,##0;-#,##0;"–"';

function brDate(d) {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function numBR(value) {
  return String(value).replace(".", ",");
}

// Planilha de pagamento com o mesmo conteúdo da planilha original da AM, numa página A4 deitada.
export async function buildReportWorkbook(ExcelJS, report, items, paymentInfo = "", today = new Date()) {
  const { fuelPrice, kmPerLiter, wearPerKm } = rates(report);
  const month = String(report.title || "").trim().toUpperCase();
  const wb = new ExcelJS.Workbook();
  wb.creator = "Emerson Honorato Retratos";
  wb.calcProperties = { fullCalcOnLoad: true };
  const ws = wb.addWorksheet((month.split(/\s+/)[0] || "RELATORIO").slice(0, 31), {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      printTitlesRow: "4:4",
    },
    headerFooter: { oddFooter: `&L&8Relatório ${String(report.number).padStart(3, "0")} - ${month}&R&8Página &P de &N` },
  });
  ws.columns = [12, 12, 22, 34, 13, 8, 11, 13, 12, 13, 14].map((width) => ({ width }));

  const font = (opts = {}) => ({ name: "Calibri", size: 11, color: { argb: "FF1F1F1F" }, ...opts });
  const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const line = { style: "thin", color: { argb: GRID } };
  const grid = { top: line, left: line, bottom: line, right: line };
  const center = { horizontal: "center", vertical: "middle" };
  const left = { horizontal: "left", vertical: "middle", indent: 1 };
  const right = { horizontal: "right", vertical: "middle", indent: 1 };

  // Título
  ws.mergeCells("A1:K1");
  const title = ws.getCell("A1");
  title.value = `RELATÓRIO DE PAGAMENTO — ${month}`;
  title.font = font({ size: 16, bold: true, color: { argb: "FFFFFFFF" } });
  title.fill = fill(NAVY);
  title.alignment = center;
  ws.getRow(1).height = 32;

  ws.mergeCells("A2:F2");
  const who = ws.getCell("A2");
  who.value = "Fotógrafo: Emerson Honorato";
  who.font = font({ size: 12, bold: true, color: { argb: NAVY } });
  who.alignment = { horizontal: "left", vertical: "middle" };
  ws.mergeCells("G2:K2");
  const meta = ws.getCell("G2");
  meta.value = `Relatório nº ${String(report.number).padStart(3, "0")} · emitido em ${brDate(today)}`;
  meta.font = font({ size: 10, italic: true, color: { argb: "FF595959" } });
  meta.alignment = right;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 6;

  // Cabeçalho
  const headers = ["Data", "Contrato", "Local", "Tipo de evento", "Valor", "KM", "Pedágio", "Combustível", "Desgaste", "Alimentação", "Total"];
  const head = ws.getRow(4);
  headers.forEach((text, i) => {
    const cell = head.getCell(i + 1);
    cell.value = text;
    cell.font = font({ bold: true, color: { argb: "FFFFFFFF" } });
    cell.fill = fill(BLUE);
    cell.alignment = { ...center, wrapText: true };
    cell.border = grid;
  });
  head.height = 22;

  // Trabalhos
  const sorted = sortItems(items);
  const first = 5;
  sorted.forEach((item, index) => {
    const r = first + index;
    const c = itemCosts(item, report);
    const row = ws.getRow(r);
    const values = [dateValue(item.work_date), item.contract || "", item.place || "", typeWithPhotographer(item), n(item.amount), n(item.km), n(item.toll),
      { formula: `F${r}/${kmPerLiter}*${fuelPrice}`, result: c.fuel }, { formula: `F${r}*${wearPerKm}`, result: c.wear }, n(item.food),
      { formula: `E${r}+G${r}+H${r}+I${r}+J${r}`, result: c.total }];
    values.forEach((value, i) => {
      const cell = row.getCell(i + 1);
      cell.value = value;
      cell.font = font({ bold: i === 10 });
      cell.border = grid;
      if (index % 2 === 1) cell.fill = fill(ZEBRA);
      if (i === 0) { cell.numFmt = "dd/mm/yyyy"; cell.alignment = center; }
      else if (i === 1 || i === 5) { cell.alignment = center; if (i === 5) cell.numFmt = KM_FMT; }
      else if (i === 2 || i === 3) cell.alignment = { ...left, wrapText: true };
      else { cell.numFmt = MONEY; cell.alignment = right; }
    });
    row.height = 18;
  });

  // Total geral
  const last = Math.max(first, first + sorted.length - 1);
  const totalRow = first + sorted.length;
  const totals = reportTotals(sorted, report);
  const sumOf = (col, result) => ({ formula: `SUM(${col}${first}:${col}${last})`, result: round2(result) });
  ws.mergeCells(totalRow, 1, totalRow, 4);
  const tl = ws.getCell(totalRow, 1);
  tl.value = `TOTAL GERAL (${sorted.length} ${sorted.length === 1 ? "trabalho" : "trabalhos"})`;
  const sums = {
    5: sumOf("E", totals.amount), 6: sumOf("F", totals.km), 7: sumOf("G", sorted.reduce((s, i) => s + n(i.toll), 0)),
    8: sumOf("H", sorted.reduce((s, i) => s + itemCosts(i, report).fuel, 0)), 9: sumOf("I", sorted.reduce((s, i) => s + itemCosts(i, report).wear, 0)),
    10: sumOf("J", totals.food), 11: sumOf("K", totals.total),
  };
  for (let col = 1; col <= 11; col += 1) {
    const cell = ws.getCell(totalRow, col);
    if (sums[col]) cell.value = sums[col];
    cell.font = font({ bold: true, size: col === 11 ? 13 : 11, color: { argb: col === 11 ? "FFC00000" : NAVY } });
    cell.fill = fill(LIGHT);
    cell.border = { top: { style: "medium", color: { argb: NAVY } }, bottom: { style: "medium", color: { argb: NAVY } }, left: line, right: line };
    cell.alignment = col === 1 ? left : col === 6 ? center : right;
    cell.numFmt = col === 6 ? KM_FMT : MONEY;
  }
  ws.getRow(totalRow).height = 24;

  // Como foi calculado
  const noteRow = totalRow + 1;
  ws.mergeCells(noteRow, 1, noteRow, 11);
  const note = ws.getCell(noteRow, 1);
  note.value = `Combustível = KM ÷ ${numBR(kmPerLiter)} × R$ ${numBR(fuelPrice.toFixed(2))}   ·   Desgaste = KM × R$ ${numBR(wearPerKm.toFixed(2))}`;
  note.font = font({ size: 9, italic: true, color: { argb: "FF7F7F7F" } });
  note.alignment = { horizontal: "right", vertical: "middle" };

  // Dados para pagamento
  const lines = paymentLines(paymentInfo);
  if (lines.length) {
    const start = noteRow + 2;
    ws.mergeCells(start, 1, start, 6);
    const ph = ws.getCell(start, 1);
    ph.value = "DADOS PARA PAGAMENTO";
    ph.font = font({ bold: true, color: { argb: "FFFFFFFF" } });
    ph.fill = fill(BLUE);
    ph.alignment = left;
    ph.border = grid;
    lines.forEach((entry, i) => {
      const r = start + 1 + i;
      ws.mergeCells(r, 1, r, 2);
      ws.mergeCells(r, 3, r, 6);
      const label = ws.getCell(r, 1);
      label.value = entry.label.replace(/\s*-\s*>\s*$/, "") || "";
      label.font = font({ bold: true, color: { argb: NAVY } });
      label.fill = fill(LIGHT);
      label.alignment = left;
      label.border = grid;
      const value = ws.getCell(r, 3);
      value.value = entry.value;
      value.font = font();
      value.alignment = left;
      value.border = grid;
      ws.getRow(r).height = 18;
    });
  }
  return wb;
}

// Dados bancários: campos do formulário <-> texto "Rótulo -> valor" guardado no banco.
export const PAYMENT_FIELDS = [
  { key: "holder", label: "Nome do Titular" },
  { key: "document", label: "CPF/CNPJ do Titular" },
  { key: "bank", label: "Banco" },
  { key: "agency", label: "Agência" },
  { key: "account", label: "Conta" },
  { key: "account_type", label: "Tipo de conta" },
  { key: "pix", label: "PIX" },
  { key: "extra", label: "Observação" },
];

export const PIX_TYPES = ["CPF", "CNPJ", "E-mail", "Celular", "Chave aleatória"];

function plainLabel(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function parsePaymentInfo(text) {
  const out = { holder: "", document: "", bank: "", agency: "", account: "", account_type: "", pix: "", pix_type: "", extra: "" };
  const extras = [];
  for (const line of paymentLines(text)) {
    const label = plainLabel(line.label.replace(/\s*->\s*$/, ""));
    const value = line.value;
    if (!label) {
      const pix = value.match(/^pix\b\s*(?:\(([^)]*)\))?\s*[:-]?\s*(.*)$/i);
      if (pix) { out.pix = pix[2].trim(); out.pix_type = (pix[1] || "").trim(); } else extras.push(value);
    } else if (label.startsWith("pix") || label.includes("chave")) {
      out.pix = value;
      const type = label.match(/\(([^)]*)\)/);
      if (type) out.pix_type = PIX_TYPES.find((t) => plainLabel(t) === plainLabel(type[1])) || type[1].toUpperCase();
    } else if (label.includes("tipo") && label.includes("conta")) out.account_type = value;
    else if (label.includes("titular") && !label.includes("cpf") && !label.includes("cnpj")) out.holder = value;
    else if (label.includes("cpf") || label.includes("cnpj")) out.document = value;
    else if (label.startsWith("banco")) out.bank = value;
    else if (label.startsWith("agencia")) out.agency = value;
    else if (label.startsWith("conta")) out.account = value;
    else if (label.startsWith("obs")) extras.push(value);
    else extras.push(`${line.label.replace(/\s*->\s*$/, "")}: ${value}`);
  }
  out.extra = extras.join(" · ");
  return out;
}

export function formatPaymentInfo(data) {
  const clean = (v) => String(v || "").trim();
  return PAYMENT_FIELDS
    .map(({ key, label }) => {
      if (key === "pix") return clean(data.pix) ? `${clean(data.pix_type) ? `PIX (${clean(data.pix_type)})` : "PIX"} -> ${clean(data.pix)}` : "";
      return clean(data[key]) ? `${label} -> ${clean(data[key])}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

export function formatDocumentInput(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    return digits.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return digits.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

// Padrão AM: mesmo layout da planilha que a AM recebia (cores, posições, caixa do fotógrafo e
// rodapé bancário), com a formatação corrigida: uma página, datas dd/mm/aaaa, letras iguais em todas as linhas.
const AM_MONEY = '_-"R$ "* #,##0.00_-;"-R$ "* #,##0.00_-;_-"R$ "* "-"??_-;_-@_-';
const AM_MIN_ROWS = 26;
const AM_PAYMENT_LABELS = ["Nome do Titular", "CPF/CNPJ do Titular", "Banco", "Agência", "Conta", "PIX"];

export function amStandardFileName(report) {
  return `${String(report.number).padStart(3, "0")} - ${String(report.title || "").trim()} (padrão AM).xlsx`;
}

export async function buildAmStandardWorkbook(ExcelJS, report, items, paymentInfo = "") {
  const { fuelPrice, kmPerLiter, wearPerKm } = rates(report);
  const month = String(report.title || "").trim().toUpperCase();
  const wb = new ExcelJS.Workbook();
  wb.creator = "Emerson Honorato Retratos";
  wb.calcProperties = { fullCalcOnLoad: true };
  const ws = wb.addWorksheet((month.split(/\s+/)[0] || "RELATORIO").slice(0, 31), {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });
  ws.columns = [12, 12, 20, 36, 13, 8, 11, 12, 12, 12, 15].map((width) => ({ width }));

  const font = (opts = {}) => ({ name: "Calibri", size: 11, color: { argb: "FF000000" }, ...opts });
  const thin = { style: "thin" };
  const medium = { style: "medium" };
  const boxThin = { top: thin, left: thin, bottom: thin, right: thin };
  const boxMedium = { top: medium, left: medium, bottom: medium, right: medium };
  const center = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A1:K1");
  const title = ws.getCell("A1");
  title.value = `RELATÓRIO DE PAGAMENTO - MÊS DE ${month}`;
  title.font = font({ bold: true, size: 13, color: { argb: "FF0066CC" } });
  title.alignment = center;
  title.border = boxMedium;
  ws.getRow(1).height = 24;

  ["Data", "Contrato", "Local", "Tipo Evento", "Valor", "KM", "Pedágio", "Combust.", "Desgaste", "Aliment.", "Total"].forEach((text, i) => {
    const cell = ws.getCell(2, i + 1);
    cell.value = text;
    cell.font = font({ bold: true, color: { argb: "FFFF0000" } });
    cell.alignment = center;
    cell.border = boxThin;
  });
  ws.getRow(2).height = 18;

  const sorted = sortItems(items);
  const rows = Math.max(AM_MIN_ROWS, sorted.length);
  const first = 3;
  const last = first + rows - 1;
  for (let r = first; r <= last; r += 1) {
    const item = sorted[r - first];
    const c = item ? itemCosts(item, report) : { fuel: 0, wear: 0, total: 0 };
    const row = ws.getRow(r);
    const values = [
      item ? dateValue(item.work_date) : null, item ? item.contract || "" : null, item ? item.place || "" : null, item ? typeWithPhotographer(item) : null,
      item ? n(item.amount) : 0, item ? n(item.km) : 0, item ? n(item.toll) : 0,
      { formula: `F${r}/${kmPerLiter}*${fuelPrice}`, result: c.fuel }, { formula: `F${r}*${wearPerKm}`, result: c.wear },
      item ? n(item.food) : 0, { formula: `E${r}+G${r}+H${r}+I${r}+J${r}`, result: c.total },
    ];
    values.forEach((value, i) => {
      const cell = row.getCell(i + 1);
      cell.value = value;
      cell.border = boxThin;
      cell.font = font({ bold: i === 1 || i === 3 || i === 4 || i === 10, color: { argb: i === 10 ? "FF0000FF" : "FF000000" } });
      if (i === 0) { cell.numFmt = "dd/mm/yyyy"; cell.alignment = center; }
      else if (i <= 3 || i === 5) cell.alignment = { ...center, wrapText: i === 3 };
      else { cell.numFmt = AM_MONEY; cell.alignment = { vertical: "middle" }; }
    });
    row.height = 16;
  }

  const totalRow = last + 1;
  const grandTotal = round2(sorted.reduce((sum, item) => sum + itemCosts(item, report).total, 0));
  ws.mergeCells(totalRow, 4, totalRow + 1, 8);
  const photographer = ws.getCell(totalRow, 4);
  photographer.value = "Fotógrafo -> Emerson Honorato";
  photographer.font = font({ size: 22, color: { argb: "FF0066CC" } });
  photographer.alignment = center;
  photographer.border = boxMedium;
  ws.mergeCells(totalRow, 9, totalRow, 10);
  const label = ws.getCell(totalRow, 9);
  label.value = "Total Geral";
  label.font = font({ bold: true, color: { argb: "FF333399" } });
  label.alignment = center;
  label.border = boxMedium;
  const total = ws.getCell(totalRow, 11);
  total.value = { formula: `SUM(K${first}:K${last})`, result: grandTotal };
  total.numFmt = AM_MONEY;
  total.font = font({ bold: true, size: 12, color: { argb: "FFFF0000" } });
  total.alignment = { vertical: "middle" };
  total.border = boxMedium;
  ws.getRow(totalRow).height = 20;
  ws.getRow(totalRow + 1).height = 20;

  const lines = paymentLines(paymentInfo);
  const entries = lines.length ? lines : AM_PAYMENT_LABELS.map((l) => ({ label: `${l} ->`, value: "" }));
  entries.forEach((entry, i) => {
    const r = totalRow + 3 + i;
    const lc = ws.getCell(r, 4);
    lc.value = entry.label || "";
    lc.font = font({ bold: true, color: { argb: "FFFF0000" } });
    lc.alignment = { horizontal: "right", vertical: "middle", indent: 1 };
    lc.border = boxMedium;
    ws.mergeCells(r, 5, r, 11);
    const vc = ws.getCell(r, 5);
    vc.value = entry.value;
    vc.font = font();
    vc.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    vc.border = boxMedium;
    ws.getRow(r).height = 17;
  });
  return wb;
}
