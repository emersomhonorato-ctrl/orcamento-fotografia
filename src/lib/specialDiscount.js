// Desconto especial do orçamento: "pacote de R$ 650 por R$ 450".
// Fica guardado no orçamento como specialDiscount = { finalPrice, percent, reason, label }
// e vira uma linha "Desconto" nos itens ao salvar (recalculada se os valores mudarem).
export const SPECIAL_DISCOUNT_ID = "desconto-especial";
export const DEFAULT_DISCOUNT_LABEL = "Condição especial para você";

const lineTotal = (item) => Number(item.quantity || 0) * Number(item.unitPrice || 0);
export const isSpecialDiscountItem = (item) => item?.id === SPECIAL_DISCOUNT_ID;

// Quanto de desconto dá, sobre o valor dos outros itens
export function specialDiscountValue(items = [], specialDiscount) {
  const sd = specialDiscount || {};
  const base = items.filter((item) => !isSpecialDiscountItem(item)).reduce((sum, item) => sum + lineTotal(item), 0);
  let discount = 0;
  if (Number(sd.finalPrice) > 0) discount = base - Number(sd.finalPrice);
  else if (Number(sd.percent) > 0) discount = (base * Number(sd.percent)) / 100;
  discount = Math.round(Math.max(0, Math.min(discount, base)) * 100) / 100;
  return { base, discount, final: Math.round((base - discount) * 100) / 100 };
}

export function applySpecialDiscount(items = [], record = {}) {
  const others = items.filter((item) => !isSpecialDiscountItem(item));
  const sd = record.specialDiscount;
  if (!sd || (!Number(sd.finalPrice) && !Number(sd.percent))) return others;
  const { discount } = specialDiscountValue(others, sd);
  if (discount <= 0) return others;
  return [
    ...others,
    {
      id: SPECIAL_DISCOUNT_ID,
      serviceId: "",
      type: "Desconto",
      name: String(sd.label || "").trim() || DEFAULT_DISCOUNT_LABEL,
      description: "",
      itemDescription: "",
      workDescription: "",
      scopeItems: [],
      quantity: 1,
      unitPrice: -discount,
    },
  ];
}

// "De R$ X" para mostrar ao cliente: soma de tudo antes dos descontos
export function priceBeforeDiscounts(items = []) {
  return items.filter((item) => item.type !== "Desconto" && lineTotal(item) > 0).reduce((sum, item) => sum + lineTotal(item), 0);
}
