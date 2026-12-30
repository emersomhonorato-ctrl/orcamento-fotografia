import { deliveryTimeline, personalIntro, proofFor } from "@/lib/proposalCopy";
import { isWeddingRecord, proposalKind, readLines, readPairs, readSteps, weddingContent, weddingPackages, weddingPhotos } from "@/lib/weddingContent";

const priceOf = (text) => Number(String(text || "").replace(/[^\d,]/g, "").replace(/\./g, "").replace(",", ".")) || 0;

function extrasOptionsFor(record = {}) {
  if (!isWeddingRecord(record)) return [];
  const c = weddingContent(record);
  return [...readPairs(c.wedAddons), ...readPairs(c.wedAlbums)]
    .map(([name, value]) => ({ name, price: priceOf(value) }))
    .filter((option) => option.name && option.price > 0);
}

// Casamento: o link mostra a proposta completa no estilo da página do site (textos e fotos da aba Site)
function weddingSnapshot(record = {}) {
  if (!isWeddingRecord(record)) return null;
  const c = weddingContent(record);
  const photos = weddingPhotos(record);
  return {
    year: /^\d{4}/.test(String(record.eventDate || "")) ? String(record.eventDate).slice(0, 4) : c.wedHeroYear || "",
    kind: proposalKind(record),
    kicker: c.wedKicker || "Fotógrafos de casamento",
    event: c.wedEvent || "casamento",
    until: c.wedUntil || "até o casamento",
    reasons: readSteps(c.wedReasons),
    heroTitle: c.wedHeroTitle || "Proposta de casamento",
    heroText: c.wedHeroText || "",
    intro: personalIntro(record),
    aboutTitle: c.wedIntroTitle || "Do nosso jeito",
    aboutText: c.wedIntroText || "",
    processTitle: c.wedProcessTitle || "Antes do grande dia",
    process: readSteps(c.wedProcessSteps),
    packagesTitle: c.wedPackagesTitle || "Investimento",
    packagesText: c.wedPackagesText || "",
    packagesNote: c.wedPackagesNote || "",
    subtitles: weddingPackages(record).map((pkg) => pkg.subtitle || ""),
    addonsTitle: c.wedAddonsTitle || "Adicionais",
    addons: readPairs(c.wedAddons),
    albumsTitle: c.wedAlbumsTitle || "Álbuns",
    albumsText: c.wedAlbumsText || "",
    albums: readPairs(c.wedAlbums),
    exclusiveTitle: c.wedExclusiveTitle || "",
    exclusiveText: c.wedExclusiveText || "",
    ctaTitle: c.wedCtaTitle || "Vamos conversar?",
    ctaText: c.wedCtaText || "",
    faq: readPairs(c.wedFaq),
    photos: { hero: photos.hero.slice(0, 6), intro: photos.intro.slice(0, 2), about: photos.about.slice(0, 1), proof: photos.proof.slice(0, 3) },
    // sem pacotes no orçamento, usa os da página do site
    packages: weddingPackages(record).map((pkg) => ({ name: pkg.name, price: Number(pkg.price), items: readLines(pkg.items).map((line) => `- ${line}`).join("\n"), highlight: Boolean(pkg.highlight) })),
  };
}
// Aprovação de orçamento pelo link: monta o "retrato" do orçamento que o cliente vai ver
export const BUDGET_PUBLIC_BASE = "https://orcamento.emersonhonoratoretratos.com.br/orcamento/";

export function buildBudgetSnapshot(record = {}, settings = {}, contractText = "", expiresISO = "") {
  const items = (Array.isArray(record.items) ? record.items : [])
    .map((item) => ({
      name: String(item.name || item.description || "Serviço").trim(),
      description: String(item.description && item.description !== item.name ? item.description : item.itemDescription || "").trim(),
      quantity: Number(item.quantity || 1),
      unitPrice: Number(item.unitPrice || 0),
      fromPackage: Boolean(item.fromPackage),
    }))
    .filter((item) => item.name);
  const total = Number(record.computedAmount || record.amount || 0);
  // "De R$ X por R$ Y": soma dos itens antes dos descontos (para o cliente ver a vantagem)
  const originalTotal = (Array.isArray(record.items) ? record.items : [])
    .filter((item) => item.type !== "Desconto" && Number(item.quantity || 0) * Number(item.unitPrice || 0) > 0)
    .reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  return {
    originalTotal: originalTotal > total + 0.009 ? originalTotal : 0,
    clientName: record.clientName || "",
    eventType: record.eventType || record.packageName || "Serviço fotográfico",
    packageName: record.packageName || "",
    eventDate: record.eventDate || "",
    startTime: record.startTime || "",
    endTime: record.endTime || "",
    location: record.location || "",
    description: record.budgetDescription || record.serviceDescriptionSnapshot || "",
    items,
    total,
    // pacotes para o cliente escolher (o total acompanha: total - pacote atual + pacote escolhido)
    packages: (Array.isArray(record.packageOptions) ? record.packageOptions : [])
      .filter((pkg) => pkg?.name && Number(pkg.price) > 0)
      .map((pkg) => ({ name: pkg.name, price: Number(pkg.price), items: pkg.items || "", highlight: Boolean(pkg.highlight) })),
    chosenPackage: Number.isInteger(record.chosenPackage) ? record.chosenPackage : null,
    wedding: weddingSnapshot(record),
    // extras que o cliente pode marcar no link (casamento: adicionais e álbuns da aba Site)
    extrasOptions: extrasOptionsFor(record),
    // Pix do sinal, mostrado depois que o cliente aprova
    pix: String(settings.pixKey || "").trim()
      ? { key: String(settings.pixKey).trim(), name: settings.pixName || settings.studioName || "Emerson Honorato Retratos", city: settings.pixCity || settings.studioCity || "Sideropolis" }
      : null,
    timeline: deliveryTimeline(record),
    // números do estúdio, depoimento e fotos parecidas (mostrados na página do cliente)
    proof: (() => {
      const proof = proofFor(record);
      return { metrics: proof.metrics, testimonial: proof.testimonial, photos: proof.photos, focus: proof.focus };
    })(),
    amountPaid: Number(record.amountPaid || 0),
    paymentTerms: record.contractPaymentMethod || settings.paymentTerms || "",
    deliveryTerms: record.contractDeliveryTerms || "",
    editedPhotosCount: record.editedPhotosCount || "",
    expiresAt: expiresISO,
    contractText: String(contractText || "").trim(),
    studioName: settings.studioName || "Emerson Honorato Retratos",
    studioInstagram: settings.studioInstagram || "",
    studioWhatsapp: String(settings.studioPhone || "5548999652317").replace(/\D/g, ""),
    createdAt: new Date().toISOString(),
  };
}
