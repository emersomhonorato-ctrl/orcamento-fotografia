import { deliveryTimeline, proofFor } from "@/lib/proposalCopy";
// Aprovação de orçamento pelo link: monta o "retrato" do orçamento que o cliente vai ver
export const BUDGET_PUBLIC_BASE = "https://orcamento.emersonhonoratoretratos.com.br/orcamento/";

export function buildBudgetSnapshot(record = {}, settings = {}, contractText = "", expiresISO = "") {
  const items = (Array.isArray(record.items) ? record.items : [])
    .map((item) => ({
      name: String(item.name || item.description || "Serviço").trim(),
      description: String(item.description && item.description !== item.name ? item.description : item.itemDescription || "").trim(),
      quantity: Number(item.quantity || 1),
      unitPrice: Number(item.unitPrice || 0),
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
