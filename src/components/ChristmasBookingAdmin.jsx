import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, BadgeCheck, CalendarClock, CalendarPlus, Clock3, Copy, ExternalLink, FileText, FileUp, Pencil, Plus, RefreshCw, RotateCcw, Save, Send, Trash2, Undo2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/supabase";
import {
  BOOKING_CAMPAIGN_ID,
  campaignStats,
  getCampaignId,
  pickCurrentCampaign,
  setCampaignId,
  addMinutesToTime,
  buildSlotTimes,
  capitalize,
  dayMonthLabel,
  formatBRL,
  fullDateLabel,
  groupSlotsByDay,
  localDateKey,
  localTime,
  weekdayLabel,
  fetchAllRows,
  themeEmoji,
  bookingTotal,
} from "@/lib/bookings";
import { buildWhatsAppLink, buildWhatsAppShareLink } from "@/utils/whatsappMessages";
import { buildPixPayload } from "@/lib/pix";
import { openExternal } from "@/lib/openExternal";
import { PAY_PUBLIC_BASE } from "@/lib/payments";
import BookingLeadsPanel from "@/components/BookingLeadsPanel";
import RealizedCampaigns from "@/components/RealizedCampaigns";
import { paymentDeadline } from "@/components/OverdueBookingsAlert";
import { PHOTOGRAPHER_OPTIONS, photographerLabel } from "@/lib/team";

export const CHRISTMAS_PUBLIC_URL = "https://orcamento.emersonhonoratoretratos.com.br/ensaio";
const PDF_BUCKET = "ensaios";


const WEEKDAYS = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];

