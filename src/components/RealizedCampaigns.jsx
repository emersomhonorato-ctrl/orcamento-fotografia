import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { supabase } from "@/supabase";
import { campaignStats, dayMonthLabel, fetchAllRows, formatBRL, themeEmoji } from "@/lib/bookings";

// "Realizados": campanhas de ensaio que já saíram do ar, com todos os números
function Num({ label, value, hint, tone = "text-slate-900" }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold ${tone}`}>{value}</p>
      {hint ? <p className="text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

function CampaignCard({ item, selected, onOpen }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAllRows(() => supabase.from("booking_slots").select("id, status, starts_at").eq("campaign_id", item.id).order("starts_at")),
      fetchAllRows(() => supabase.from("bookings").select("*").eq("campaign_id", item.id).order("created_at")),
      fetchAllRows(() => supabase.from("booking_leads").select("id, whatsapp").eq("campaign_id", item.id).order("created_at")),
    ]).then(([slotsRes, bookingsRes, leadsRes]) => {
      if (!active) return;
      setStats(campaignStats({ slots: slotsRes.data || [], bookings: bookingsRes.data || [], leads: leadsRes.data || [] }));
    });
    return () => {
      active = false;
    };
  }, [item.id]);

  const period = item.start_date && item.end_date ? `${dayMonthLabel(item.start_date)} a ${dayMonthLabel(item.end_date)} ${String(item.end_date).slice(0, 4)}` : "";
  return (
    <article className={`rounded-3xl border bg-white p-4 ${selected ? "border-slate-900" : "border-slate-200"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg">{themeEmoji(item.title)}</span>
        <h4 className="font-semibold text-slate-900">{item.title}</h4>
        {period ? <span className="text-xs text-slate-500">{period}</span> : null}
        <button type="button" onClick={() => onOpen(item.id)} className="ml-auto rounded-xl border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          {selected ? "Aberta acima" : "Ver reservas e horários"}
        </button>
      </div>
      {!stats ? (
        <p className="mt-3 text-sm text-slate-400">Calculando os números…</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Num label="Faturamento" value={formatBRL(stats.revenue)} hint={`ticket médio ${formatBRL(stats.ticket)}`} tone="text-emerald-700" />
            <Num label="Ensaios" value={stats.confirmed} hint={`${stats.canceled} cancelados${stats.doubles ? ` • ${stats.doubles} de 1 hora` : ""}`} />
            <Num label="Ocupação" value={`${stats.occupancy}%`} hint={`${stats.reserved} de ${stats.slots} horários`} />
            <Num label="Sinais recebidos" value={formatBRL(stats.deposits)} />
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <Num label="Interessados" value={stats.leads} hint={`${stats.converted} reservaram (${stats.conversion}%)`} />
            <Num label="Por indicação" value={stats.referrals} hint={stats.extraPeople ? `${stats.extraPeople} pessoas extras` : "reservas"} />
            <Num
              label="Pacotes mais vendidos"
              value={Object.keys(stats.byPackage).length ? "" : "—"}
              hint={Object.entries(stats.byPackage).sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name}: ${count}`).join(" • ")}
            />
          </div>
        </>
      )}
    </article>
  );
}

export default function RealizedCampaigns({ campaigns = [], selectedId, onOpen }) {
  if (!campaigns.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-amber-600" />
        <h3 className="text-lg font-semibold text-slate-900">Realizados</h3>
        <span className="text-sm text-slate-500">campanhas que já saíram do ar</span>
      </div>
      {campaigns.map((item) => (
        <CampaignCard key={item.id} item={item} selected={item.id === selectedId} onOpen={onOpen} />
      ))}
    </section>
  );
}
