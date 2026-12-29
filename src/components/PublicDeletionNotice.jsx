import { useEffect, useState } from "react";
import { supabase } from "@/supabase";
import { formatDateBR } from "@/utils/formatters";

const LOGO = "/Emerson%20Honorato%20Retratos%20Logo.png";
const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif" };
const STUDIO_WHATSAPP = "5548999652317";

function useSerifFont() {
  useEffect(() => {
    const id = "eh-serif-font";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap";
    document.head.appendChild(link);
  }, []);
}

const when = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" }) : "");

// Texto do aviso — o mesmo que aparece na tela fica gravado como prova quando o cliente confirma
export function deletionNoticeText(info) {
  const delivered = info?.delivered_at ? new Date(info.delivered_at).toLocaleDateString("pt-BR") : "";
  const deleteOn = info?.delete_on ? formatDateBR(String(info.delete_on).slice(0, 10)) : "";
  return [
    `AVISO DE EXCLUSÃO DAS FOTOS — ${info?.title || "Trabalho fotográfico"} (${info?.client_name || ""})`,
    "",
    `As fotos foram entregues em ${delivered}. Conforme o contrato (Cláusula 3, Parágrafo único – Armazenamento das fotos), elas ficam disponíveis para download e guardadas por 90 (noventa) dias após a entrega.`,
    "",
    `Os arquivos serão excluídos definitivamente a partir de ${deleteOn}, sem garantia de recuperação depois dessa data.`,
    "",
    "Declaro que fui avisado(a), que baixei ou vou baixar e guardar uma cópia das minhas fotos antes dessa data, e que estou ciente da exclusão dos arquivos.",
    "",
    "Emerson Honorato Retratos",
  ].join("\n");
}

