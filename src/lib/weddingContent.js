import { defaultContent, proposalPhotoDefaults, readPhotoList } from "../../site/src/content.js";

// Textos e fotos da proposta de casamento.
// Vêm da aba Site (grupo "Proposta de casamento" e "Fotos da proposta"), os mesmos da página
// emersonhonoratoretratos.com.br/proposta-casamento. Assim o PDF e o link ficam iguais ao site.

let CONTENT = { ...defaultContent };

export function setWeddingContent(content = {}) {
  const filled = Object.fromEntries(Object.entries(content || {}).filter(([, value]) => value !== "" && value != null));
  CONTENT = { ...defaultContent, ...filled };
}

// Propostas no estilo elegante: casamento e festa de 15 anos (os Books de 15 anos ficam no modelo simples)
export function proposalKind(record = {}) {
  const text = [record.eventType, record.packageName].filter(Boolean).join(" ");
  if (/casamento|mini ?wedding|elopement/i.test(text) && !/bodas/i.test(text)) return "casamento";
  if (/15 anos|quinze|debutante/i.test(text) && (!/book/i.test(text) || /festa/i.test(text))) return "quinze";
  return null;
}

export const isWeddingRecord = (record = {}) => Boolean(proposalKind(record));

const PREFIX = { casamento: "wed", quinze: "q15" };

// Os textos de cada tipo, sempre com os nomes "wed*" (assim PDF e link servem para os dois)
export function weddingContent(record = {}) {
  const prefix = PREFIX[proposalKind(record)] || "wed";
  if (prefix === "wed") return CONTENT;
  const view = { ...CONTENT };
  Object.keys(CONTENT)
    .filter((key) => key.startsWith("wed"))
    .forEach((key) => {
      const own = CONTENT[`${prefix}${key.slice(3)}`];
      if (own !== undefined) view[key] = own;
    });
  return view;
}

export function weddingPhotos(record = {}) {
  const list = (key) => readPhotoList(CONTENT[key], proposalPhotoDefaults[key]);
  if (proposalKind(record) === "quinze") {
    return { hero: list("q15PhotosHero"), intro: list("q15PhotosIntro"), cta: list("q15PhotosCta"), proof: list("q15PhotosProof"), about: list("wedPhotoAbout") };
  }
  return { hero: list("wedPhotosHero"), intro: list("wedPhotosIntro"), cta: list("wedPhotosCta"), proof: list("proofPhotosCasamento"), about: list("wedPhotoAbout") };
}

// "Item | Valor" por linha
export function readPairs(text) {
  return String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.indexOf("|");
      return at > 0 ? [line.slice(0, at).trim(), line.slice(at + 1).trim()] : [line, ""];
    });
}

// "Título: texto" por linha
export function readSteps(text) {
  return String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.indexOf(":");
      const text = at > 0 && at < 60 ? line.slice(at + 1).trim() : "";
      return at > 0 && at < 60 ? { title: line.slice(0, at).trim(), text: text.charAt(0).toUpperCase() + text.slice(1) } : { title: line, text: "" };
    });
}

export const readLines = (text) =>
  String(text || "")
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

// Pacotes do orçamento; sem pacotes no orçamento, usa os da página do site
export function weddingPackages(record = {}) {
  const prefix = PREFIX[proposalKind(record)] || "wed";
  const fromRecord = (Array.isArray(record.packageOptions) ? record.packageOptions : []).filter((pkg) => pkg?.name && Number(pkg.price) > 0);
  const site = [1, 2, 3].map((n) => ({
    name: CONTENT[`${prefix}P${n}Name`],
    subtitle: CONTENT[`${prefix}P${n}Subtitle`],
    price: Number(String(CONTENT[`${prefix}P${n}Price`] || "").replace(/[^\d,]/g, "").replace(",", ".")) || 0,
    items: CONTENT[`${prefix}P${n}Items`],
    highlight: n === 2,
  }));
  const subtitleOf = (name) => site.find((pkg) => String(pkg.name).toLowerCase() === String(name).toLowerCase())?.subtitle || "";
  if (fromRecord.length >= 2) return fromRecord.map((pkg) => ({ ...pkg, subtitle: pkg.subtitle || subtitleOf(pkg.name) }));
  return site.filter((pkg) => pkg.name && pkg.price > 0);
}
