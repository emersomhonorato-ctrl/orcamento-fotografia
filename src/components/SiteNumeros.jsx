import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabase";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const mesBR = (iso) => {
  const d = new Date(new Date(iso).getTime() - 3 * 3600000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const nomeMes = (mes) => {
  const [a, m] = mes.split("-").map(Number);
  return `${MESES[m - 1]}/${String(a).slice(2)}`;
};
const ehTrabalho = (r) => r.recordType !== "orcamento" && r.status !== "Cancelado";

// Últimos 6 meses: visitas do site, contatos pelo formulário e trabalhos fechados com clientes vindos do site
export default function SiteNumeros({ clients = [], records = [], crm = {} }) {
  const [hoje] = useState(() => Date.now());
  const meses = useMemo(() => {
    const d = new Date(hoje - 3 * 3600000);
    return Array.from({ length: 6 }, (_, i) => {
      const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
      return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`;
    });
  }, [hoje]);
  const [visitas, setVisitas] = useState(null);
  const [contatos, setContatos] = useState(null);

  useEffect(() => {
    let ativo = true;
    const desde = `${meses[meses.length - 1]}-01`;
    Promise.all([
      supabase.from("site_visits").select("day, views, visitors").gte("day", desde),
      supabase.from("budget_requests").select("created_at").eq("how_found", "Site").gte("created_at", desde),
    ]).then(([v, c]) => {
      if (!ativo) return;
      setVisitas(v.error ? [] : v.data || []);
      setContatos(c.error ? [] : c.data || []);
    });
    return () => {
      ativo = false;
    };
  }, [meses]);

  const linhas = useMemo(() => {
    if (!visitas || !contatos) return [];
    const doSite = new Set(
      clients.filter((c) => crm?.leads?.[c.id]?.source === "Site").map((c) => c.id),
    );
    return meses.map((mes) => {
      const v = visitas.filter((x) => String(x.day).slice(0, 7) === mes);
      const visitantes = v.reduce((s, x) => s + Number(x.visitors || 0), 0);
      const paginas = v.reduce((s, x) => s + Number(x.views || 0), 0);
      const qtdContatos = contatos.filter((x) => mesBR(x.created_at) === mes).length;
      const fechados = records.filter((r) => ehTrabalho(r) && doSite.has(r.clientId) && r.createdAt && mesBR(r.createdAt) === mes);
      return { mes, visitantes, paginas, contatos: qtdContatos, fechados: fechados.length, valor: fechados.reduce((s, r) => s + Number(r.computedAmount || r.amount || 0), 0) };
    });
  }, [visitas, contatos, clients, records, crm, meses]);

  if (!visitas || !contatos) return <p className="text-sm text-stone-500">Carregando os números do site…</p>;

  const atual = linhas[0];
  const cartoes = [
    ["Visitantes", atual.visitantes, `${atual.paginas} páginas vistas`],
    ["Contatos pelo site", atual.contatos, `${pct(atual.contatos, atual.visitantes)} dos visitantes`],
    ["Fechados", atual.fechados, atual.valor ? brl(atual.valor) : "nenhum ainda"],
  ];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {cartoes.map(([titulo, valor, sub]) => (
          <div key={titulo} className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-stone-500">{titulo} • {nomeMes(atual.mes)}</p>
            <p className="mt-1 text-3xl font-semibold text-stone-900">{valor}</p>
            <p className="text-xs text-stone-500">{sub}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500">
            <tr>
              <th className="px-3 py-2 font-medium">Mês</th>
              <th className="px-3 py-2 text-right font-medium">Visitantes</th>
              <th className="px-3 py-2 text-right font-medium">Contatos</th>
              <th className="px-3 py-2 text-right font-medium">Visita → contato</th>
              <th className="px-3 py-2 text-right font-medium">Fechados</th>
              <th className="px-3 py-2 text-right font-medium">Contato → fechado</th>
              <th className="px-3 py-2 text-right font-medium">Valor fechado</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.mes} className="border-t border-stone-100">
                <td className="px-3 py-2 capitalize">{nomeMes(l.mes)}</td>
                <td className="px-3 py-2 text-right">{l.visitantes}</td>
                <td className="px-3 py-2 text-right">{l.contatos}</td>
                <td className="px-3 py-2 text-right">{pct(l.contatos, l.visitantes)}</td>
                <td className="px-3 py-2 text-right">{l.fechados}</td>
                <td className="px-3 py-2 text-right">{pct(l.fechados, l.contatos)}</td>
                <td className="px-3 py-2 text-right">{l.valor ? brl(l.valor) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-stone-500">
        As visitas começaram a ser contadas em dezembro de 2026. Os contatos são os pedidos feitos pelo formulário do site; fechados são trabalhos de clientes com origem "Site" no CRM.
      </p>
    </div>
  );
}
