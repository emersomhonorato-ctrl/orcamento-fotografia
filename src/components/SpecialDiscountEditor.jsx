import { useState } from "react";
import { Tag, X } from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { DEFAULT_DISCOUNT_LABEL, specialDiscountValue } from "@/lib/specialDiscount";

// Desconto especial no orçamento: "de R$ 650 por R$ 450", com o motivo só para você
// e um texto para o cliente ver a vantagem.
export default function SpecialDiscountEditor({ form, setForm }) {
  const sd = form.specialDiscount || null;
  const [aberto, setAberto] = useState(Boolean(sd));
  const { base, discount, final } = specialDiscountValue(form.items || [], sd);

  function mudar(campos) {
    setForm((current) => ({ ...current, specialDiscount: { label: DEFAULT_DISCOUNT_LABEL, ...(current.specialDiscount || {}), ...campos } }));
  }
  function tirar() {
    setForm((current) => ({ ...current, specialDiscount: null, items: (current.items || []).filter((item) => item.id !== "desconto-especial") }));
    setAberto(false);
  }

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-amber-400 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100">
        <Tag className="h-4 w-4" />Dar desconto especial
      </button>
    );
  }

  const pct = base > 0 ? Math.round((discount / base) * 100) : 0;
  return (
    <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold text-amber-900"><Tag className="h-4 w-4" />Desconto especial</p>
        <button type="button" onClick={tirar} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 underline"><X className="h-3.5 w-3.5" />Tirar desconto</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm text-slate-700">
          <span className="font-medium">Preço final para o cliente (R$)</span>
          <input
            inputMode="decimal"
            value={sd?.finalPrice ?? ""}
            onChange={(e) => mudar({ finalPrice: e.target.value.replace(",", ".").replace(/[^\d.]/g, ""), percent: "" })}
            placeholder={base ? `Ex.: ${Math.round(base * 0.8)}` : "Ex.: 450"}
            className="block h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-sm"
          />
        </label>
        <div className="space-y-1 text-sm text-slate-700">
          <span className="font-medium">…ou em porcentagem</span>
          <div className="flex flex-wrap gap-1.5">
            {[5, 10, 15, 20, 30].map((p) => (
              <button key={p} type="button" onClick={() => mudar({ percent: p, finalPrice: "" })} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${Number(sd?.percent) === p ? "border-amber-600 bg-amber-600 text-white" : "border-amber-300 bg-white text-amber-900"}`}>
                {p}%
              </button>
            ))}
          </div>
        </div>
      </div>

      <label className="block space-y-1 text-sm text-slate-700">
        <span className="font-medium">Como aparece para o cliente</span>
        <input value={sd?.label ?? DEFAULT_DISCOUNT_LABEL} onChange={(e) => mudar({ label: e.target.value.slice(0, 80) })} placeholder="Ex.: Condição especial de fechamento" className="block h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-sm" />
      </label>
      <label className="block space-y-1 text-sm text-slate-700">
        <span className="font-medium">Motivo do desconto <span className="font-normal text-slate-500">(só você vê)</span></span>
        <input value={sd?.reason ?? ""} onChange={(e) => mudar({ reason: e.target.value.slice(0, 200) })} placeholder="Ex.: cliente antiga, fechou na hora, indicação da Maria…" className="block h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-sm" />
      </label>

      {discount > 0 ? (
        <p className="rounded-xl bg-white px-3 py-2 text-sm text-slate-800">
          O cliente vê: <span className="text-slate-500 line-through">{formatCurrency(base)}</span> por <b className="text-lg text-emerald-700">{formatCurrency(final)}</b> — economia de <b>{formatCurrency(discount)}</b> ({pct}%). O desconto entra como item ao salvar.
        </p>
      ) : (
        <p className="text-xs text-amber-900">Coloque o preço final ou escolha uma porcentagem.{base <= 0 ? " Adicione os itens do orçamento primeiro." : ""}</p>
      )}
    </div>
  );
}