// Página pública: o cliente lê o aviso de exclusão e confirma que está ciente
export default function PublicDeletionNotice({ slug }) {
  useSerifFont();
  const [state, setState] = useState("loading");
  const [info, setInfo] = useState(null);
  const [name, setName] = useState("");
  const [accept, setAccept] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    supabase.rpc("get_deletion_notice", { p_slug: slug }).then(({ data, error: rpcError }) => {
      if (!active) return;
      if (rpcError || !data) return setState("not_found");
      setInfo(data);
      setState(data.ack_at ? "done" : "open");
    });
    return () => {
      active = false;
    };
  }, [slug]);

  const first = String(info?.client_name || "").trim().split(/\s+/)[0];
  const wa = (text) => `https://api.whatsapp.com/send?phone=${STUDIO_WHATSAPP}&text=${encodeURIComponent(text)}`;
  const galleryUrl = `${window.location.origin}/entrega/${slug}`;
  const text = deletionNoticeText(info);
  const deleteOn = info?.delete_on ? formatDateBR(String(info.delete_on).slice(0, 10)) : "";

  async function confirm() {
    setError("");
    if (name.trim().split(/\s+/).filter((part) => part.length >= 2).length < 2) return setError("Digite seu nome completo.");
    if (!accept) return setError("Marque que leu e está ciente do aviso.");
    setSending(true);
    const { data, error: rpcError } = await supabase.rpc("ack_deletion_notice", {
      p_slug: slug,
      p_name: name.trim(),
      p_text: text,
      p_agent: navigator.userAgent,
    });
    setSending(false);
    if (rpcError || !data?.ok) return setError(data?.error || "Não foi possível confirmar agora. Tente de novo.");
    setInfo((current) => ({ ...current, ack_at: data.ack_at, ack_name: data.ack_name }));
    setState("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const shell = (children) => (
    <div className="min-h-screen bg-[#f7f3ee] px-4 py-10 text-[#1b1610]">
      <div className="mx-auto max-w-lg text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1b1610] p-2">
          <img src={LOGO} alt="Emerson Honorato Retratos" className="h-full w-full object-contain" />
        </span>
        {children}
      </div>
    </div>
  );

  if (state === "loading") return shell(<p className="mt-6 text-sm text-[#7a6650]">Carregando o aviso…</p>);
  if (state === "not_found") {
    return shell(
      <>
        <h1 className="mt-6 text-4xl" style={SERIF}>Aviso não encontrado</h1>
        <p className="mt-3 text-sm text-[#4a4036]">Confira se o link está completo ou fale comigo pelo WhatsApp.</p>
        <a href={wa("Olá! Não consegui abrir o link do aviso das minhas fotos.")} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-2xl bg-emerald-600 px-6 py-3 font-semibold text-white">Falar no WhatsApp</a>
      </>,
    );
  }

  const done = state === "done";
  const inputClass = "w-full rounded-2xl border border-[#e4dbd0] bg-white px-4 py-3 text-[16px] focus:border-[#a8875a] focus:outline-none";

  return (
    <div className="min-h-screen bg-[#f7f3ee] text-[#1b1610] print:bg-white">
      <header className="bg-[#1b1610] px-5 pb-24 pt-10 text-center text-white print:bg-white print:pb-4 print:text-black">
        <span className="mx-auto flex h-14 w-14 items-center justify-center">
          <img src={LOGO} alt="Emerson Honorato Retratos" className="h-full w-full object-contain" />
        </span>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-[#e9c77b]">Aviso sobre as suas fotos</p>
        <h1 className="mt-2 text-4xl leading-tight sm:text-5xl" style={SERIF}>{info?.title || "Suas fotos"}</h1>
        <p className="mt-3 text-sm text-white/75 print:text-black">
          {info?.client_name}
          {info?.event_date ? ` • ${formatDateBR(info.event_date)}` : ""}
        </p>
      </header>

      <main className="mx-auto -mt-16 max-w-2xl space-y-5 px-4 pb-16 print:mt-0">
        {done ? (
          <section className="rounded-[28px] border border-emerald-200 bg-emerald-50 p-6 text-center shadow-[0_30px_80px_rgba(27,22,16,0.12)] sm:p-8">
            <p className="text-4xl" aria-hidden="true">✅</p>
            <h2 className="mt-2 text-3xl" style={SERIF}>Obrigado{first ? `, ${first}` : ""}!</h2>
            <p className="mt-2 text-sm leading-6 text-emerald-900">
              Ciência confirmada por <strong>{info?.ack_name}</strong> em {when(info?.ack_at)}.
            </p>
            <p className="mt-2 text-sm leading-6 text-emerald-900">Não esqueça de baixar suas fotos até <strong>{deleteOn}</strong>.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 print:hidden">
              <a href={galleryUrl} className="rounded-2xl bg-[#1b1610] px-5 py-3 text-sm font-semibold text-white">Baixar minhas fotos</a>
              <button type="button" onClick={() => window.print()} className="rounded-2xl border border-emerald-300 bg-white px-5 py-3 text-sm font-semibold text-emerald-900">Salvar / imprimir</button>
            </div>
          </section>
        ) : (
          <section className="rounded-[28px] bg-white p-6 shadow-[0_30px_80px_rgba(27,22,16,0.12)] sm:p-8">
            <h2 className="text-3xl" style={SERIF}>Olá, {first}!</h2>
            <p className="mt-2 text-[15px] leading-7 text-[#4a4036]">
              Suas fotos ficam guardadas por <strong>90 dias</strong> depois da entrega, como está no contrato. Elas serão apagadas a partir de <strong>{deleteOn}</strong>. Baixe e guarde uma cópia antes disso.
            </p>
            <a href={galleryUrl} className="mt-5 flex w-full items-center justify-center rounded-2xl bg-[#1b1610] px-5 py-4 text-base font-semibold text-white">📥 Baixar minhas fotos agora</a>
          </section>
        )}

        <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-2xl" style={SERIF}>Aviso</h2>
          <div className="mt-4 whitespace-pre-line rounded-2xl border border-[#efe8df] bg-[#fbf8f4] p-4 text-[14px] leading-6 text-[#3b332b] print:border-0 print:bg-white">{text}</div>
          {done ? (
            <p className="mt-4 rounded-2xl bg-[#f7f3ee] p-4 text-xs leading-5 text-[#4a4036]">
              Ciência eletrônica: {info?.ack_name}, em {when(info?.ack_at)}, pelo link enviado por Emerson Honorato Retratos.
            </p>
          ) : null}
        </section>

        {!done ? (
          <section className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-3xl" style={SERIF}>Confirmar que estou ciente</h2>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-sm font-medium">Seu nome completo</span>
                <input id="aviso-nome" className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
              <label className="flex items-start gap-3 rounded-2xl bg-[#f7f3ee] p-3 text-sm leading-6">
                <input id="aviso-ciente" type="checkbox" className="mt-1 h-4 w-4" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
                <span>Li o aviso e estou ciente de que minhas fotos serão excluídas a partir de {deleteOn}.</span>
              </label>
              {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
              <button type="button" disabled={sending} onClick={confirm} className="w-full rounded-2xl bg-emerald-600 px-5 py-4 text-base font-semibold text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-60">
                {sending ? "Confirmando…" : "✅ Estou ciente"}
              </button>
              <p className="text-center text-[11px] leading-5 text-[#7a6650]">Ao confirmar, registramos seu nome, a data, a hora, o texto deste aviso e o aparelho usado.</p>
              <p className="text-center text-sm">
                <a href={wa(`Olá, Emerson! Tenho uma dúvida sobre o aviso das fotos (${info?.title || ""}).`)} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline-offset-4 hover:underline">Tenho uma dúvida</a>
              </p>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