export default function ChristmasBookingAdmin({ onBookingsLoaded, onBookingCanceled, onBookingUpdated }) {
  const [campaign, setCampaign] = useState(null);
  // várias campanhas: cada uma com os próprios horários e reservas
  const [campaignId, setSelectedCampaignId] = useState(null);
  const [campaignList, setCampaignList] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [state, setState] = useState("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pixForm, setPixForm] = useState(null);
  const [infoForm, setInfoForm] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [generator, setGenerator] = useState({
    startDate: "2026-11-01",
    endDate: "2026-12-23",
    weekdays: [6],
    startTime: "09:00",
    endTime: "18:00",
    breakStart: "12:00",
    breakEnd: "13:30",
  });

  const load = useCallback(async () => {
    const listRes = await supabase.from("booking_campaigns").select("id, title, status, active, start_date, end_date, created_at, launched_at, finished_at").order("created_at", { ascending: false });
    const list = listRes.error ? [] : listRes.data || [];
    setCampaignList(list);
    const id = campaignId && list.some((item) => item.id === campaignId) ? campaignId : pickCurrentCampaign(list)?.id || BOOKING_CAMPAIGN_ID;
    if (id !== campaignId) setSelectedCampaignId(id);
    const [campaignRes, slotRes, bookingRes] = await Promise.all([
      supabase.from("booking_campaigns").select("*").eq("id", id).maybeSingle(),
      fetchAllRows(() => supabase.from("booking_slots").select("id, starts_at, status").eq("campaign_id", id).order("starts_at")),
      fetchAllRows(() => supabase.from("bookings").select("*").eq("campaign_id", id).order("starts_at")),
    ]);
    const missing = [campaignRes, slotRes, bookingRes].some((res) => res.error && /could not find|does not exist|PGRST205|42P01/i.test(`${res.error.code} ${res.error.message}`));
    if (missing) {
      setState("missing");
      return;
    }
    if (campaignRes.error || slotRes.error || bookingRes.error) {
      setState("error");
      return;
    }
    setCampaign(campaignRes.data);
    setSlots(slotRes.data || []);
    setBookings(bookingRes.data || []);
    setState("ready");
    onBookingsLoaded?.(bookingRes.data || [], campaignRes.data);
  }, [onBookingsLoaded, campaignId]);

  // datas do gerador de horários seguem as datas da campanha escolhida
  const campaignKey = campaign?.id;
  useEffect(() => {
    if (!campaign?.start_date || !campaign?.end_date) return;
    setGenerator((current) => ({ ...current, startDate: campaign.start_date, endDate: campaign.end_date }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando troca de campanha
  }, [campaignKey]);

  useEffect(() => {
    // carrega ao abrir a aba
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const cid = campaign?.id || campaignId || getCampaignId();
  const status = campaign?.status || (campaign?.active ? "no_ar" : "rascunho");
  const otherLive = campaignList.find((item) => item.id !== cid && (item.status === "no_ar" || item.active));

  // Lançar: esta vai para o ar (página /ensaio) e a que estava no ar vai para "Realizados"
  async function launchCampaign() {
    if (!campaign) return;
    const warn = otherLive ? `\n\n"${otherLive.title}" sai do ar e vai para Realizados, com todos os números.` : "";
    if (!window.confirm(`Lançar "${campaign.title}"? A página de reservas passa a mostrar esta campanha.${warn}`)) return;
    setBusy(true);
    const nowIso = new Date().toISOString();
    const { error: oldError } = await supabase
      .from("booking_campaigns")
      .update({ status: "realizada", active: false, finished_at: nowIso })
      .neq("id", campaign.id)
      .or("status.eq.no_ar,active.eq.true");
    const { error } = oldError ? { error: oldError } : await supabase.from("booking_campaigns").update({ status: "no_ar", active: true, launched_at: nowIso }).eq("id", campaign.id);
    setBusy(false);
    if (error) {
      setMessage(`Não consegui lançar: ${error.message}`);
      return;
    }
    setCampaignId(campaign.id);
    setMessage(`🚀 "${campaign.title}" está no ar! Divulgue o link.`);
    load();
  }

  async function finishCampaign() {
    if (!campaign || !window.confirm(`Encerrar "${campaign.title}"? Sai do ar e vai para Realizados, com todos os números.`)) return;
    setBusy(true);
    const { error } = await supabase.from("booking_campaigns").update({ status: "realizada", active: false, finished_at: new Date().toISOString() }).eq("id", campaign.id);
    setBusy(false);
    setMessage(error ? `Erro: ${error.message}` : `"${campaign.title}" foi para Realizados.`);
    if (!error) setSelectedCampaignId(null);
    load();
  }

  // Nova campanha: copia valores, Pix e configurações da campanha aberta, sem horários nem reservas
  async function createCampaign() {
    const title = window.prompt("Nome da nova campanha (ex.: Ensaios de Dia das Mães 2027):", "");
    if (!title || !title.trim()) return;
    const slug = title.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "campanha";
    const id = `${slug}-${Date.now().toString(36).slice(-4)}`;
    const base = campaign || {};
    setBusy(true);
    const { error } = await supabase.from("booking_campaigns").insert({
      id,
      title: title.trim(),
      subtitle: base.subtitle || "Escolha o seu pacote e reserve o melhor horário.",
      active: false,
      status: "rascunho",
      studio_whatsapp: base.studio_whatsapp || null,
      location: base.location || null,
      packages: Array.isArray(base.packages) ? base.packages : [],
      extra_photo_price: base.extra_photo_price ?? 0,
      extra_person_price: base.extra_person_price ?? 0,
      max_extra_people: base.max_extra_people ?? 5,
      allow_full_payment: base.allow_full_payment !== false,
      payment_hold_hours: base.payment_hold_hours ?? 24,
      slot_minutes: base.slot_minutes || 30,
      pix_key: base.pix_key || null,
      pix_name: base.pix_name || null,
      pix_city: base.pix_city || null,
      deposit_percent: base.deposit_percent ?? 50,
    });
    setBusy(false);
    if (error) {
      setMessage(`Não consegui criar: ${error.message}`);
      return;
    }
    setSelectedCampaignId(id);
    setMessage(`Campanha "${title.trim()}" criada. Ajuste os dados, crie os horários e toque em Lançar campanha.`);
  }

  const bookingBySlot = useMemo(() => {
    const map = new Map();
    bookings.filter((booking) => booking.status !== "cancelado").forEach((booking) => {
      map.set(booking.slot_id, booking);
      if (booking.is_double && booking.second_slot_id) map.set(booking.second_slot_id, { ...booking, isContinuation: true });
    });
    return map;
  }, [bookings]);

  const days = useMemo(() => Array.from(groupSlotsByDay(slots).entries()), [slots]);
  // hoje e os próximos dias na lista; os que já passaram ficam no histórico (mais recente primeiro)
  const todayKey = localDateKey(new Date());
  const upcomingDays = useMemo(() => days.filter(([dayKey]) => dayKey >= todayKey), [days, todayKey]);
  const pastDays = useMemo(() => days.filter(([dayKey]) => dayKey < todayKey).reverse(), [days, todayKey]);
  const [showHistory, setShowHistory] = useState(false);
  const totals = useMemo(() => {
    const confirmed = bookings.filter((booking) => booking.status === "confirmado");
    const awaiting = bookings.filter((booking) => booking.status === "aguardando_sinal");
    return {
      free: slots.filter((slot) => slot.status === "livre").length,
      booked: confirmed.length,
      awaiting: awaiting.length,
      revenue: confirmed.reduce((sum, booking) => sum + bookingTotal(booking), 0),
      deposits: confirmed.reduce((sum, booking) => sum + Number(booking.deposit_amount || 0), 0),
    };
  }, [slots, bookings]);

  const previewCount = useMemo(
    () => buildSlotTimes({ ...generator, slotMinutes: campaign?.slot_minutes || 30 }).length,
    [generator, campaign],
  );

  async function generateSlots() {
    const times = buildSlotTimes({ ...generator, slotMinutes: campaign?.slot_minutes || 30 });
    if (!times.length) {
      setMessage("Nenhum horário gerado. Confira os dias da semana e os horários.");
      return;
    }
    setBusy(true);
    setMessage("");
    const rows = times.map((startsAt) => ({ campaign_id: cid, starts_at: startsAt }));
    let created = 0;
    for (let index = 0; index < rows.length; index += 300) {
      const chunk = rows.slice(index, index + 300);
      const { data, error } = await supabase
        .from("booking_slots")
        .upsert(chunk, { onConflict: "campaign_id,starts_at", ignoreDuplicates: true })
        .select("id");
      if (error) {
        setBusy(false);
        setMessage(`Erro ao criar horários: ${error.message}`);
        return;
      }
      created += data?.length || 0;
    }
    setBusy(false);
    setMessage(`${created} horário(s) novo(s) criado(s). Os que já existiam foram mantidos.`);
    load();
  }

  async function setSlotStatus(slot, status) {
    setBusy(true);
    await supabase.from("booking_slots").update({ status }).eq("id", slot.id);
    setBusy(false);
    load();
  }

  async function removeFreeSlotsOfDay(daySlots) {
    const ids = daySlots.filter((slot) => slot.status !== "reservado").map((slot) => slot.id);
    if (!ids.length) return;
    if (!window.confirm(`Remover ${ids.length} horário(s) livre(s)/bloqueado(s) deste dia? Reservas não são afetadas.`)) return;
    setBusy(true);
    await supabase.from("booking_slots").delete().in("id", ids);
    setBusy(false);
    load();
  }

  async function cancelBooking(booking) {
    if (!window.confirm(`Cancelar a reserva de ${booking.name}? O horário volta a ficar livre.`)) return;
    setBusy(true);
    await supabase.from("bookings").update({ status: "cancelado" }).eq("id", booking.id);
    await supabase.from("booking_slots").update({ status: "livre" }).in("id", [booking.slot_id, booking.is_double ? booking.second_slot_id : null].filter(Boolean));
    setBusy(false);
    onBookingCanceled?.(booking);
    load();
  }

  // Ensaio de 30 min -> 1 hora: reserva o horário seguinte, dobra fotos e pacote e prepara a cobrança da diferença
  const [upgradeNotice, setUpgradeNotice] = useState(null);

  function nextSlotOf(booking) {
    const minutes = Number(campaign?.slot_minutes || 30);
    const target = new Date(booking.starts_at).getTime() + minutes * 60000;
    return slots.find((slot) => new Date(slot.starts_at).getTime() === target) || null;
  }

  function upgradeMessage(booking, extra, cardUrl = "") {
    const first = String(booking.name || "").trim().split(" ")[0];
    const minutes = Number(campaign?.slot_minutes || 30);
    const start = localTime(booking.starts_at);
    const lines = [
      `Olá, ${first}! Seu ensaio (${campaign?.title || "ensaio"}) passou para o *ensaio especial de 1 hora* ${themeEmoji(campaign?.title)}`,
      "",
      `📅 *Data:* ${fullDateLabel(localDateKey(booking.starts_at))}`,
      `⏰ *Horário:* ${start} às ${addMinutesToTime(start, minutes * 2)}`,
      `📸 *Fotos tratadas:* ${booking.package_photos}`,
      `💵 *Novo total:* ${formatBRL(bookingTotal(booking))}`,
    ];
    if (booking.status === "aguardando_sinal") {
      lines.push(`💰 *${booking.payment_choice === "total" ? "Valor para confirmar" : "Sinal para confirmar"}:* ${formatBRL(booking.deposit_amount)}`);
      const pix = pixFor(booking);
      if (pix) lines.push("", "Pix copia e cola (já com o valor):", pix, "", "Depois de pagar, me envie o comprovante por aqui. 🙏");
      if (cardUrl) lines.push("", `💳 Prefere cartão de crédito (até 12x)? Pague por aqui e a reserva é confirmada na hora: ${cardUrl}`);
    } else if (extra > 0) {
      lines.push(`➕ *Valor adicional:* ${formatBRL(extra)}`);
      const pix = campaign?.pix_key
        ? buildPixPayload({ key: campaign.pix_key, name: campaign.pix_name || "Emerson Honorato Retratos", city: campaign.pix_city || "Sideropolis", amount: extra, txid: `NATAL1H${String(booking.id).replace(/-/g, "").slice(0, 10)}` })
        : "";
      if (pix) lines.push("", "Se preferir já acertar, Pix copia e cola do valor adicional:", pix);
      if (cardUrl) lines.push("", `💳 Ou no cartão de crédito (até 12x): ${cardUrl}`);
      lines.push("", pix || cardUrl ? "Se preferir, também pode pagar no dia do ensaio. 🙏" : "O valor adicional pode ser pago no dia do ensaio. 🙏");
    }
    return lines.join("\n");
  }

  async function upgradeToDouble(booking) {
    const next = nextSlotOf(booking);
    if (!next) return setMessage("Não existe horário criado logo depois deste para formar 1 hora.");
    if (next.status === "reservado") return setMessage(`O horário das ${localTime(next.starts_at)} já está reservado por outra pessoa.`);
    const minutes = Number(campaign?.slot_minutes || 30);
    const pkg = (Array.isArray(campaign?.packages) ? campaign.packages : []).find((item) => item.name === booking.package_name);
    const basePrice = Number(pkg?.price ?? booking.package_price ?? 0);
    const basePhotos = Number(pkg?.photos ?? booking.package_photos ?? 0);
    const newTotal = basePrice * 2 + Number(booking.extra_people_amount || 0);
    const extra = Math.round((newTotal - bookingTotal(booking)) * 100) / 100;
    const start = localTime(booking.starts_at);
    if (!window.confirm(
      `Transformar o ensaio de ${booking.name} em 1 hora?\n\n` +
      `Horário: ${start} às ${addMinutesToTime(start, minutes * 2)}${next.status === "bloqueado" ? " (o horário das " + localTime(next.starts_at) + " estava bloqueado e será usado)" : ""}\n` +
      `Fotos tratadas: ${basePhotos * 2}\nNovo total: ${formatBRL(newTotal)}\nDiferença a cobrar: ${formatBRL(extra)}`,
    )) return;
    setBusy(true);
    setMessage("");
    const { data, error } = await supabase.rpc("admin_make_double", { p_booking_id: booking.id });
    setBusy(false);
    if (error) return setMessage(`Não foi possível transformar em 1 hora: ${error.message}`);
    const updated = { ...booking, ...(data?.booking || {}) };
    const extraValue = Number(data?.extra ?? extra);
    // Link de pagamento com cartão (Mercado Pago): novo sinal ou valor adicional
    let cardUrl = "";
    const cardRes = updated.status === "aguardando_sinal"
      ? await supabase.rpc("booking_card_checkout", { p_booking_id: updated.id })
      : extraValue >= 1
        ? await supabase.rpc("admin_booking_extra_charge", { p_booking_id: updated.id, p_amount: extraValue })
        : { data: null };
    if (!cardRes.error && cardRes.data?.slug) cardUrl = `${PAY_PUBLIC_BASE}${cardRes.data.slug}`;
    setUpgradeNotice({ booking: updated, extra: extraValue, cardUrl });
    onBookingUpdated?.(updated, campaign);
    load();
  }

  // Troca de data/horário a pedido do cliente
  const [moveFor, setMoveFor] = useState(null);
  const [moveNotice, setMoveNotice] = useState(null);

  const moveOptions = useMemo(() => {
    if (!moveFor) return [];
    const minutes = Number(campaign?.slot_minutes || 30);
    const own = new Set([moveFor.slot_id, moveFor.is_double ? moveFor.second_slot_id : null].filter(Boolean));
    const byTime = new Map(slots.map((slot) => [new Date(slot.starts_at).getTime(), slot]));
    const now = Date.now();
    const usable = (slot) => slot && (slot.status === "livre" || own.has(slot.id));
    const free = slots.filter((slot) => {
      if (slot.id === moveFor.slot_id) return false;
      if (new Date(slot.starts_at).getTime() < now) return false;
      if (!usable(slot)) return false;
      if (moveFor.is_double) return usable(byTime.get(new Date(slot.starts_at).getTime() + minutes * 60000));
      return true;
    });
    const days = new Map();
    free.forEach((slot) => {
      const key = localDateKey(slot.starts_at);
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(slot);
    });
    return [...days.entries()];
  }, [moveFor, slots, campaign]);

  function moveMessage(booking) {
    const first = String(booking.name || "").trim().split(" ")[0];
    const minutes = Number(campaign?.slot_minutes || 30) * (booking.is_double ? 2 : 1);
    const start = localTime(booking.starts_at);
    return [
      `Olá, ${first}! Tudo certo, seu ensaio (${campaign?.title || "ensaio"}) foi remarcado ${themeEmoji(campaign?.title)}`,
      "",
      `📅 *Nova data:* ${fullDateLabel(localDateKey(booking.starts_at))}`,
      `⏰ *Novo horário:* ${start} às ${addMinutesToTime(start, minutes)}`,
      campaign?.location ? `📍 *Local:* ${campaign.location}` : "",
      "",
      "Qualquer dúvida, é só me chamar por aqui. Até lá! 📸",
    ].filter((line, index, list) => line !== "" || list[index - 1] !== "").join("\n");
  }

  async function moveBooking(booking, slot) {
    const minutes = Number(campaign?.slot_minutes || 30) * (booking.is_double ? 2 : 1);
    const from = `${fullDateLabel(localDateKey(booking.starts_at))} às ${localTime(booking.starts_at)}`;
    const to = `${fullDateLabel(localDateKey(slot.starts_at))} às ${localTime(slot.starts_at)} (até ${addMinutesToTime(localTime(slot.starts_at), minutes)})`;
    if (!window.confirm(`Remarcar o ensaio de ${booking.name}?\n\nDe: ${from}\nPara: ${to}\n\nO horário antigo fica livre para outra pessoa.`)) return;
    setBusy(true);
    setMessage("");
    const { data, error } = await supabase.rpc("admin_move_booking", { p_booking_id: booking.id, p_slot_id: slot.id });
    setBusy(false);
    if (error) {
      const missing = /admin_move_booking|PGRST202|does not exist/i.test(`${error.code} ${error.message}`);
      return setMessage(missing ? "Falta atualizar o banco para remarcar (arquivo supabase/natal-remarcar.sql)." : `Não foi possível remarcar: ${error.message}`);
    }
    const updated = { ...booking, ...(data?.booking || {}) };
    setMoveFor(null);
    setMoveNotice(updated);
    onBookingUpdated?.(updated, campaign, { moved: true });
    load();
  }

  async function markDepositReceived(booking) {
    if (!window.confirm(`Confirmar que o ${booking.payment_choice === "total" ? "pagamento" : "sinal"} de ${formatBRL(booking.deposit_amount)} de ${booking.name} foi recebido?`)) return;
    setBusy(true);
    await supabase.from("bookings").update({ status: "confirmado", paid_at: new Date().toISOString() }).eq("id", booking.id);
    setBusy(false);
    load();
  }

  function pixFor(booking) {
    if (!campaign?.pix_key || !Number(booking.deposit_amount)) return "";
    return buildPixPayload({
      key: campaign.pix_key,
      name: campaign.pix_name || "Emerson Honorato Retratos",
      city: campaign.pix_city || "Sideropolis",
      amount: Number(booking.deposit_amount),
      txid: `NATAL${String(booking.id).replace(/-/g, "").slice(0, 12)}`,
    });
  }

  async function savePix() {
    if (!pixForm) return;
    setBusy(true);
    const { error } = await supabase
      .from("booking_campaigns")
      .update({
        pix_key: pixForm.pix_key.trim(),
        pix_name: pixForm.pix_name.trim(),
        pix_city: pixForm.pix_city.trim(),
        deposit_percent: Math.min(100, Math.max(0, Number(pixForm.deposit_percent || 0))),
      })
      .eq("id", cid);
    setBusy(false);
    setMessage(error ? `Erro ao salvar Pix: ${error.message}` : "Dados do Pix salvos. Valem para as próximas reservas.");
    setPixForm(null);
    load();
  }

  function startEditInfo() {
    setInfoForm({
      title: campaign?.title || "",
      subtitle: campaign?.subtitle || "",
      location: campaign?.location || "",
      studio_whatsapp: campaign?.studio_whatsapp || "",
      slot_minutes: String(campaign?.slot_minutes ?? 30),
      extra_photo_price: String(campaign?.extra_photo_price ?? 0),
      extra_person_price: String(campaign?.extra_person_price ?? 0),
      max_extra_people: String(campaign?.max_extra_people ?? 5),
      allow_full_payment: campaign?.allow_full_payment !== false,
      payment_hold_hours: String(campaign?.payment_hold_hours ?? 24),
      start_date: campaign?.start_date || "",
      end_date: campaign?.end_date || "",
      packages: (Array.isArray(campaign?.packages) ? campaign.packages : []).map((item) => ({
        name: item.name || "",
        photos: String(item.photos ?? ""),
        price: String(item.price ?? ""),
      })),
    });
  }

  function updatePackage(index, field, value) {
    setInfoForm((current) => ({
      ...current,
      packages: current.packages.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  async function saveInfo() {
    if (!infoForm) return;
    const toNumber = (value) => Number(String(value).replace(",", ".")) || 0;
    const packages = infoForm.packages
      .map((item) => ({ photos: toNumber(item.photos), price: toNumber(item.price), name: String(item.name).trim() }))
      .filter((item) => item.price > 0)
      .map((item) => ({ ...item, name: item.name || `${item.photos} fotos` }));
    if (!infoForm.title.trim()) {
      setMessage("Dê um nome ao ensaio.");
      return;
    }
    if (!packages.length) {
      setMessage("Cadastre pelo menos um pacote com valor.");
      return;
    }
    if (new Set(packages.map((item) => item.name.toLowerCase())).size !== packages.length) {
      setMessage("Cada pacote precisa ter um nome diferente.");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("booking_campaigns")
      .update({
        title: infoForm.title.trim(),
        subtitle: infoForm.subtitle.trim(),
        location: infoForm.location.trim(),
        studio_whatsapp: infoForm.studio_whatsapp.replace(/\D/g, ""),
        slot_minutes: Math.max(5, toNumber(infoForm.slot_minutes) || 30),
        extra_photo_price: toNumber(infoForm.extra_photo_price),
        extra_person_price: toNumber(infoForm.extra_person_price),
        max_extra_people: Math.max(0, Math.round(toNumber(infoForm.max_extra_people))),
        allow_full_payment: Boolean(infoForm.allow_full_payment),
        payment_hold_hours: Math.max(0, Math.round(toNumber(infoForm.payment_hold_hours))),
        start_date: infoForm.start_date || null,
        end_date: infoForm.end_date || null,
        packages,
      })
      .eq("id", cid);
    setBusy(false);
    if (error) {
      setMessage(`Erro ao salvar: ${error.message}`);
      return;
    }
    if (infoForm.start_date && infoForm.end_date) {
      setGenerator((current) => ({ ...current, startDate: infoForm.start_date, endDate: infoForm.end_date }));
    }
    setMessage("Dados do ensaio salvos. Os novos valores valem para as próximas reservas.");
    setInfoForm(null);
    load();
  }

  async function uploadPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setMessage("Escolha um arquivo PDF.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage("O PDF pode ter no máximo 10 MB.");
      return;
    }
    setUploading(true);
    const path = `${cid}/instrucoes-${Date.now()}.pdf`;
    const { error } = await supabase.storage.from(PDF_BUCKET).upload(path, file, { contentType: "application/pdf", upsert: true });
    if (error) {
      setUploading(false);
      setMessage(`Erro ao enviar o PDF: ${error.message}`);
      return;
    }
    const { data } = supabase.storage.from(PDF_BUCKET).getPublicUrl(path);
    const oldPath = campaign?.instructions_pdf_path;
    const { error: updateError } = await supabase
      .from("booking_campaigns")
      .update({ instructions_pdf_url: data.publicUrl, instructions_pdf_path: path, instructions_pdf_name: file.name })
      .eq("id", cid);
    if (!updateError && oldPath && oldPath !== path) await supabase.storage.from(PDF_BUCKET).remove([oldPath]);
    setUploading(false);
    setMessage(updateError ? `Erro ao salvar o PDF: ${updateError.message}` : "PDF de instruções enviado. O cliente já consegue baixar na página.");
    load();
  }

  async function removePdf() {
    if (!campaign?.instructions_pdf_url || !window.confirm("Remover o PDF de instruções?")) return;
    setUploading(true);
    if (campaign.instructions_pdf_path) await supabase.storage.from(PDF_BUCKET).remove([campaign.instructions_pdf_path]);
    await supabase
      .from("booking_campaigns")
      .update({ instructions_pdf_url: null, instructions_pdf_path: null, instructions_pdf_name: null })
      .eq("id", cid);
    setUploading(false);
    load();
  }

  async function toggleCampaign() {
    if (!campaign) return;
    setBusy(true);
    await supabase.from("booking_campaigns").update({ active: !campaign.active }).eq("id", campaign.id);
    setBusy(false);
    load();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(CHRISTMAS_PUBLIC_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copie o link:", CHRISTMAS_PUBLIC_URL);
    }
  }

  function shareLink() {
    const text = [
      `${themeEmoji(campaign?.title)} *${campaign?.title || "Ensaios"}* — Emerson Honorato Retratos`,
      "",
      "As vagas estão abertas! Escolha o pacote e o horário direto pelo link:",
      CHRISTMAS_PUBLIC_URL,
      "",
      ...(Array.isArray(campaign?.packages) ? campaign.packages.map((item) => `• ${item.photos} fotos — ${formatBRL(item.price)}`) : []),
      Number(campaign?.extra_photo_price) ? `• Foto extra: ${formatBRL(campaign.extra_photo_price)}` : "",
      Number(campaign?.extra_person_price) ? `• Pessoa extra: ${formatBRL(campaign.extra_person_price)}` : "",
    ].filter((line) => line !== null).join("\n");
    openExternal(buildWhatsAppShareLink(text));
  }

  // Quem fotografa cada ensaio (Emerson, Isabel ou os dois) — aparece na mensagem de confirmação
  async function setPhotographer(list, value) {
    const ids = list.map((booking) => booking.id);
    if (!ids.length) return;
    setBookings((current) => current.map((booking) => (ids.includes(booking.id) ? { ...booking, photographer: value || null } : booking)));
    const { error } = await supabase.from("bookings").update({ photographer: value || null }).in("id", ids);
    if (error) {
      alert(`Não foi possível salvar o fotógrafo: ${error.message}`);
      load();
    }
  }

  // Mensagem de próximos passos (com o pagamento do sinal): abre um painel para revisar/editar antes de mandar
  const [passos, setPassos] = useState(null); // { booking, text, loading }
  const [blackCopied, setBlackCopied] = useState(false);

  function nextStepsMessage(booking, cardUrl = "") {
    const first = String(booking.name).split(" ")[0];
    const date = fullDateLabel(localDateKey(booking.starts_at));
    const awaiting = booking.status === "aguardando_sinal";
    const total = bookingTotal(booking);
    const paid = Number(booking.deposit_amount || 0);
    const remaining = Math.max(0, total - paid);
    const pix = awaiting ? pixFor(booking) : "";
    const deadline = awaiting ? paymentDeadline(booking, campaign) : null;
    const deadlineLabel = deadline ? deadline.toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    const what = booking.payment_choice === "total" ? "o valor total" : "o sinal";
    const lines = [
      awaiting
        ? `Olá, ${first}! Que alegria ter você no ${campaign?.title || "ensaio"} ${themeEmoji(campaign?.title)} Seu horário está *pré-reservado*.`
        : `Olá, ${first}! Seu ensaio (${campaign?.title || "ensaio"}) está *confirmado* ${themeEmoji(campaign?.title)}`,
      "",
      `📅 *Data:* ${date}`,
      `⏰ *Horário:* ${localTime(booking.starts_at)}${booking.is_double ? ` às ${addMinutesToTime(localTime(booking.starts_at), Number(campaign?.slot_minutes || 30) * 2)} (ensaio de 1 hora)` : ""}`,
      ...(booking.photographer ? [`📷 *${booking.photographer === "ambos" ? "Fotógrafos" : booking.photographer === "isabel" ? "Fotógrafa" : "Fotógrafo"}:* ${photographerLabel(booking.photographer, { long: true })}`] : []),
      `📸 *Pacote:* ${booking.package_photos} fotos${Number(booking.extra_people) ? ` + ${booking.extra_people} pessoa(s) extra(s)` : ""} — total ${formatBRL(total)}`,
      booking.promo ? `🖤 *Black Friday:* +5 fotos de presente já incluídas e 30% de desconto na foto extra${Number(campaign?.extra_photo_price) ? ` (${formatBRL(Math.round(Number(campaign.extra_photo_price) * 70) / 100)} cada)` : ""}` : "",
      "",
      "*Próximos passos:*",
    ].filter((line, index, list) => line !== "" || list[index - 1] !== "");
    let step = 1;
    const n = () => `${step++}️⃣`;
    if (awaiting) {
      lines.push(`${n()} *Confirmar a reserva:* pagar ${what} de *${formatBRL(paid)}*${deadlineLabel ? ` até ${deadlineLabel}` : ""}. Depois desse prazo o horário pode ser liberado para outra pessoa.`);
      if (cardUrl) lines.push("", "💳 *Cartão (até 12x)* — confirma na hora, sem precisar de comprovante:", cardUrl);
      if (pix) lines.push("", "💠 *Pix copia e cola* (já com o valor):", pix);
      if (pix) lines.push("", `${n()} Se pagar pelo Pix, me envie o comprovante por aqui. ✅`);
    } else {
      lines.push(`${n()} ✅ ${paid >= total ? "Pagamento completo recebido — está tudo pago!" : `Sinal de ${formatBRL(paid)} recebido.`}`);
    }
    if (campaign?.instructions_pdf_url) lines.push(`${n()} Leia as dicas para o ensaio (roupas, acessórios, o que levar):`, campaign.instructions_pdf_url);
    lines.push(`${n()} No dia, chegue uns 10 minutos antes para ficar tranquila(o) e aproveitar todo o tempo. 😊`);
    if (remaining > 0) lines.push(`${n()} O restante (*${formatBRL(remaining)}*) pode ser pago no dia, no Pix ou no cartão.`);
    lines.push(`${n()} Depois do ensaio você recebe o link para escolher as fotos preferidas. 📸`);
    lines.push("", "Qualquer dúvida, é só responder esta mensagem. Até lá! 🤍");
    return lines.join("\n");
  }

  async function openNextSteps(booking) {
    setPassos({ booking, text: nextStepsMessage(booking), loading: booking.status === "aguardando_sinal" });
    if (booking.status !== "aguardando_sinal" || !Number(booking.deposit_amount)) return setPassos((c) => (c ? { ...c, loading: false } : c));
    // Link do cartão (Mercado Pago), quando o pagamento com cartão está ligado
    let cardUrl = "";
    try {
      const { data: enabled } = await supabase.rpc("card_payments_enabled");
      if (enabled) {
        const { data, error } = await supabase.rpc("booking_card_checkout", { p_booking_id: booking.id });
        if (!error && data?.slug) cardUrl = `${PAY_PUBLIC_BASE}${data.slug}`;
      }
    } catch {
      // sem cartão: a mensagem vai só com Pix
    }
    setPassos((c) => (c && c.booking.id === booking.id ? { ...c, text: nextStepsMessage(booking, cardUrl), loading: false } : c));
  }

  const toggleWeekday = (value) =>
    setGenerator((current) => ({
      ...current,
      weekdays: current.weekdays.includes(value) ? current.weekdays.filter((item) => item !== value) : [...current.weekdays, value],
    }));

  if (state === "loading") return <p className="p-6 text-slate-500">Carregando agenda de ensaios…</p>;
  if (state === "missing") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Falta criar as tabelas da agenda no Supabase (arquivo <code>supabase/natal-2026.sql</code>).
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Não foi possível carregar a agenda de ensaios. <button type="button" className="underline" onClick={load}>Tentar de novo</button>
      </div>
    );
  }

  const preparing = campaignList.filter((item) => item.status !== "realizada");
  const realized = campaignList.filter((item) => item.status === "realizada");
  const statusBadge = { no_ar: ["No ar", "bg-emerald-600 text-white"], rascunho: ["Em preparação", "bg-amber-100 text-amber-800"], realizada: ["Realizada", "bg-slate-200 text-slate-700"] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-slate-200 bg-white p-3">
        <span className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Campanhas</span>
        {preparing.map((item) => {
          const [label, tone] = statusBadge[item.status === "no_ar" || item.active ? "no_ar" : "rascunho"];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedCampaignId(item.id)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-sm ${item.id === cid ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {themeEmoji(item.title)} {item.title}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>{label}</span>
            </button>
          );
        })}
        {status === "realizada" ? (
          <span className="inline-flex items-center gap-2 rounded-2xl border border-slate-900 bg-slate-900 px-3 py-1.5 text-sm text-white">
            {themeEmoji(campaign?.title)} {campaign?.title} <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">Realizada</span>
          </span>
        ) : null}
        <Button variant="outline" size="sm" className="ml-auto rounded-2xl" disabled={busy} onClick={createCampaign}><Plus className="mr-1 h-4 w-4" />Nova campanha</Button>
      </div>

      {status === "rascunho" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-amber-900">“{campaign?.title}” ainda não está no ar</p>
            <p className="text-sm text-amber-800">
              Ajuste os dados, crie os horários e toque em <strong>Lançar campanha</strong>.
              {otherLive ? <> “{otherLive.title}” sai do ar e vai para <strong>Realizados</strong> com todos os números.</> : null}
            </p>
          </div>
          <Button className="rounded-2xl bg-[#7a1712] text-white hover:bg-[#5e110d]" disabled={busy} onClick={launchCampaign}>🚀 Lançar campanha</Button>
        </div>
      ) : null}
      {status === "no_ar" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <span className="font-semibold">● No ar</span>
          <span className="min-w-0 flex-1">{campaign?.launched_at ? `Lançada em ${new Date(campaign.launched_at).toLocaleDateString("pt-BR")}. ` : ""}É esta que aparece no link de reservas.</span>
          <Button variant="outline" size="sm" className="rounded-2xl" disabled={busy} onClick={finishCampaign}>Encerrar e mover para Realizados</Button>
        </div>
      ) : null}
      {status === "realizada" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <span className="min-w-0 flex-1">Campanha realizada{campaign?.finished_at ? ` (encerrada em ${new Date(campaign.finished_at).toLocaleDateString("pt-BR")})` : ""}. Você está vendo o histórico dela.</span>
          <Button variant="outline" size="sm" className="rounded-2xl" onClick={() => setSelectedCampaignId(pickCurrentCampaign(preparing)?.id || null)}>Voltar para a campanha atual</Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-[32px] border border-red-200/70 bg-gradient-to-r from-[#fff4f2] via-white to-[#fff7f0] p-5 shadow-[0_22px_60px_rgba(122,23,18,0.08)]">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full border border-red-200 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1712]">Ensaio temático</span>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${campaign?.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
            {campaign?.active ? "Reservas abertas" : "Reservas fechadas"}
          </span>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">{themeEmoji(campaign?.title)} {campaign?.title || "Ensaio temático"}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {Array.isArray(campaign?.packages) ? campaign.packages.map((item) => `${item.photos} fotos ${formatBRL(item.price)}`).join(" • ") : ""}
              {Number(campaign?.extra_photo_price) ? ` • extra ${formatBRL(campaign.extra_photo_price)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={shareLink}><Send className="mr-2 h-4 w-4" />Divulgar no WhatsApp</Button>
            <Button variant="outline" className="rounded-2xl" onClick={copyLink}><Copy className="mr-2 h-4 w-4" />{copied ? "Copiado!" : "Copiar link"}</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => openExternal(`${window.location.origin}/ensaio`)}><ExternalLink className="mr-2 h-4 w-4" />Ver página</Button>
            {/natal/i.test(campaign?.title || "") && status !== "realizada" ? (
            <Button
              variant="outline"
              className="rounded-2xl border-black text-black"
              title="Link da Black Friday: vale só em 27/11 (+5 fotos por pacote e 30% off na foto extra)"
              onClick={async () => {
                const url = `${CHRISTMAS_PUBLIC_URL}?promo=BLACK`;
                try { await navigator.clipboard.writeText(url); setBlackCopied(true); setTimeout(() => setBlackCopied(false), 2500); } catch { window.prompt("Copie o link da Black Friday:", url); }
              }}
            >
              🖤 {blackCopied ? "Copiado!" : "Link Black Friday (27/11)"}
            </Button>
            ) : null}
            {status === "no_ar" ? (
              <Button variant="outline" className="rounded-2xl" disabled={busy} onClick={toggleCampaign}>{campaign?.active ? "Fechar reservas" : "Abrir reservas"}</Button>
            ) : null}
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            ["Livres", totals.free],
            ["Aguardando sinal", totals.awaiting],
            ["Confirmados", totals.booked],
            ["Recebido via Pix", formatBRL(totals.deposits)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white bg-white/80 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {message ? <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{message}</p> : null}

      <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold">Dados do ensaio</h3>
              <p className="text-sm text-slate-500">Nome, valores e regras desta campanha. Para um ensaio novo, use <strong>Nova campanha</strong> lá em cima.</p>
            </div>
            {!infoForm ? (
              <Button variant="outline" size="sm" className="rounded-xl" onClick={startEditInfo}><Pencil className="mr-2 h-4 w-4" />Editar</Button>
            ) : null}
          </div>
          {infoForm ? (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1"><Label>Nome do ensaio</Label><Input className="rounded-2xl" placeholder="Ex.: Ensaios de Dia das Mães 2027" value={infoForm.title} onChange={(e) => setInfoForm({ ...infoForm, title: e.target.value })} /></div>
                <div className="space-y-1"><Label>Frase da página</Label><Input className="rounded-2xl" value={infoForm.subtitle} onChange={(e) => setInfoForm({ ...infoForm, subtitle: e.target.value })} /></div>
                <div className="space-y-1"><Label>Local</Label><Input className="rounded-2xl" placeholder="Ex.: Estúdio — Siderópolis" value={infoForm.location} onChange={(e) => setInfoForm({ ...infoForm, location: e.target.value })} /></div>
                <div className="space-y-1"><Label>Seu WhatsApp (recebe os comprovantes)</Label><Input className="rounded-2xl" value={infoForm.studio_whatsapp} onChange={(e) => setInfoForm({ ...infoForm, studio_whatsapp: e.target.value })} /></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1"><Label>Início</Label><Input type="date" className="rounded-2xl" value={infoForm.start_date} onChange={(e) => setInfoForm({ ...infoForm, start_date: e.target.value })} /></div>
                <div className="space-y-1"><Label>Fim</Label><Input type="date" className="rounded-2xl" value={infoForm.end_date} onChange={(e) => setInfoForm({ ...infoForm, end_date: e.target.value })} /></div>
                <div className="space-y-1"><Label>Duração (min)</Label><Input type="number" min="5" className="rounded-2xl" value={infoForm.slot_minutes} onChange={(e) => setInfoForm({ ...infoForm, slot_minutes: e.target.value })} /></div>
                <div className="space-y-1"><Label>Foto extra (R$)</Label><Input inputMode="decimal" className="rounded-2xl" value={infoForm.extra_photo_price} onChange={(e) => setInfoForm({ ...infoForm, extra_photo_price: e.target.value })} /></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1"><Label>Pessoa extra (R$ por pessoa)</Label><Input inputMode="decimal" className="rounded-2xl" placeholder="0 = sem opção" value={infoForm.extra_person_price} onChange={(e) => setInfoForm({ ...infoForm, extra_person_price: e.target.value })} /></div>
                <div className="space-y-1"><Label>Máximo de pessoas extras</Label><Input type="number" min="0" className="rounded-2xl" value={infoForm.max_extra_people} onChange={(e) => setInfoForm({ ...infoForm, max_extra_people: e.target.value })} /></div>
                <div className="space-y-1"><Label>Prazo para pagar o Pix (horas)</Label><Input type="number" min="0" className="rounded-2xl" placeholder="0 = não liberar sozinho" value={infoForm.payment_hold_hours} onChange={(e) => setInfoForm({ ...infoForm, payment_hold_hours: e.target.value })} /></div>
                <label className="flex items-center gap-2 self-end rounded-2xl border border-slate-200 px-3 py-2.5 text-sm">
                  <input type="checkbox" checked={infoForm.allow_full_payment} onChange={(e) => setInfoForm({ ...infoForm, allow_full_payment: e.target.checked })} />
                  Cliente pode pagar o valor total
                </label>
              </div>
              <div className="space-y-2">
                <Label>Pacotes</Label>
                {infoForm.packages.map((item, index) => (
                  <div key={index} className="grid grid-cols-[1fr_90px_110px_40px] items-center gap-2">
                    <Input className="rounded-2xl" placeholder="Nome (ex.: 15 fotos)" value={item.name} onChange={(e) => updatePackage(index, "name", e.target.value)} />
                    <Input type="number" min="0" className="rounded-2xl" placeholder="Fotos" value={item.photos} onChange={(e) => updatePackage(index, "photos", e.target.value)} />
                    <Input inputMode="decimal" className="rounded-2xl" placeholder="R$" value={item.price} onChange={(e) => updatePackage(index, "price", e.target.value)} />
                    <button type="button" className="text-red-600" title="Remover pacote" onClick={() => setInfoForm({ ...infoForm, packages: infoForm.packages.filter((_, i) => i !== index) })}><Trash2 className="mx-auto h-4 w-4" /></button>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setInfoForm({ ...infoForm, packages: [...infoForm.packages, { name: "", photos: "", price: "" }] })}><Plus className="mr-2 h-4 w-4" />Adicionar pacote</Button>
              </div>
              <div className="flex gap-2">
                <Button className="rounded-2xl" disabled={busy} onClick={saveInfo}><Save className="mr-2 h-4 w-4" />Salvar</Button>
                <Button variant="ghost" className="rounded-2xl" onClick={() => setInfoForm(null)}>Cancelar</Button>
              </div>
              <p className="text-xs text-slate-500">Os valores novos valem para as próximas reservas desta campanha. Para outro ensaio (ex.: Dia das Mães), crie uma <strong>Nova campanha</strong>: assim as reservas e os números de cada uma ficam separados.</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              {campaign?.title} • {Number(campaign?.slot_minutes || 30)} min
              {Number(campaign?.extra_person_price) ? ` • pessoa extra ${formatBRL(campaign.extra_person_price)} (até ${campaign?.max_extra_people ?? 5})` : " • sem pessoa extra"}
              {campaign?.allow_full_payment !== false ? " • aceita pagamento total" : ""}
              {Number(campaign?.payment_hold_hours ?? 24) > 0 ? ` • sem Pix em ${campaign?.payment_hold_hours ?? 24}h o horário é liberado` : " • horários sem Pix não são liberados sozinhos"}
              {campaign?.location ? ` • ${campaign.location}` : ""}
              {campaign?.start_date && campaign?.end_date ? ` • ${dayMonthLabel(campaign.start_date)} a ${dayMonthLabel(campaign.end_date)}` : ""}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
            <FileText className="h-5 w-5 text-[#7a1712]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">PDF de instruções para o ensaio</p>
              <p className="truncate text-xs text-slate-500">
                {campaign?.instructions_pdf_url ? (campaign.instructions_pdf_name || "instrucoes.pdf") : "Nenhum PDF enviado. O cliente baixa na página e recebe o link na confirmação."}
              </p>
            </div>
            {campaign?.instructions_pdf_url ? (
              <>
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => openExternal(campaign.instructions_pdf_url)}><ExternalLink className="mr-2 h-4 w-4" />Ver</Button>
                <Button variant="ghost" size="sm" className="rounded-xl text-red-600" disabled={uploading} onClick={removePdf}><Trash2 className="h-4 w-4" /></Button>
              </>
            ) : null}
            <label className={`inline-flex cursor-pointer items-center rounded-xl bg-[#7a1712] px-3 py-2 text-sm font-medium text-white hover:bg-[#62120e] ${uploading ? "pointer-events-none opacity-60" : ""}`}>
              <FileUp className="mr-2 h-4 w-4" />
              {uploading ? "Enviando…" : campaign?.instructions_pdf_url ? "Trocar PDF" : "Subir PDF"}
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={uploadPdf} />
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Pix do sinal</h3>
            {!pixForm ? (
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setPixForm({
                pix_key: campaign?.pix_key || "",
                pix_name: campaign?.pix_name || "",
                pix_city: campaign?.pix_city || "",
                deposit_percent: String(campaign?.deposit_percent ?? 50),
              })}>Editar</Button>
            ) : null}
          </div>
          {pixForm ? (
            <div className="grid gap-3 md:grid-cols-4">
              <div className="space-y-1"><Label>Chave Pix</Label><Input className="rounded-2xl" value={pixForm.pix_key} onChange={(e) => setPixForm({ ...pixForm, pix_key: e.target.value })} /></div>
              <div className="space-y-1"><Label>Nome do recebedor</Label><Input className="rounded-2xl" value={pixForm.pix_name} onChange={(e) => setPixForm({ ...pixForm, pix_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Cidade</Label><Input className="rounded-2xl" value={pixForm.pix_city} onChange={(e) => setPixForm({ ...pixForm, pix_city: e.target.value })} /></div>
              <div className="space-y-1"><Label>Sinal (%)</Label><Input type="number" min="0" max="100" className="rounded-2xl" value={pixForm.deposit_percent} onChange={(e) => setPixForm({ ...pixForm, deposit_percent: e.target.value })} /></div>
              <div className="flex gap-2 md:col-span-4">
                <Button className="rounded-2xl" disabled={busy} onClick={savePix}><Save className="mr-2 h-4 w-4" />Salvar</Button>
                <Button variant="ghost" className="rounded-2xl" onClick={() => setPixForm(null)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Chave {campaign?.pix_key || "não cadastrada"} • {campaign?.pix_name || "-"} • {campaign?.pix_city || "-"} • sinal de {campaign?.deposit_percent ?? 50}%
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-[#7a1712]" />
            <h3 className="text-lg font-semibold">Criar horários</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-1"><Label>De</Label><Input type="date" className="rounded-2xl" value={generator.startDate} onChange={(e) => setGenerator({ ...generator, startDate: e.target.value })} /></div>
            <div className="space-y-1"><Label>Até</Label><Input type="date" className="rounded-2xl" value={generator.endDate} onChange={(e) => setGenerator({ ...generator, endDate: e.target.value })} /></div>
            <div className="space-y-1"><Label>Primeiro horário</Label><Input type="time" className="rounded-2xl" value={generator.startTime} onChange={(e) => setGenerator({ ...generator, startTime: e.target.value })} /></div>
            <div className="space-y-1"><Label>Termina às</Label><Input type="time" className="rounded-2xl" value={generator.endTime} onChange={(e) => setGenerator({ ...generator, endTime: e.target.value })} /></div>
            <div className="space-y-1"><Label>Pausa de</Label><Input type="time" className="rounded-2xl" value={generator.breakStart} onChange={(e) => setGenerator({ ...generator, breakStart: e.target.value })} /></div>
            <div className="space-y-1"><Label>Pausa até</Label><Input type="time" className="rounded-2xl" value={generator.breakEnd} onChange={(e) => setGenerator({ ...generator, breakEnd: e.target.value })} /></div>
            <div className="space-y-1 md:col-span-2">
              <Label>Dias da semana</Label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => toggleWeekday(day.value)}
                    className={`rounded-full border px-3 py-1.5 text-sm ${generator.weekdays.includes(day.value) ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-200 bg-white text-slate-700"}`}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button className="rounded-2xl bg-[#7a1712] text-white hover:bg-[#5c0f0b]" disabled={busy || !previewCount} onClick={generateSlots}>
              <CalendarPlus className="mr-2 h-4 w-4" />Criar {previewCount} horário{previewCount === 1 ? "" : "s"} de {campaign?.slot_minutes || 30} min
            </Button>
            <span className="text-xs text-slate-500">Para a pausa não ser usada, apague os campos "Pausa". Horários repetidos não são duplicados.</span>
          </div>
          {message ? <p className="rounded-2xl bg-slate-50 px-4 py-2 text-sm text-slate-700">{message}</p> : null}
        </CardContent>
      </Card>

      {moveNotice ? (
        <div className="fixed inset-x-3 bottom-4 z-50 mx-auto max-w-lg rounded-3xl border border-violet-200 bg-violet-50 p-4 text-sm shadow-xl">
          <p className="font-semibold text-violet-900">✅ Ensaio de {moveNotice.name} remarcado para {fullDateLabel(localDateKey(moveNotice.starts_at))} às {localTime(moveNotice.starts_at)}.</p>
          <p className="mt-1 text-violet-800">O horário antigo já ficou livre e a Agenda foi atualizada.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => openExternal(buildWhatsAppLink(moveNotice.whatsapp, moveMessage(moveNotice)))}>
              <Send className="mr-2 h-4 w-4" />Avisar o cliente pelo WhatsApp
            </Button>
            <Button variant="ghost" className="rounded-2xl" onClick={() => setMoveNotice(null)}>Fechar</Button>
          </div>
        </div>
      ) : null}

      {moveFor ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => setMoveFor(null)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900">Trocar data/horário</h3>
            <p className="mt-1 text-sm text-slate-600">
              {moveFor.name} — hoje em {fullDateLabel(localDateKey(moveFor.starts_at))} às {localTime(moveFor.starts_at)}{moveFor.is_double ? " (ensaio de 1 hora)" : ""}.
              Escolha o novo horário:
            </p>
            {moveOptions.length ? (
              <div className="mt-4 space-y-4">
                {moveOptions.map(([day, list]) => (
                  <div key={day}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{fullDateLabel(day)}</p>
                    <div className="flex flex-wrap gap-2">
                      {list.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={busy}
                          onClick={() => moveBooking(moveFor, slot)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:border-violet-400 hover:bg-violet-50 disabled:opacity-50"
                        >
                          {localTime(slot.starts_at)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Não há horários livres{moveFor.is_double ? " seguidos (ensaio de 1 hora precisa de dois)" : ""} nos próximos dias. Libere ou crie horários na agenda acima.</p>
            )}
            <div className="mt-5 flex justify-end">
              <Button variant="ghost" className="rounded-2xl" onClick={() => setMoveFor(null)}>Fechar</Button>
            </div>
          </div>
        </div>
      ) : null}

      {upgradeNotice ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <p className="font-semibold text-emerald-900">✅ {upgradeNotice.booking.name} agora tem o ensaio de 1 hora ({upgradeNotice.booking.package_photos} fotos, total {formatBRL(bookingTotal(upgradeNotice.booking))}).</p>
          <p className="mt-1 text-emerald-800">
            {upgradeNotice.booking.status === "aguardando_sinal"
              ? `O sinal foi recalculado para ${formatBRL(upgradeNotice.booking.deposit_amount)}.`
              : upgradeNotice.extra > 0 ? `Diferença a cobrar: ${formatBRL(upgradeNotice.extra)}.` : "Sem diferença a cobrar."}
            {upgradeNotice.cardUrl ? " A mensagem já vai com Pix e link para pagar no cartão (até 12x)." : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => openExternal(buildWhatsAppLink(upgradeNotice.booking.whatsapp, upgradeMessage(upgradeNotice.booking, upgradeNotice.extra, upgradeNotice.cardUrl)))}>
              <Send className="mr-2 h-4 w-4" />Enviar cobrança pelo WhatsApp
            </Button>
            <Button variant="ghost" className="rounded-2xl" onClick={() => setUpgradeNotice(null)}>Fechar</Button>
          </div>
        </div>
      ) : null}

      {passos ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => setPassos(null)}>
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Próximos passos — {String(passos.booking.name).split(" ")[0]}</h3>
                <p className="text-xs text-slate-500">
                  {passos.loading ? "Gerando o link do cartão…" : "Revise e, se quiser, mude o texto antes de mandar."}
                </p>
              </div>
              <button type="button" className="rounded-full px-2 text-xl leading-none text-slate-400 hover:text-slate-700" onClick={() => setPassos(null)} aria-label="Fechar">×</button>
            </div>
            <textarea
              value={passos.text}
              onChange={(event) => setPassos((c) => ({ ...c, text: event.target.value }))}
              className="mt-3 h-80 w-full rounded-2xl border border-slate-200 p-3 font-mono text-xs leading-5 text-slate-700"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                className="rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={passos.loading}
                onClick={() => { openExternal(buildWhatsAppLink(passos.booking.whatsapp, passos.text)); setPassos(null); }}
              >
                <Send className="mr-2 h-4 w-4" />Enviar pelo WhatsApp
              </Button>
              <Button variant="outline" className="rounded-2xl" onClick={() => navigator.clipboard?.writeText(passos.text)}><Copy className="mr-2 h-4 w-4" />Copiar</Button>
            </div>
          </div>
        </div>
      ) : null}

      <BookingLeadsPanel campaignId={cid} campaignTitle={campaign?.title} bookings={bookings} publicUrl={CHRISTMAS_PUBLIC_URL} />

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">Dias e horários</h3>
        <Button variant="ghost" size="sm" className="rounded-xl" onClick={load}><RefreshCw className="mr-1.5 h-4 w-4" />Atualizar</Button>
      </div>

      {upcomingDays.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center text-slate-500">
          {days.length ? "Não há mais dias com horários daqui para frente. Os dias que já passaram estão no histórico abaixo." : "Nenhum horário criado ainda. Use \"Criar horários\" acima."}
        </div>
      ) : (
        <div className="space-y-4">
          {upcomingDays.map(([dayKey, daySlots]) => (
            <div key={dayKey} className="rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  {capitalize(weekdayLabel(dayKey))} • {dayMonthLabel(dayKey)}
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {daySlots.filter((slot) => slot.status === "reservado").length}/{daySlots.length} reservados
                  </span>
                </p>
                {(() => {
                  const dayBookings = daySlots.map((slot) => bookingBySlot.get(slot.id)).filter((booking) => booking && !booking.isContinuation);
                  if (!dayBookings.length) return null;
                  const all = dayBookings.every((booking) => booking.photographer === dayBookings[0].photographer) ? dayBookings[0].photographer : "";
                  return (
                    <span className="flex flex-wrap items-center gap-1 text-xs">
                      <span className="text-slate-500">📷 Fotógrafo do dia:</span>
                      {PHOTOGRAPHER_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setPhotographer(dayBookings, option.value)}
                          className={`rounded-full border px-2.5 py-1 font-semibold ${all === option.value ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </span>
                  );
                })()}
                <button type="button" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700" onClick={() => removeFreeSlotsOfDay(daySlots)}>
                  <Trash2 className="h-3.5 w-3.5" /> Remover horários livres do dia
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {daySlots.map((slot) => {
                  const booking = bookingBySlot.get(slot.id);
                  return (
                    <div
                      key={slot.id}
                      className={`rounded-2xl border p-3 text-sm ${
                        booking ? "border-[#e8b4ae] bg-[#fff5f3]" : slot.status === "bloqueado" ? "border-slate-200 bg-slate-50 text-slate-400" : "border-emerald-100 bg-emerald-50/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{localTime(slot.starts_at)}</span>
                        <span className="text-[11px] uppercase tracking-wide">{booking ? (booking.status === "aguardando_sinal" ? "aguardando" : "confirmado") : slot.status}</span>
                      </div>
                      {booking?.isContinuation ? (
                        <p className="mt-1 text-xs text-slate-600">Continuação do ensaio de 1 hora de <strong>{booking.name}</strong></p>
                      ) : booking ? (
                        <div className="mt-1 space-y-1">
                          <p className="font-medium text-slate-900">{booking.name}{booking.is_double ? <span className="ml-1.5 rounded-full bg-[#7a1712] px-2 py-0.5 text-[10px] font-semibold text-white">1 hora</span> : null}</p>
                          <p className="text-xs text-slate-600">{booking.promo ? <span className="mr-1 rounded-full bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">🖤 Black Friday</span> : null}{booking.package_photos} fotos{Number(booking.extra_people) ? ` + ${booking.extra_people} pessoa${booking.extra_people > 1 ? "s" : ""}` : ""} • {formatBRL(bookingTotal(booking))} • {booking.whatsapp}</p>
                          {booking.status === "aguardando_sinal" ? (
                            <>
                            <p className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{booking.payment_choice === "total" ? "Aguardando pagamento total" : "Aguardando sinal"} {formatBRL(booking.deposit_amount)}</p>
                            {Number(campaign?.payment_hold_hours ?? 24) > 0 ? (
                              <p className="text-[11px] text-amber-700">
                                {(() => {
                                  const deadline = paymentDeadline(booking, campaign);
                                  const label = deadline ? deadline.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
                                  return deadline && deadline.getTime() <= Date.now() ? `Prazo do sinal venceu em ${label} — decida no aviso do topo` : `Prazo do sinal: até ${label}`;
                                })()}
                              </p>
                            ) : null}
                            </>
                          ) : (
                            <p className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">{Number(booking.deposit_amount || 0) >= bookingTotal(booking) ? "Pago completo" : "Sinal recebido"} {formatBRL(booking.deposit_amount)}</p>
                          )}
                          {booking.notes ? <p className="text-xs text-slate-500">“{booking.notes}”</p> : null}
                          <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[11px]">
                            <span className="text-slate-500">📷</span>
                            {PHOTOGRAPHER_OPTIONS.map((option) => (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => setPhotographer([booking], booking.photographer === option.value ? "" : option.value)}
                                className={`rounded-full border px-2 py-0.5 font-semibold ${booking.photographer === option.value ? "border-[#7a1712] bg-[#7a1712] text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
                              >
                                {option.label}
                              </button>
                            ))}
                            {!booking.photographer ? <span className="text-amber-700">sem fotógrafo</span> : null}
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {booking.status === "aguardando_sinal" ? (
                              <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700" disabled={busy} onClick={() => markDepositReceived(booking)}><BadgeCheck className="h-3.5 w-3.5" />{booking.payment_choice === "total" ? "Pagamento recebido" : "Sinal recebido"}</button>
                            ) : null}
                            <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-sky-700" onClick={() => openNextSteps(booking)}><Send className="h-3.5 w-3.5" />Próximos passos{booking.status === "aguardando_sinal" ? " + sinal" : ""}</button>
                            {!booking.is_double ? (
                              <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-[#7a1712]" disabled={busy} onClick={() => upgradeToDouble(booking)}><Clock3 className="h-3.5 w-3.5" />Transformar em 1 hora</button>
                            ) : null}
                            <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-violet-700" disabled={busy} onClick={() => { setMoveNotice(null); setMoveFor(booking); }}><CalendarClock className="h-3.5 w-3.5" />Trocar data/horário</button>
                            <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-red-700" onClick={() => cancelBooking(booking)}><Undo2 className="h-3.5 w-3.5" />Cancelar</button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1">
                          {slot.status === "bloqueado" ? (
                            <button type="button" className="inline-flex items-center gap-1 text-xs text-emerald-700" disabled={busy} onClick={() => setSlotStatus(slot, "livre")}><RotateCcw className="h-3.5 w-3.5" />Liberar</button>
                          ) : (
                            <button type="button" className="inline-flex items-center gap-1 text-xs text-slate-500" disabled={busy} onClick={() => setSlotStatus(slot, "bloqueado")}><Ban className="h-3.5 w-3.5" />Bloquear</button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {pastDays.length ? (
        <div className="rounded-[26px] border border-slate-200 bg-slate-50/80 p-4">
          <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setShowHistory((value) => !value)}>
            <span className="font-semibold text-slate-800">
              Dias que já passaram <span className="font-normal text-slate-500">({pastDays.length} dia{pastDays.length > 1 ? "s" : ""} • {pastDays.reduce((sum, [, daySlots]) => sum + daySlots.filter((slot) => bookingBySlot.get(slot.id) && !bookingBySlot.get(slot.id).isContinuation).length, 0)} ensaios)</span>
            </span>
            <span className="text-sm font-medium text-slate-600">{showHistory ? "Esconder" : "Ver histórico"}</span>
          </button>
          {showHistory ? (
            <div className="mt-3 space-y-3">
              {pastDays.map(([dayKey, daySlots]) => {
                const booked = daySlots.map((slot) => ({ slot, booking: bookingBySlot.get(slot.id) })).filter((row) => row.booking && !row.booking.isContinuation);
                return (
                  <div key={dayKey} className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <p className="text-sm font-semibold text-slate-800">
                      {capitalize(weekdayLabel(dayKey))} • {dayMonthLabel(dayKey)}
                      <span className="ml-2 text-xs font-normal text-slate-500">{booked.length ? `${booked.length} ensaio${booked.length > 1 ? "s" : ""}` : "sem reservas"}</span>
                    </p>
                    {booked.length ? (
                      <ul className="mt-2 divide-y divide-slate-100 text-sm">
                        {booked.map(({ slot, booking }) => (
                          <li key={slot.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5">
                            <span className="w-12 font-semibold tabular-nums text-slate-700">{localTime(slot.starts_at)}</span>
                            <span className="min-w-[9rem] flex-1 font-medium text-slate-900">{booking.name}{booking.is_double ? " (1 hora)" : ""}</span>
                            <span className="text-xs text-slate-500">{booking.promo ? "🖤 Black Friday • " : ""}{booking.package_photos} fotos • {formatBRL(bookingTotal(booking))} • {booking.whatsapp}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${booking.status === "aguardando_sinal" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                              {booking.status === "aguardando_sinal" ? `sinal pendente ${formatBRL(booking.deposit_amount)}` : Number(booking.deposit_amount || 0) >= bookingTotal(booking) ? "pago completo" : `sinal ${formatBRL(booking.deposit_amount)}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      <RealizedCampaigns campaigns={realized} selectedId={cid} onOpen={(id) => setSelectedCampaignId(id)} />
    </div>
  );
}
