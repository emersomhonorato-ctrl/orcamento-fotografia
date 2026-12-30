import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { supabase } from "@/supabase";
import { buildPixPayload, formatPixKey } from "@/lib/pix";
import { formatCpfInput, isValidBirthDate, isValidCpf } from "@/lib/cpf";
import {
  getCampaignId, resolveCurrentCampaign,
  addMinutesToTime,
  dayMonthLabel,
  formatBRL,
  fullDateLabel,
  groupSlotsByDay,
  localTime,
  weekdayLabel,
  fetchAllRows,
  themeEmoji,
} from "@/lib/bookings";
import LegalConsent from "@/components/LegalConsent";
import { formatPhoneInput, isValidBrazilPhone } from "@/lib/phone";

// Página pública: o cliente escolhe pacote, dia e horário do ensaio temático (Natal, Dia das Mães...) e reserva.

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#b3261e] focus:ring-4 focus:ring-[#b3261e]/10";


const LEAD_KEY = "eh-natal-lead";


function StepTitle({ number, children }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-semibold text-slate-900">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7a1712] text-sm font-bold text-white">{number}</span>
      {children}
    </h2>
  );
}

export default function PublicChristmasBooking() {
  const [campaign, setCampaign] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [packageName, setPackageName] = useState("");
  const [extraPeople, setExtraPeople] = useState(0);
  const [paymentChoice, setPaymentChoice] = useState("sinal");
  const [bookedAt, setBookedAt] = useState(0);
  const [dayKey, setDayKey] = useState("");
  const [slotId, setSlotId] = useState("");
  const [doubleSession, setDoubleSession] = useState(false);
  // Black Friday: o link chega como ?promo=BLACK (vale só no dia 27/11 — o servidor confere a data)
  const [promoCode] = useState(() => {
    try {
      return String(new URLSearchParams(window.location.search).get("promo") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    } catch {
      return "";
    }
  });
  const [promo, setPromo] = useState(null); // { active, bonus_photos, extra_photo_discount, valid_on }
  useEffect(() => {
    if (!promoCode) return;
    supabase.rpc("promo_status", { p_code: promoCode }).then(({ data, error }) => {
      if (!error && data) setPromo(data);
    });
  }, [promoCode]);
  const promoActive = Boolean(promo?.active);
  // Indicação: o link do cliente chega como ?indicacao=CODIGO
  const [referralFromLink] = useState(() => {
    try {
      return String(new URLSearchParams(window.location.search).get("indicacao") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
    } catch {
      return "";
    }
  });
  // Antes de ver os valores: nome completo e WhatsApp (fica salvo neste aparelho)
  const [lead, setLead] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LEAD_KEY) || "null");
      return saved && saved.name && saved.whatsapp ? saved : null;
    } catch {
      return null;
    }
  });
  const [leadForm, setLeadForm] = useState({ name: "", whatsapp: "", website: "" });
  const [leadError, setLeadError] = useState("");
  const [leadBusy, setLeadBusy] = useState(false);
  const [consent, setConsent] = useState({ privacy: false, marketing: false });
  const [form, setForm] = useState(() => ({ name: lead?.name || "", whatsapp: lead?.whatsapp || "", email: "", cpf: "", birth_date: "", notes: "", website: "", referral: referralFromLink }));
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState(null);
  const [pixCopied, setPixCopied] = useState(false);
  const [cardEnabled, setCardEnabled] = useState(false);
  const [blockedDays, setBlockedDays] = useState(() => new Set());

  useEffect(() => {
    let active = true;
    const load = () =>
      supabase.rpc("studio_blocked_dates", { p_from: new Date().toISOString().slice(0, 10) }).then(({ data, error }) => {
        if (active && !error && Array.isArray(data)) setBlockedDays(new Set(data.map((row) => String(row.day || row).slice(0, 10))));
      });
    load();
    const timer = setInterval(load, 120000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardError, setCardError] = useState("");

  useEffect(() => {
    let active = true;
    supabase.rpc("card_payments_enabled").then(({ data }) => {
      if (active) setCardEnabled(Boolean(data));
    });
    return () => {
      active = false;
    };
  }, []);

  async function payWithCard() {
    if (!result?.id) return;
    setCardBusy(true);
    setCardError("");
    const { data, error } = await supabase.rpc("booking_card_checkout", { p_booking_id: result.id });
    if (error || !data?.url) {
      setCardBusy(false);
      setCardError(error?.message || "Não consegui abrir o pagamento agora. Tente de novo em instantes.");
      return;
    }
    window.location.href = data.url;
  }

  async function loadData() {
    await resolveCurrentCampaign(supabase);
    const [{ data: campaignData, error: campaignError }, { data: slotData, error: slotError }] = await Promise.all([
      supabase.from("booking_campaigns").select("*").eq("id", getCampaignId()).maybeSingle(),
      fetchAllRows(() =>
        supabase
          .from("booking_slots")
          .select("id, starts_at, status")
          .eq("campaign_id", getCampaignId())
          .gte("starts_at", new Date().toISOString())
          .order("starts_at", { ascending: true }),
      ),
    ]);
    if (campaignError || slotError) {
      setLoadState("error");
      return;
    }
    if (!campaignData) {
      setLoadState("closed");
      return;
    }
    setCampaign(campaignData);
    setSlots(slotData || []);
    setLoadState("ready");
  }

  useEffect(() => {
    let active = true;
    resolveCurrentCampaign(supabase).then(() => Promise.all([
      supabase.from("booking_campaigns").select("*").eq("id", getCampaignId()).maybeSingle(),
      fetchAllRows(() =>
        supabase
          .from("booking_slots")
          .select("id, starts_at, status")
          .eq("campaign_id", getCampaignId())
          .gte("starts_at", new Date().toISOString())
          .order("starts_at", { ascending: true }),
      ),
    ])).then(([{ data: campaignData, error: campaignError }, { data: slotData, error: slotError }]) => {
      if (!active) return;
      if (campaignError || slotError) {
        setLoadState("error");
        return;
      }
      if (!campaignData) {
        setLoadState("closed");
        return;
      }
      setCampaign(campaignData);
      setSlots(slotData || []);
      setLoadState("ready");
    });
    return () => {
      active = false;
    };
  }, []);

  const packages = useMemo(() => (Array.isArray(campaign?.packages) ? campaign.packages : []), [campaign]);
  const selectedPackage = packages.find((item) => item.name === packageName) || null;
  const days = useMemo(() => {
    const grouped = groupSlotsByDay(slots);
    return Array.from(grouped.entries()).map(([key, daySlots]) => {
      const isBlocked = blockedDays.has(key);
      return {
        key,
        blocked: isBlocked,
        slots: isBlocked ? daySlots.map((slot) => ({ ...slot, status: "bloqueado" })) : daySlots,
        free: isBlocked ? 0 : daySlots.filter((slot) => slot.status === "livre").length,
      };
    });
  }, [slots, blockedDays]);
  const selectedDay = days.find((day) => day.key === dayKey) || null;
  const selectedSlot = slots.find((slot) => slot.id === slotId) || null;
  const slotMinutes = Number(campaign?.slot_minutes || 30);
  const extraPersonPrice = Number(campaign?.extra_person_price || 0);
  const maxExtraPeople = Math.max(0, Number(campaign?.max_extra_people ?? 5));
  const allowFullPayment = campaign?.allow_full_payment !== false;
  // Ensaio de 1 hora: o horário seguinte (mesmo dia) precisa estar livre
  const nextSlot = selectedSlot && selectedDay
    ? selectedDay.slots.find((slot) => slot.status === "livre" && new Date(slot.starts_at).getTime() === new Date(selectedSlot.starts_at).getTime() + slotMinutes * 60000) || null
    : null;
  const isDouble = doubleSession && Boolean(nextSlot);
  const sessionMinutes = slotMinutes * (isDouble ? 2 : 1);
  const packagePrice = selectedPackage ? Number(selectedPackage.price || 0) * (isDouble ? 2 : 1) : 0;
  const packagePhotos = selectedPackage ? Number(selectedPackage.photos || 0) * (isDouble ? 2 : 1) : 0;
  const previewTotal = selectedPackage ? packagePrice + extraPeople * extraPersonPrice : 0;
  const previewDeposit = Math.round(previewTotal * Number(campaign?.deposit_percent || 50)) / 100;

  const update = (field) => (event) => {
    const value = field === "whatsapp" ? formatPhoneInput(event.target.value) : field === "cpf" ? formatCpfInput(event.target.value) : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  async function handleLeadSubmit(event) {
    event.preventDefault();
    setLeadError("");
    const name = leadForm.name.trim().replace(/\s+/g, " ");
    if (name.split(" ").filter((part) => part.length >= 2).length < 2) return setLeadError("Informe seu nome completo (nome e sobrenome).");
    if (!isValidBrazilPhone(leadForm.whatsapp)) return setLeadError("Informe um WhatsApp válido com DDD, por exemplo (48) 99999-9999.");
    const saved = { name, whatsapp: leadForm.whatsapp.trim() };
    if (!leadForm.website) {
      setLeadBusy(true);
      await supabase.from("booking_leads").insert({ campaign_id: getCampaignId(), name: name.slice(0, 120), whatsapp: saved.whatsapp.slice(0, 30) }).then(() => null, () => null);
      setLeadBusy(false);
    }
    try {
      window.localStorage.setItem(LEAD_KEY, JSON.stringify(saved));
    } catch {
      // sem armazenamento: só pede de novo na próxima visita
    }
    setForm((current) => ({ ...current, name: current.name || saved.name, whatsapp: current.whatsapp || saved.whatsapp }));
    setLead(saved);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    if (form.website) {
      setStatus("done");
      return;
    }
    if (!selectedPackage) return setErrorMessage("Escolha um pacote.");
    if (!selectedSlot) return setErrorMessage("Escolha o dia e o horário.");
    if (form.name.trim().split(/\s+/).filter((part) => part.length >= 2).length < 2) return setErrorMessage("Informe nome e sobrenome.");
    if (!isValidBrazilPhone(form.whatsapp)) return setErrorMessage("Informe um WhatsApp válido com DDD, por exemplo (48) 99999-9999.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return setErrorMessage("Informe um e-mail válido.");
    if (!isValidCpf(form.cpf)) return setErrorMessage("Informe um CPF válido (é usado no contrato).");
    if (!isValidBirthDate(form.birth_date)) return setErrorMessage("Informe sua data de nascimento.");
    if (!consent.privacy) return setErrorMessage("Para reservar, marque que leu e aceita a Política de Privacidade e os Termos de uso.");

    setStatus("sending");
    const { data, error } = await supabase.rpc("book_slot", {
      p_slot_id: selectedSlot.id,
      p_package: selectedPackage.name,
      p_name: form.name.trim(),
      p_whatsapp: form.whatsapp.trim(),
      p_email: form.email.trim(),
      p_notes: [form.referral.trim() ? `🎁 Indicação: ${form.referral.trim().slice(0, 80)}` : "", form.notes.trim()].filter(Boolean).join("\n") || null,
      p_extra_people: extraPersonPrice > 0 ? extraPeople : 0,
      p_payment: allowFullPayment ? paymentChoice : "sinal",
      p_cpf: form.cpf.replace(/\D/g, ""),
      p_birth_date: form.birth_date,
      ...(isDouble ? { p_double: true } : {}),
      p_privacy: true,
      p_marketing: consent.marketing,
    });
    if (error) {
      setStatus("idle");
      setErrorMessage(error.message || "Não foi possível reservar agora. Tente novamente.");
      if (/reservado|passou/i.test(error.message || "")) {
        setSlotId("");
        setDoubleSession(false);
        loadData();
      }
      return;
    }
    let finalResult = data;
    if (promoActive && data?.id) {
      const { data: applied } = await supabase.rpc("apply_booking_promo", { p_booking_id: data.id, p_code: promoCode });
      if (applied?.photos) finalResult = { ...data, photos: applied.photos, promo: true };
    }
    setResult(finalResult);
    // eslint-disable-next-line react-hooks/purity -- hora da reserva, dentro do envio do formulário
    setBookedAt(Date.now());
    setStatus("done");
  }

  const depositPercent = Number(campaign?.deposit_percent || 50);
  const depositAmount = result ? Number(result.deposit || 0) : 0;
  const paidInFull = result?.payment === "total";
  const remainingAmount = result ? Math.max(0, Number(result.price || 0) - depositAmount) : 0;
  const holdHours = Number(campaign?.payment_hold_hours ?? 24);
  const payUntil = result && holdHours > 0 ? new Date(bookedAt + holdHours * 3600000) : null;
  const pixPayload = useMemo(() => {
    if (!result || !campaign?.pix_key || !depositAmount) return "";
    return buildPixPayload({
      key: campaign.pix_key,
      name: campaign.pix_name || "Emerson Honorato Retratos",
      city: campaign.pix_city || "Sideropolis",
      amount: depositAmount,
      txid: `NATAL${String(result.id || "").replace(/-/g, "").slice(0, 12)}`,
    });
  }, [result, campaign, depositAmount]);
  const pixQrDataUrl = useMemo(() => {
    if (!pixPayload) return "";
    const qr = qrcode(0, "M");
    qr.addData(pixPayload);
    qr.make();
    return qr.createDataURL(6, 2);
  }, [pixPayload]);

  async function copyPix() {
    try {
      await navigator.clipboard.writeText(pixPayload);
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 2500);
    } catch {
      window.prompt("Copie o código Pix:", pixPayload);
    }
  }

  const whatsappToStudio = (() => {
    if (!campaign?.studio_whatsapp || !result) return "";
    const digits = String(campaign.studio_whatsapp).replace(/\D/g, "");
    const number = digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
    const dateKey = selectedDay?.key;
    const text = [
      `Olá! Acabei de reservar meu horário — ${campaign.title || "ensaio"} ${themeEmoji(campaign.title)}`,
      ``,
      `*Nome:* ${form.name.trim()}`,
      `*Data:* ${dateKey ? fullDateLabel(dateKey) : ""}`,
      `*Horário:* ${selectedSlot ? localTime(selectedSlot.starts_at) : ""}`,
      `*Pacote:* ${result.photos} fotos — ${formatBRL(result.package_price ?? result.price)}`,
      result.promo ? `🖤 *Black Friday:* +5 fotos e 30% off na foto extra` : "",
      Number(result.extra_people) ? `*Pessoas extras:* ${result.extra_people} — ${formatBRL(result.extra_amount)}` : "",
      `*Total:* ${formatBRL(result.price)}`,
      depositAmount ? (paidInFull ? `*Pagamento:* valor total ${formatBRL(depositAmount)}` : `*Sinal (${depositPercent}%):* ${formatBRL(depositAmount)}`) : "",
      ``,
      paidInFull ? `Segue o comprovante do Pix 👇` : `Segue o comprovante do Pix do sinal 👇`,
    ].filter((line, index, list) => line !== "" || list[index - 1] !== "").join("\n");
    return `https://api.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(text)}`;
  })();

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-slate-900">
      <header className="relative overflow-hidden bg-gradient-to-b from-[#5c0f0b] via-[#7a1712] to-[#8f1d16] px-5 pb-20 pt-10 text-center text-white">
        <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #fff 1px, transparent 1.5px), radial-gradient(circle at 70% 60%, #fff 1px, transparent 1.5px)", backgroundSize: "60px 60px, 90px 90px" }} />
        <img src="/Emerson%20Honorato%20Retratos%20Logo.png" alt="Emerson Honorato Retratos" className="relative mx-auto h-20 w-20 object-contain" />
        <p className="relative mt-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#f3d27a]">Emerson Honorato Retratos</p>
        <h1 className="relative mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{campaign?.title || "Ensaios"}</h1>
        <p className="relative mx-auto mt-2 max-w-md text-sm text-white/80">{campaign?.subtitle || "Reserve o seu horário."}</p>
        {campaign?.location ? <p className="relative mt-2 text-xs text-white/70">📍 {campaign.location}</p> : null}
      </header>

      <main className="relative mx-auto -mt-12 max-w-2xl px-4 pb-16">
        <div className="rounded-[28px] bg-white p-6 shadow-[0_20px_50px_rgba(92,15,11,0.12)] sm:p-8">
          {loadState === "loading" ? <p className="py-10 text-center text-slate-500">Carregando agenda…</p> : null}
          {loadState === "error" ? <p className="py-10 text-center text-red-700">Não foi possível carregar a agenda agora. Tente novamente em instantes.</p> : null}
          {loadState === "closed" ? <p className="py-10 text-center text-slate-600">As reservas para esta agenda estão encerradas.</p> : null}

          {loadState === "ready" && status === "done" ? (
            <div className="py-2 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-3xl">{themeEmoji(campaign?.title)}</div>
              <h2 className="mt-4 text-2xl font-semibold">Horário pré-reservado!</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">
                Para <strong>confirmar</strong>, pague {paidInFull ? "o valor total" : `o sinal de ${depositPercent}%`} pelo Pix e envie o comprovante pelo WhatsApp.
              </p>
              {result ? (
                <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left text-sm leading-7 text-slate-700">
                  <p><strong>Data:</strong> {selectedDay ? fullDateLabel(selectedDay.key) : ""}</p>
                  <p><strong>Horário:</strong> {selectedSlot ? `${localTime(selectedSlot.starts_at)} às ${addMinutesToTime(localTime(selectedSlot.starts_at), slotMinutes * (result.double ? 2 : 1))}` : ""}{result.double ? " (ensaio de 1 hora)" : ""}</p>
                  <p><strong>Pacote:</strong> {result.photos} fotos — {formatBRL(result.package_price ?? result.price)}</p>
                  {result.promo ? <p className="font-semibold text-black">🖤 Black Friday: +5 fotos de presente e 30% off na foto extra</p> : null}
                  {Number(result.extra_people) ? <p><strong>Pessoas extras:</strong> {result.extra_people} — {formatBRL(result.extra_amount)}</p> : null}
                  <p><strong>Total:</strong> {formatBRL(result.price)}</p>
                  {depositAmount && remainingAmount > 0 ? <p><strong>Restante no dia:</strong> {formatBRL(remainingAmount)}</p> : null}
                </div>
              ) : null}

              {cardEnabled && depositAmount ? (
                <div className="mx-auto mt-5 max-w-sm rounded-[24px] border-2 border-sky-200 bg-sky-50/60 p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">💳 Pagar com cartão de crédito</p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {formatBRL(depositAmount)} em até 12x, na página segura do Mercado Pago. A reserva é confirmada na hora — não precisa enviar comprovante.
                  </p>
                  <button type="button" onClick={payWithCard} disabled={cardBusy} className="mt-3 w-full rounded-2xl bg-sky-600 px-4 py-3.5 text-sm font-semibold text-white shadow hover:bg-sky-700 disabled:opacity-60">
                    {cardBusy ? "Abrindo pagamento…" : "Pagar com cartão"}
                  </button>
                  {cardError ? <p className="mt-2 text-xs text-red-700">{cardError}</p> : null}
                  {pixPayload ? <p className="mt-3 text-xs text-slate-500">ou pague pelo Pix abaixo 👇</p> : null}
                </div>
              ) : null}

              {pixPayload ? (
                <div className="mx-auto mt-5 max-w-sm rounded-[24px] border-2 border-emerald-200 bg-emerald-50/50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">{paidInFull ? "1. Pague o valor total pelo Pix" : "1. Pague o sinal pelo Pix"}</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{formatBRL(depositAmount)}</p>
                  {pixQrDataUrl ? <img src={pixQrDataUrl} alt="QR Code Pix" className="mx-auto mt-3 h-48 w-48 rounded-xl bg-white p-2" /> : null}
                  <p className="mt-3 text-xs text-slate-500">Escaneie o QR Code ou use o Pix copia e cola:</p>
                  <div className="mt-2 break-all rounded-xl bg-white p-3 text-left font-mono text-[11px] leading-4 text-slate-600">{pixPayload}</div>
                  <button type="button" onClick={copyPix} className="mt-3 w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">
                    {pixCopied ? "Código copiado! ✓" : "Copiar código Pix"}
                  </button>
                  <p className="mt-3 text-xs text-slate-500">
                    Chave Pix (CNPJ): {formatPixKey(campaign.pix_key)}<br />{campaign.pix_name}
                  </p>
                </div>
              ) : null}

              {whatsappToStudio ? (
                <div className="mx-auto mt-4 max-w-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">2. Envie o comprovante</p>
                  <a href={whatsappToStudio} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex w-full justify-center rounded-2xl bg-emerald-600 px-5 py-3.5 font-semibold text-white shadow hover:bg-emerald-700">
                    Enviar comprovante pelo WhatsApp
                  </a>
                </div>
              ) : null}

              {campaign?.instructions_pdf_url ? (
                <a href={campaign.instructions_pdf_url} target="_blank" rel="noopener noreferrer" className="mx-auto mt-4 flex max-w-sm items-center justify-center gap-2 rounded-2xl border-2 border-[#7a1712]/20 bg-[#fff5f3] px-5 py-3 text-sm font-semibold text-[#7a1712] hover:bg-[#ffece8]">
                  📄 Baixar instruções para o ensaio (PDF)
                </a>
              ) : null}
              <p className="mx-auto mt-5 max-w-sm text-xs leading-5 text-slate-500">
                Obrigado, {form.name.trim().split(" ")[0]}! Assim que eu conferir o pagamento, sua reserva fica confirmada.
                {payUntil
                  ? ` Pague até ${payUntil.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} para garantir o seu horário. Sem o pagamento, o horário pode ser liberado para outra pessoa.`
                  : " Sem o pagamento, o horário pode ser liberado para outra pessoa."}
              </p>
            </div>
          ) : null}

          {loadState === "ready" && status !== "done" && !lead ? (
            <form onSubmit={handleLeadSubmit} className="mx-auto max-w-md space-y-5 py-2" noValidate>
              <div className="text-center">
                <p className="text-3xl">{themeEmoji(campaign?.title)}</p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">Veja os pacotes e os horários livres</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Antes, me conte quem é você. Leva 10 segundos.</p>
              </div>
              <label className="block">
                <span className="text-sm font-medium">Nome completo <span className="text-[#b3261e]">*</span></span>
                <input className={`${inputClass} mt-1.5`} value={leadForm.name} onChange={(event) => setLeadForm((current) => ({ ...current, name: event.target.value }))} autoComplete="name" placeholder="Nome e sobrenome" />
              </label>
              <label className="block">
                <span className="text-sm font-medium">WhatsApp <span className="text-[#b3261e]">*</span></span>
                <input className={`${inputClass} mt-1.5`} value={leadForm.whatsapp} onChange={(event) => setLeadForm((current) => ({ ...current, whatsapp: formatPhoneInput(event.target.value) }))} inputMode="tel" autoComplete="tel" placeholder="(48) 99999-9999" />
              </label>
              <input tabIndex={-1} autoComplete="off" value={leadForm.website} onChange={(event) => setLeadForm((current) => ({ ...current, website: event.target.value }))} className="absolute left-[-9999px] h-0 w-0 opacity-0" aria-hidden="true" />
              {leadError ? <p className="rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{leadError}</p> : null}
              <button type="submit" disabled={leadBusy} className="w-full rounded-2xl bg-[#7a1712] px-5 py-3.5 font-semibold text-white shadow hover:bg-[#5c0f0b] disabled:opacity-60">{leadBusy ? "Abrindo…" : "Ver pacotes e horários"}</button>
              <p className="text-center text-xs leading-5 text-slate-500">
                Seus dados ficam só com o estúdio, para falar sobre o seu ensaio. Ao continuar, você concorda com a{" "}
                <a href="/privacidade" target="_blank" rel="noreferrer" className="underline">Política de Privacidade</a>.
              </p>
            </form>
          ) : null}

          {loadState === "ready" && status !== "done" && lead ? (
            <form onSubmit={handleSubmit} className="space-y-8" noValidate>
              {promoActive ? (
                <div className="rounded-3xl bg-black px-5 py-4 text-center text-white shadow-lg">
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Só hoje • 27/11</p>
                  <p className="mt-1 text-xl font-bold">🖤 Black Friday do Ensaio de Natal</p>
                  <p className="mt-1 text-sm text-white/85">
                    <strong>+{promo.bonus_photos || 5} fotos de presente</strong> em qualquer pacote e <strong>{promo.extra_photo_discount || 30}% de desconto</strong> na foto extra.
                  </p>
                </div>
              ) : promoCode && promo ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
                  A promoção Black Friday vale só no dia <strong>27/11</strong>. Os valores abaixo são os normais.
                </div>
              ) : null}
              {campaign?.instructions_pdf_url ? (
                <a href={campaign.instructions_pdf_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-2xl border border-[#7a1712]/20 bg-[#fff5f3] px-4 py-3 text-sm font-semibold text-[#7a1712] hover:bg-[#ffece8]">
                  📄 Ver instruções do ensaio (PDF)
                </a>
              ) : null}
              <section className="space-y-4">
                <StepTitle number="1">Escolha o pacote</StepTitle>
                <div className="grid gap-3 sm:grid-cols-3">
                  {packages.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setPackageName(item.name)}
                      className={`rounded-2xl border-2 p-4 text-left transition ${
                        packageName === item.name ? "border-[#7a1712] bg-[#fff5f3]" : "border-slate-200 hover:border-[#c2483d]"
                      }`}
                    >
                      {promoActive ? (
                        <>
                          <p className="text-2xl font-bold text-[#7a1712]">{Number(item.photos) + Number(promo.bonus_photos || 5)}</p>
                          <p className="text-sm text-slate-500">fotos tratadas</p>
                          <p className="mt-1 inline-block rounded-full bg-black px-2 py-0.5 text-[11px] font-bold text-white">🖤 +{promo.bonus_photos || 5} de presente</p>
                        </>
                      ) : (
                        <>
                          <p className="text-2xl font-bold text-[#7a1712]">{item.photos}</p>
                          <p className="text-sm text-slate-500">fotos tratadas</p>
                        </>
                      )}
                      <p className="mt-3 text-lg font-semibold text-slate-900">{formatBRL(item.price)}</p>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  Ensaio de {slotMinutes} minutos. Reserva confirmada com sinal de {Number(campaign?.deposit_percent || 50)}% via Pix{allowFullPayment ? " (ou o valor total, se preferir)" : ""}.
                  {Number(campaign?.extra_photo_price)
                    ? promoActive
                      ? ` Fotos extras na Black Friday: ${formatBRL(Math.round(Number(campaign.extra_photo_price) * (100 - Number(promo.extra_photo_discount || 30))) / 100)} cada (de ${formatBRL(campaign.extra_photo_price)}, ${promo.extra_photo_discount || 30}% off).`
                      : ` Fotos extras: ${formatBRL(campaign.extra_photo_price)} cada.`
                    : ""}
                </p>
                {extraPersonPrice > 0 && maxExtraPeople > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
                    <div>
                      <p className="font-medium text-slate-900">Pessoas extras</p>
                      <p className="text-xs text-slate-500">O ensaio já inclui a família: pai, mãe e filhos.</p>
                      <p className="text-xs text-slate-500">Vai trazer avós, tios, padrinhos ou outra pessoa? {formatBRL(extraPersonPrice)} por pessoa a mais (até {maxExtraPeople}). Ex.: avô e avó = 2 pessoas extras.</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" aria-label="Menos uma pessoa" disabled={extraPeople <= 0} onClick={() => setExtraPeople((n) => Math.max(0, n - 1))} className="h-10 w-10 rounded-full border-2 border-slate-200 text-xl font-semibold text-[#7a1712] disabled:opacity-40">−</button>
                      <span className="w-6 text-center text-xl font-bold">{extraPeople}</span>
                      <button type="button" aria-label="Mais uma pessoa" disabled={extraPeople >= maxExtraPeople} onClick={() => setExtraPeople((n) => Math.min(maxExtraPeople, n + 1))} className="h-10 w-10 rounded-full border-2 border-slate-200 text-xl font-semibold text-[#7a1712] disabled:opacity-40">+</button>
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="space-y-4">
                <StepTitle number="2">Escolha o dia</StepTitle>
                {days.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Os horários ainda não foram abertos. Volte em breve! {themeEmoji(campaign?.title)}</p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {days.map((day) => (
                      <button
                        key={day.key}
                        type="button"
                        disabled={day.free === 0}
                        onClick={() => {
                          setDayKey(day.key);
                          setSlotId("");
                        }}
                        className={`min-w-[76px] shrink-0 rounded-2xl border-2 px-3 py-2 text-center transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          dayKey === day.key ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-200 bg-white hover:border-[#c2483d]"
                        }`}
                      >
                        <span className="block text-[11px] uppercase tracking-wide opacity-80">{weekdayLabel(day.key, "short").replace(".", "")}</span>
                        <span className="block text-base font-semibold">{dayMonthLabel(day.key)}</span>
                        <span className="block text-[10px] opacity-70">{day.blocked ? "indisponível" : day.free ? `${day.free} livre${day.free > 1 ? "s" : ""}` : "lotado"}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {selectedDay ? (
                <section className="space-y-4">
                  <StepTitle number="3">Escolha o horário</StepTitle>
                  <p className="text-sm text-slate-500">{fullDateLabel(selectedDay.key)}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {selectedDay.slots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={slot.status !== "livre"}
                        onClick={() => setSlotId(slot.id)}
                        className={`rounded-xl border-2 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-300 disabled:line-through ${
                          slotId === slot.id ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-200 hover:border-[#c2483d]"
                        }`}
                      >
                        {localTime(slot.starts_at)}
                      </button>
                    ))}
                  </div>
                  {selectedSlot && selectedPackage ? (
                    <button
                      type="button"
                      disabled={!nextSlot}
                      onClick={() => setDoubleSession((value) => !value)}
                      className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${isDouble ? "border-[#7a1712] bg-[#fff5f3]" : "border-slate-200 hover:border-[#c2483d]"}`}
                    >
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-xs font-bold ${isDouble ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-300"}`}>{isDouble ? "✓" : ""}</span>
                      <span className="text-sm leading-6">
                        <span className="block font-semibold text-slate-900">⏱️ Quero o ensaio especial de 1 hora</span>
                        {nextSlot ? (
                          <span className="block text-slate-600">
                            Reserva 2 horários seguidos ({localTime(selectedSlot.starts_at)} às {addMinutesToTime(localTime(selectedSlot.starts_at), slotMinutes * 2)}) e você recebe o dobro de fotos: <strong>{Number(selectedPackage.photos || 0) * 2} fotos tratadas</strong> por {formatBRL(Number(selectedPackage.price || 0) * 2)}.
                          </span>
                        ) : (
                          <span className="block text-slate-500">Indisponível neste horário: o horário seguinte já está ocupado. Escolha outro horário para o ensaio de 1 hora.</span>
                        )}
                      </span>
                    </button>
                  ) : null}
                </section>
              ) : null}

              <section className="space-y-4">
                <StepTitle number={selectedDay ? "4" : "3"}>Seus dados</StepTitle>
                <label className="block">
                  <span className="text-sm font-medium">Nome e sobrenome <span className="text-[#b3261e]">*</span></span>
                  <input className={`${inputClass} mt-1.5`} value={form.name} onChange={update("name")} autoComplete="name" placeholder="Nome e sobrenome" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-medium">WhatsApp <span className="text-[#b3261e]">*</span></span>
                    <input className={`${inputClass} mt-1.5`} value={form.whatsapp} onChange={update("whatsapp")} inputMode="tel" autoComplete="tel" placeholder="(48) 99999-9999" />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium">E-mail <span className="text-[#b3261e]">*</span></span>
                    <input className={`${inputClass} mt-1.5`} value={form.email} onChange={update("email")} type="email" autoComplete="email" placeholder="seuemail@exemplo.com" />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium">CPF <span className="text-[#b3261e]">*</span></span>
                    <input className={`${inputClass} mt-1.5`} value={form.cpf} onChange={update("cpf")} inputMode="numeric" placeholder="000.000.000-00" />
                    <span className="mt-1 block text-xs text-slate-500">Usado só no contrato do ensaio.</span>
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium">Data de nascimento <span className="text-[#b3261e]">*</span></span>
                    <input className={`${inputClass} mt-1.5`} type="date" max={new Date().toISOString().slice(0, 10)} value={form.birth_date} onChange={update("birth_date")} autoComplete="bday" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-sm font-medium">Alguém te indicou?</span>
                  <span className="block text-xs text-slate-500">Escreva o código de indicação ou o nome de quem indicou. Quem indica ganha um presente do estúdio. 🎁</span>
                  <input className={`${inputClass} mt-1.5`} value={form.referral} onChange={update("referral")} maxLength={80} placeholder="Ex.: MARIA7K2 ou Maria Silva" />
                  {referralFromLink ? <span className="mt-1 block text-xs text-emerald-700">Você chegou pelo link de indicação. Obrigado!</span> : null}
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Observações</span>
                  <span className="block text-xs text-slate-500">Quantas pessoas, crianças, pets, alguma ideia especial…</span>
                  <textarea className={`${inputClass} mt-1.5 min-h-[90px]`} value={form.notes} onChange={update("notes")} maxLength={1000} />
                </label>
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={update("website")} className="absolute left-[-9999px] h-0 w-0 opacity-0" aria-hidden="true" />
              </section>

              {selectedPackage && selectedSlot ? (
                <div className="rounded-2xl border border-[#f1d3cf] bg-[#fff8f6] p-4 text-sm leading-6 text-slate-700">
                  <p className="font-semibold text-[#7a1712]">Resumo</p>
                  <p>{fullDateLabel(selectedDay.key)} • {localTime(selectedSlot.starts_at)} às {addMinutesToTime(localTime(selectedSlot.starts_at), sessionMinutes)}{isDouble ? " (ensaio de 1 hora)" : ""}</p>
                  <p>{packagePhotos + (promoActive && selectedPackage ? Number(promo.bonus_photos || 5) * (isDouble ? 2 : 1) : 0)} fotos tratadas{promoActive ? " (com o presente da Black Friday)" : ""} • {formatBRL(packagePrice)}</p>
                  {extraPeople > 0 ? <p>{extraPeople} pessoa{extraPeople > 1 ? "s" : ""} extra{extraPeople > 1 ? "s" : ""} • {formatBRL(extraPeople * extraPersonPrice)}</p> : null}
                  <p className="mt-1 font-semibold text-slate-900">Total: {formatBRL(previewTotal)}</p>
                </div>
              ) : null}

              {selectedPackage && allowFullPayment ? (
                <section className="space-y-2">
                  <p className="text-sm font-medium">Como prefere pagar?</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      ["sinal", `Sinal de ${Number(campaign?.deposit_percent || 50)}%`, formatBRL(previewDeposit), "o restante no dia do ensaio"],
                      ["total", "Valor total", formatBRL(previewTotal), "já fica tudo pago"],
                    ].map(([value, label, amount, hint]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPaymentChoice(value)}
                        className={`rounded-2xl border-2 p-3 text-left transition ${paymentChoice === value ? "border-[#7a1712] bg-[#fff5f3]" : "border-slate-200 hover:border-[#c2483d]"}`}
                      >
                        <p className="text-sm font-semibold text-slate-900">{label}</p>
                        <p className="text-lg font-bold text-[#7a1712]">{amount}</p>
                        <p className="text-xs text-slate-500">{hint}</p>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <LegalConsent privacy={consent.privacy} marketing={consent.marketing} onChange={(change) => setConsent((current) => ({ ...current, ...change }))} />

              {errorMessage ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p> : null}

              <button
                type="submit"
                disabled={status === "sending"}
                className="w-full rounded-2xl bg-[#7a1712] px-5 py-4 text-base font-semibold text-white shadow-lg transition hover:bg-[#5c0f0b] disabled:opacity-60"
              >
                {status === "sending" ? "Reservando…" : "Reservar meu horário"}
              </button>
              <p className="text-center text-xs text-slate-400">Seus dados são usados apenas para este agendamento.</p>
            </form>
          ) : null}
        </div>
      </main>
    </div>
  );
}
