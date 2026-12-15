import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Ban, CheckCircle2, Flame, ListOrdered, Undo2 } from "lucide-react";
import { supabase } from "@/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateBR } from "@/utils/formatters";

const DEFAULT_DAYS = 30;
const DAY = 86400000;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(dateKey, days) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function daysBetween(fromKey, toKey) {
  const [a, b] = [fromKey, toKey].map((key) => {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
  });
  return Math.round((b - a) / DAY);
}

const plain = (text) => String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isAm = (record) => /am formatura/.test(plain(record.clientName)) || /formatura am/.test(plain(record.eventType));

// Lista do que falta tratar e entregar, na ordem de prioridade (prazo de entrega)
export default function TreatmentQueue({ records = [], onUpdateRecord }) {
  const [deliveries, setDeliveries] = useState([]);
  const [selections, setSelections] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [showAm, setShowAm] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [showRemoved, setShowRemoved] = useState(false);
  const today = todayKey();

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase.from("photo_deliveries").select("id, event_id, active, digital_delivered_at").not("event_id", "is", null),
      supabase.from("photo_selections").select("id, event_id, delivery_id, status, submitted_at, digital_delivered_at"),
    ]).then(([d, s]) => {
      if (!alive) return;
      setDeliveries(d.error ? [] : d.data || []);
      setSelections(s.error ? [] : s.data || []);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const { list, oldCount, amCount, removed } = useMemo(() => {
    const deliveryByEvent = new Map();
    deliveries.forEach((row) => deliveryByEvent.set(String(row.event_id), row));
    const selectionByEvent = new Map();
    const selectionByDelivery = new Map();
    selections.forEach((row) => {
      if (row.event_id) selectionByEvent.set(String(row.event_id), row);
      if (row.delivery_id) selectionByDelivery.set(String(row.delivery_id), row);
    });
    const cutoff = addDays(today, -120);
    let old = 0;
    let am = 0;
    const rows = [];
    const out = [];
    records.forEach((record) => {
      if (record.recordType !== "evento" || record.status === "Cancelado" || !record.eventDate) return;
      if (record.eventDate > today) return;
      if (record.treatmentDoneAt || record.treatmentNoMaterial) {
        out.push(record);
        return;
      }
      const id = String(record.id);
      const delivery = deliveryByEvent.get(id);
      const selection = selectionByEvent.get(id) || (delivery ? selectionByDelivery.get(String(delivery.id)) : null);
      const delivered = Boolean(delivery?.digital_delivered_at || selection?.digital_delivered_at);
      if (delivered) return;
      if (isAm(record)) {
        am += 1;
        if (!showAm) return;
      }
      if (record.eventDate < cutoff && !record.treatmentUrgent) {
        old += 1;
        if (!showOld) return;
      }
      const days = Number(record.recommendedDeliveryDays) > 0 ? Number(record.recommendedDeliveryDays) : DEFAULT_DAYS;
      const deadline = addDays(record.eventDate, days);
      const left = daysBetween(today, deadline);
      let stage = "Tratar as fotos";
      if (selection?.status === "enviada" || selection?.submitted_at) stage = "Cliente já escolheu — tratar a seleção";
      else if (selection) stage = "Aguardando o cliente escolher";
      else if (delivery) stage = "Entrega criada — falta o selo “Digital entregue”";
      rows.push({ record, deadline, left, days, stage, waiting: stage === "Aguardando o cliente escolher" });
    });
    rows.sort((a, b) => {
      if (Boolean(a.record.treatmentUrgent) !== Boolean(b.record.treatmentUrgent)) return a.record.treatmentUrgent ? -1 : 1;
      if (a.waiting !== b.waiting) return a.waiting ? 1 : -1;
      return a.deadline.localeCompare(b.deadline);
    });
    out.sort((a, b) => String(b.treatmentNoMaterial || b.treatmentDoneAt).localeCompare(String(a.treatmentNoMaterial || a.treatmentDoneAt)));
    return { list: rows, oldCount: old, amCount: am, removed: out.slice(0, 40) };
  }, [records, deliveries, selections, today, showAm, showOld]);

  const late = list.filter((row) => row.left < 0 && !row.waiting).length;

  return (
    <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-semibold"><ListOrdered className="h-5 w-5" />Fila de tratamento</h2>
            <p className="text-sm text-slate-500">
              Trabalhos já feitos que ainda não têm o selo “Digital entregue”, do prazo mais curto para o mais longo.
              Prazo = data do trabalho + prazo do serviço ({DEFAULT_DAYS} dias quando não informado).
            </p>
          </div>
          <div className="flex gap-2 text-sm">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">{list.length} na fila</span>
            {late ? <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-red-700">{late} atrasado(s)</span> : null}
          </div>
        </div>

        {!loaded ? <p className="text-sm text-slate-500">Carregando…</p> : null}

        {loaded && !list.length ? (
          <p className="rounded-2xl bg-emerald-50 p-6 text-center text-sm font-medium text-emerald-800">🎉 Nada para tratar agora. Tudo entregue!</p>
        ) : null}

        <div className="space-y-2">
          {list.map(({ record, deadline, left, days, stage, waiting }, index) => {
            const tone = waiting
              ? "border-slate-200 bg-slate-50"
              : left < 0
                ? "border-red-200 bg-red-50"
                : left <= 7
                  ? "border-amber-200 bg-amber-50"
                  : "border-slate-200 bg-white";
            const leftText = left < 0 ? `${Math.abs(left)} dia(s) atrasado` : left === 0 ? "vence hoje" : `faltam ${left} dia(s)`;
            return (
              <div key={record.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${tone}`}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1b1610] text-sm font-semibold text-white">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {record.treatmentUrgent ? <Flame className="mr-1 inline h-4 w-4 text-orange-600" /> : null}
                    {record.clientName || "Sem nome"} <span className="font-normal text-slate-500">· {record.eventType || "Trabalho"}</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Feito em {formatDateBR(record.eventDate)} · entregar até <strong>{formatDateBR(deadline)}</strong> ({days} dias) · {stage}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-semibold ${waiting ? "text-slate-500" : left < 0 ? "text-red-700" : left <= 7 ? "text-amber-800" : "text-slate-700"}`}>
                  {left < 0 && !waiting ? <AlertTriangle className="mr-1 inline h-4 w-4" /> : null}
                  {leftText}
                </span>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${record.treatmentUrgent ? "border-orange-300 bg-orange-100 text-orange-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                    onClick={() => onUpdateRecord?.(record.id, { treatmentUrgent: !record.treatmentUrgent })}
                  >
                    <Flame className="mr-1 inline h-3.5 w-3.5" />{record.treatmentUrgent ? "Urgente" : "Urgente?"}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    title="Tirar da fila (já entreguei)"
                    onClick={() => {
                      if (window.confirm(`Tirar ${record.clientName || "este trabalho"} da fila? (já entregue)`)) {
                        onUpdateRecord?.(record.id, { treatmentDoneAt: new Date().toISOString() });
                      }
                    }}
                  >
                    <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />Já entreguei
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    title="Trabalho sem material para entregar (ex.: AM, freelance)"
                    onClick={() => {
                      if (window.confirm(`${record.clientName || "Este trabalho"} não tem material para entrega? Ele sai da fila.`)) {
                        onUpdateRecord?.(record.id, { treatmentNoMaterial: new Date().toISOString() });
                      }
                    }}
                  >
                    <Ban className="mr-1 inline h-3.5 w-3.5" />Não há material para entrega
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          {oldCount || showOld ? (
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} />
              Mostrar trabalhos com mais de 120 dias{oldCount && !showOld ? ` (${oldCount})` : ""}
            </label>
          ) : null}
          {amCount ? (
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={showAm} onChange={(e) => setShowAm(e.target.checked)} />
              Mostrar trabalhos da AM Formaturas ({amCount})
            </label>
          ) : null}
          {removed.length ? (
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} />
              Ver os que tirei da fila
            </label>
          ) : null}
        </div>

        {showRemoved && removed.length ? (
          <div className="space-y-1 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-600">Tirados da fila (mais recentes primeiro)</p>
            {removed.map((record) => (
              <div key={record.id} className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-1 text-xs text-slate-700 first:border-t-0">
                <span className="min-w-0 flex-1">
                  <strong>{record.clientName || "Sem nome"}</strong> · {record.eventType || "Trabalho"} · {formatDateBR(record.eventDate)} —{" "}
                  {record.treatmentNoMaterial ? "não há material para entrega" : "já entregue"}
                </span>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                  onClick={() => onUpdateRecord?.(record.id, { treatmentNoMaterial: null, treatmentDoneAt: null })}
                >
                  <Undo2 className="mr-1 inline h-3 w-3" />Voltar para a fila
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
