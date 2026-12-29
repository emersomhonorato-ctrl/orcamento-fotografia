import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eye, EyeOff, ImagePlus, KeyRound, Link2, Pencil, Plus, QrCode, Save, Send, Star, Trash2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/supabase";
import { buildWhatsAppLink } from "@/utils/whatsappMessages";
import {
  COVER_BUCKET,
  DELIVERY_PUBLIC_BASE,
  compressImage,
  driveFolderId,
  formatDateBR,
  isDriveFolder,
  makeDeliverySlug, DEFAULT_COVER_FOCUS, coverFocusStyle, focusFromClick } from "@/lib/delivery";
import { openExternal } from "@/lib/openExternal";
import DriveImportButton from "@/components/DriveImportButton";
import DeliveryQrCard from "@/components/DeliveryQrCard";
import DeliveryReview from "@/components/DeliveryReview";
import { listDriveImages } from "@/lib/driveList";
import { formatPhoneLoose } from "@/lib/phone";
import PhoneHint from "@/components/PhoneHint";
import DeliveredStamp, { DeliveredToggles } from "@/components/DeliveredStamp";

// Contrato: fotos guardadas por 90 dias após a entrega; o aviso vai 7 dias antes (dia 83)
const KEEP_DAYS = 90;
const NOTICE_FROM_DAY = 83;
const NOTICE_BASE = "https://orcamento.emersonhonoratoretratos.com.br/aviso/";
function storageInfo(item, mark) {
  const delivered = item.digital_delivered_at || mark?.digital_delivered_at || item.created_at;
  if (!delivered) return null;
  const start = new Date(delivered);
  const deleteOn = new Date(start.getFullYear(), start.getMonth(), start.getDate() + KEEP_DAYS);
  const today = new Date();
  const days = Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(start.getFullYear(), start.getMonth(), start.getDate())) / 86400000);
  const pad = (n) => String(n).padStart(2, "0");
  return { days, left: KEEP_DAYS - days, deleteOn: `${pad(deleteOn.getDate())}/${pad(deleteOn.getMonth() + 1)}/${deleteOn.getFullYear()}` };
}

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  id: null,
  slug: "",
  title: "",
  client_name: "",
  client_whatsapp: "",
  client_email: "",
  event_id: "",
  event_date: "",
  drive_url: "",
  cover_url: "",
  cover_path: "",
  cover_focus: DEFAULT_COVER_FOCUS,
  message: "",
  pin: "",
  expires_at: "",
  active: true,
  scrapbook: false,
};

export default function PhotoDeliveryAdmin({ records = [] }) {
  const [deliveries, setDeliveries] = useState([]);
  const [marks, setMarks] = useState({});
  const [state, setState] = useState("loading");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [reviewItem, setReviewItem] = useState(null);
  const formRef = useRef(null);
  const formKey = form ? form.id || "nova" : "";
  // O formulário fica no topo da aba: ao abrir (lápis ou "Nova entrega"), rola até ele
  useEffect(() => {
    if (formKey) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [formKey]);
  const [copiedId, setCopiedId] = useState("");
  const [reviewUrl, setReviewUrl] = useState("");
  const [reviewDraft, setReviewDraft] = useState(null);
  const [extras, setExtras] = useState({ products: [], referral_reward: "" });
  const [extrasDraft, setExtrasDraft] = useState(null);
  const [scrapbook, setScrapbook] = useState({ price_10x15: "", price_15x21: "", text: "" });
  const [scrapbookDraft, setScrapbookDraft] = useState(null);
  const [referralCounts, setReferralCounts] = useState({});

  const [apiKey, setApiKey] = useState("");

  // Lê do Drive a lista de fotos (para a página do cliente ter "Baixar" em cada foto)
  async function readPhotos(driveUrl) {
    if (!apiKey) return null;
    try {
      const list = await listDriveImages(driveUrl, apiKey);
      return list.map((photo) => ({ id: photo.id, name: photo.name }));
    } catch (error) {
      setMessage(`A entrega foi salva, mas não consegui ler a lista de fotos do Drive: ${error.message}`);
      return null;
    }
  }

  // Entrega sem seleção: o selo fica gravado na própria entrega
  async function toggleOwnMark(item, field) {
    const value = item[field] ? null : new Date().toISOString();
    if (!value && !window.confirm("Desmarcar esta entrega?")) return;
    const { error } = await supabase.from("photo_deliveries").update({ [field]: value }).eq("id", item.id);
    if (error) {
      const missing = /delivered_at/.test(error.message);
      alert(missing ? "Falta atualizar o banco (arquivo supabase/entrega-selo.sql)." : `Erro ao marcar entrega: ${error.message}`);
      return;
    }
    setDeliveries((current) => current.map((row) => (row.id === item.id ? { ...row, [field]: value } : row)));
  }

  async function toggleMark(mark, field) {
    const value = mark[field] ? null : new Date().toISOString();
    if (!value && !window.confirm("Desmarcar esta entrega?")) return;
    const { error } = await supabase.from("photo_selections").update({ [field]: value }).eq("id", mark.id);
    if (error) { alert(`Erro ao marcar entrega: ${error.message}`); return; }
    setMarks((current) => ({ ...current, [mark.delivery_id]: { ...mark, [field]: value } }));
  }

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("photo_deliveries").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) {
      setState(/does not exist|PGRST205|42P01/i.test(`${error.code} ${error.message}`) ? "missing" : "error");
      return;
    }
    setDeliveries(data || []);
    const marksRes = await supabase.from("photo_selections").select("id, delivery_id, drive_url, digital_delivered_at, prints_delivered_at").not("delivery_id", "is", null);
    if (!marksRes.error) {
      const map = {};
      (marksRes.data || []).forEach((row) => { map[row.delivery_id] = row; });
      setMarks(map);
    }
    const settingsRes = await supabase.from("studio_settings").select("*").eq("id", 1).maybeSingle();
    setApiKey(settingsRes.data?.google_api_key || "");
    if (!settingsRes.error) {
      setReviewUrl(settingsRes.data?.google_review_url || "");
      setExtras({
        products: Array.isArray(settingsRes.data?.products) ? settingsRes.data.products : [],
        referral_reward: settingsRes.data?.referral_reward || "",
      });
      setScrapbook({ price_10x15: "", price_15x21: "", text: "", ...(settingsRes.data?.scrapbook || {}) });
    }
    const refRes = await supabase.from("budget_requests").select("referral_code").not("referral_code", "is", null).limit(2000);
    if (!refRes.error && refRes.data) {
      const counts = {};
      refRes.data.forEach((row) => {
        const code = String(row.referral_code || "").toUpperCase();
        if (code) counts[code] = (counts[code] || 0) + 1;
      });
      setReferralCounts(counts);
    }
    setState("ready");
  }, []);

  async function saveReviewUrl() {
    const url = String(reviewDraft || "").trim();
    if (url && !/^https:\/\//.test(url)) return setMessage("O link de avaliação precisa começar com https://");
    const { error } = await supabase.from("studio_settings").upsert({ id: 1, google_review_url: url || null, updated_at: new Date().toISOString() });
    if (error) return setMessage(`Erro ao salvar o link: ${error.message}`);
    setReviewUrl(url);
    setReviewDraft(null);
    setMessage("Link de avaliação do Google salvo.");
  }

  async function saveExtras() {
    if (!extrasDraft) return;
    const products = extrasDraft.products
      .map((item) => ({ name: String(item.name || "").trim(), description: String(item.description || "").trim(), price: String(item.price || "").trim() }))
      .filter((item) => item.name);
    const { error } = await supabase.from("studio_settings").upsert({
      id: 1,
      products,
      referral_reward: String(extrasDraft.referral_reward || "").trim() || null,
      updated_at: new Date().toISOString(),
    });
    if (error) return setMessage(`Erro ao salvar: ${error.message}`);
    setExtras({ products, referral_reward: String(extrasDraft.referral_reward || "").trim() });
    setExtrasDraft(null);
    setMessage("Álbuns/impressões e prêmio de indicação salvos.");
  }

  async function saveScrapbook() {
    if (!scrapbookDraft) return;
    const value = {
      price_10x15: String(scrapbookDraft.price_10x15 || "").trim(),
      price_15x21: String(scrapbookDraft.price_15x21 || "").trim(),
      text: String(scrapbookDraft.text || "").trim(),
    };
    const { error } = await supabase.from("studio_settings").upsert({ id: 1, scrapbook: value, updated_at: new Date().toISOString() });
    if (error) return setMessage(/scrapbook/i.test(error.message) ? "Falta atualizar o banco para o álbum scrapbook." : `Erro ao salvar: ${error.message}`);
    setScrapbook(value);
    setScrapbookDraft(null);
    setMessage("Álbum scrapbook salvo.");
  }

  async function askReview(item) {
    if (!reviewUrl) return setMessage("Cadastre primeiro o link de avaliação do Google (no topo desta aba).");
    const first = String(item.client_name).trim().split(/\s+/)[0];
    const text = [
      `Oi, ${first}! Tudo bem? 😊`,
      "",
      `Espero que você tenha amado as fotos (${item.title})!`,
      "",
      "Se puder, me ajuda muito uma avaliação no Google — leva menos de 1 minuto:",
      reviewUrl,
      "",
      "Muito obrigado pela confiança! 💛",
      "Emerson Honorato Retratos",
    ].join("\n");
    const url = item.client_whatsapp ? buildWhatsAppLink(item.client_whatsapp, text) : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternal(url);
    await supabase.from("photo_deliveries").update({ review_requested_at: new Date().toISOString() }).eq("id", item.id);
    load();
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Eventos da agenda (mais recentes primeiro) para preencher rápido
  const agendaOptions = useMemo(
    () =>
      (records || [])
        .filter((item) => item.eventDate && item.status !== "Cancelado")
        .sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)))
        .slice(0, 80),
    [records],
  );

  const deliveredEventIds = useMemo(() => new Set(deliveries.map((item) => item.event_id).filter(Boolean)), [deliveries]);

  function startNew() {
    setMessage("");
    setForm({ ...EMPTY_FORM, expires_at: addDays(90) });
  }

  function startEdit(item) {
    setMessage("");
    setForm({
      ...EMPTY_FORM,
      ...Object.fromEntries(Object.entries(item).map(([key, value]) => [key, value ?? ""])),
      active: item.active !== false,
      scrapbook: item.scrapbook === true,
    });
  }

  function fillFromEvent(eventId) {
    const record = agendaOptions.find((item) => String(item.id) === String(eventId));
    if (!record) return;
    setForm((current) => ({
      ...current,
      event_id: String(record.id),
      client_name: record.clientName || current.client_name,
      client_whatsapp: record.whatsapp || record.phone || current.client_whatsapp,
      client_email: record.email || current.client_email,
      event_date: record.eventDate || current.event_date,
      title: current.title || record.eventType || "Suas fotos",
    }));
  }

  async function uploadCover(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setMessage("Escolha uma imagem (JPG ou PNG).");
      return;
    }
    setUploading(true);
    try {
      const blob = await compressImage(file);
      const path = `capas/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await supabase.storage.from(COVER_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from(COVER_BUCKET).getPublicUrl(path);
      setForm((current) => ({ ...current, cover_url: data.publicUrl, cover_path: path }));
    } catch (error) {
      setMessage(`Erro ao enviar a capa: ${error.message || error}`);
    }
    setUploading(false);
  }

  async function save() {
    if (!form) return;
    const clean = (value) => String(value || "").trim();
    if (!clean(form.client_name)) return setMessage("Informe o nome do cliente.");
    if (!clean(form.title)) return setMessage("Dê um título para a entrega (ex.: Ensaio Gestante).");
    if (!/^https:\/\/(drive|docs)\.google\.com\//.test(clean(form.drive_url)) || !driveFolderId(form.drive_url)) {
      return setMessage("Cole o link de compartilhamento da pasta do Google Drive.");
    }
    setBusy(true);
    const payload = {
      title: clean(form.title),
      client_name: clean(form.client_name),
      client_whatsapp: clean(form.client_whatsapp) || null,
      client_email: clean(form.client_email).toLowerCase() || null,
      event_id: clean(form.event_id) || null,
      event_date: form.event_date || null,
      drive_url: clean(form.drive_url),
      cover_url: form.cover_url || null,
      cover_path: form.cover_path || null,
      cover_focus: form.cover_focus || DEFAULT_COVER_FOCUS,
      message: clean(form.message) || null,
      pin: clean(form.pin) || null,
      expires_at: form.expires_at || null,
      active: Boolean(form.active),
      scrapbook: Boolean(form.scrapbook),
      updated_at: new Date().toISOString(),
    };
    const photos = await readPhotos(payload.drive_url);
    if (photos) payload.photos = photos;
    const previous = form.id ? deliveries.find((item) => item.id === form.id) : null;
    const { error } = form.id
      ? await supabase.from("photo_deliveries").update(payload).eq("id", form.id)
      : await supabase.from("photo_deliveries").insert({ ...payload, slug: makeDeliverySlug(payload.client_name) });
    setBusy(false);
    if (error) return setMessage(`Erro ao salvar: ${error.message}`);
    if (previous?.cover_path && previous.cover_path !== payload.cover_path) {
      await supabase.storage.from(COVER_BUCKET).remove([previous.cover_path]);
    }
    setForm(null);
    if (photos || !apiKey) setMessage(form.id ? "Entrega atualizada." : "Entrega criada! Agora é só enviar o link para o cliente.");
    load();
  }

  async function remove(item) {
    if (!window.confirm(`Apagar a entrega de ${item.client_name}? O link deixa de funcionar (as fotos no Drive continuam lá).`)) return;
    setBusy(true);
    await supabase.from("photo_deliveries").delete().eq("id", item.id);
    if (item.cover_path) await supabase.storage.from(COVER_BUCKET).remove([item.cover_path]);
    setBusy(false);
    load();
  }

  // A entrega veio de uma seleção e ainda aponta para a pasta das fotos em baixa
  const usesSelectionFolder = (item) => {
    const sel = marks[item.id];
    return Boolean(item.selection_id && sel?.drive_url && driveFolderId(sel.drive_url) && driveFolderId(sel.drive_url) === driveFolderId(item.drive_url));
  };

  // Ao abrir a aba: confere sozinho as entregas recentes e traz as fotos novas que entraram na pasta
  const autoChecked = useRef(new Set());
  useEffect(() => {
    if (state !== "ready" || !apiKey) return undefined;
    let active = true;
    const limit = Date.now() - 45 * 24 * 3600 * 1000;
    const recent = deliveries.filter((item) =>
      !autoChecked.current.has(item.id) &&
      isDriveFolder(item.drive_url) &&
      !usesSelectionFolder(item) &&
      new Date(item.updated_at || item.created_at).getTime() >= limit,
    ).slice(0, 20);
    if (!recent.length) return undefined;
    (async () => {
      const changed = [];
      for (const item of recent) {
        if (!active) return;
        autoChecked.current.add(item.id);
        try {
          const list = (await listDriveImages(item.drive_url, apiKey)).map((photo) => ({ id: photo.id, name: photo.name }));
          const before = new Set((Array.isArray(item.photos) ? item.photos : []).map((photo) => photo.id));
          const differs = list.length !== before.size || list.some((photo) => !before.has(photo.id));
          if (list.length && differs) {
            const { error } = await supabase.from("photo_deliveries").update({ photos: list }).eq("id", item.id);
            if (!error) changed.push(`${item.client_name} (${list.length} fotos)`);
          }
        } catch {
          // pasta sem acesso: fica como está; o botão Atualizar fotos mostra o erro
        }
      }
      if (active && changed.length) {
        setMessage(`Fotos novas encontradas no Drive e já atualizadas: ${changed.join(", ")}.`);
        load();
      }
    })();
    return () => {
      active = false;
    };
  }, [state, apiKey, deliveries, marks]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleActive(item) {
    if (!item.active && usesSelectionFolder(item)) {
      setMessage(`${item.client_name}: esta entrega ainda está com a pasta das fotos em baixa da seleção. Cole a pasta das fotos tratadas (na Seleção ou editando a entrega) antes de ativar.`);
      return;
    }
    const update = { active: !item.active, updated_at: new Date().toISOString() };
    if (!item.active) {
      const photos = await readPhotos(item.drive_url);
      if (photos) update.photos = photos;
    }
    const { error } = await supabase.from("photo_deliveries").update(update).eq("id", item.id);
    if (error) setMessage(`Não consegui ${item.active ? "desativar" : "ativar"} a entrega: ${error.message}`);
    else setMessage(`${item.client_name}: link ${item.active ? "desativado" : "ativado — já pode enviar para o cliente"}.`);
    load();
  }

  async function refreshPhotos(item) {
    setBusy(true);
    const photos = await readPhotos(item.drive_url);
    if (photos) {
      await supabase.from("photo_deliveries").update({ photos, updated_at: new Date().toISOString() }).eq("id", item.id);
      setMessage(`${item.client_name}: ${photos.length} fotos na galeria, cada uma com o botão Baixar.`);
    }
    setBusy(false);
    load();
  }

  const linkFor = (item) => `${DELIVERY_PUBLIC_BASE}${item.slug}`;
  const [qrItem, setQrItem] = useState(null);

  async function copyLink(item) {
    const link = linkFor(item);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(""), 1800);
    } catch {
      window.prompt("Copie o link:", link);
    }
  }

  async function sendDeletionNotice(item, mark) {
    const info = storageInfo(item, mark);
    const first = String(item.client_name).trim().split(/\s+/)[0];
    const text = [
      `Olá, ${first}! Tudo bem? 😊`,
      "",
      `Passando para avisar: as fotos do seu trabalho (*${item.title}*) ficam guardadas por 90 dias depois da entrega, como está no contrato.`,
      "",
      `🗓️ Elas serão *apagadas a partir de ${info?.deleteOn}*. Se ainda não baixou, baixe e guarde uma cópia antes dessa data.`,
      "",
      "Por favor, abra o link abaixo e toque em *Estou ciente* para confirmar que recebeu este aviso:",
      `${NOTICE_BASE}${item.slug}`,
      "",
      "Qualquer dúvida é só me chamar. 💛",
      "Emerson Honorato Retratos",
    ].join("\n");
    const url = item.client_whatsapp ? buildWhatsAppLink(item.client_whatsapp, text) : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternal(url);
    if (!item.deletion_notice_sent_at) {
      const sentAt = new Date().toISOString();
      const { error } = await supabase.from("photo_deliveries").update({ deletion_notice_sent_at: sentAt }).eq("id", item.id);
      if (!error) setDeliveries((current) => current.map((row) => (row.id === item.id ? { ...row, deletion_notice_sent_at: sentAt } : row)));
    }
  }

  function sendWhatsApp(item) {
    const first = String(item.client_name).trim().split(/\s+/)[0];
    const text = [
      `Olá, ${first}! 📸✨`,
      "",
      `Suas fotos (*${item.title}*) estão prontas!`,
      "",
      "Acesse sua galeria aqui:",
      linkFor(item),
      item.pin ? `\n🔑 *Senha:* ${item.pin}` : "",
      item.expires_at ? `\n⏳ Disponível para download até ${formatDateBR(item.expires_at)}. Baixe e guarde uma cópia!` : "",
      "",
      "Espero que você ame! Qualquer coisa é só me chamar. 💛",
      reviewUrl ? `\n⭐ Se gostar, uma avaliação no Google me ajuda muito: ${reviewUrl}` : "",
      "Emerson Honorato Retratos",
    ].filter((line) => line !== "").join("\n").replace(/\n{3,}/g, "\n\n");
    const url = item.client_whatsapp ? buildWhatsAppLink(item.client_whatsapp, text) : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternal(url);
  }

  const today = new Date().toISOString().slice(0, 10);
  const statusOf = (item) => {
    if (usesSelectionFolder(item)) return ["Falta a pasta das fotos tratadas", "bg-red-100 text-red-800"];
    if (!item.active && item.selection_id) return ["Rascunho da seleção — confira a pasta e ative", "bg-amber-100 text-amber-800"];
    if (!item.active) return ["Desativada", "bg-slate-100 text-slate-600"];
    if (item.expires_at && item.expires_at < today) return ["Expirada", "bg-amber-100 text-amber-800"];
    if (item.views > 0) return [`Visto ${item.views}x`, "bg-emerald-100 text-emerald-800"];
    return ["Ainda não abriu", "bg-sky-100 text-sky-800"];
  };

  if (state === "loading") return <p className="p-6 text-slate-500">Carregando entregas…</p>;
  if (state === "missing") return <p className="p-6 text-amber-700">Falta criar a tabela no Supabase (arquivo supabase/entregas.sql).</p>;
  if (state === "error") return <p className="p-6 text-red-700">Não foi possível carregar as entregas. <button type="button" className="underline" onClick={load}>Tentar de novo</button></p>;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[32px] bg-[#1b1610] p-6 text-white shadow-[0_22px_60px_rgba(27,22,16,0.25)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#e9c77b]">Entrega de fotos</span>
            <h2 className="mt-2 text-2xl font-semibold">Galerias dos clientes</h2>
            <p className="mt-1 max-w-xl text-sm text-white/70">
              Suba as fotos numa pasta do Google Drive, compartilhe como “Qualquer pessoa com o link” e cole o link aqui. O cliente recebe uma página bonita com a galeria e o botão de baixar.
            </p>
          </div>
          <Button className="rounded-2xl bg-[#e9c77b] text-[#1b1610] hover:bg-[#f3d692]" onClick={startNew}><Plus className="mr-2 h-4 w-4" />Nova entrega</Button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            ["Entregas", deliveries.length],
            ["Já abriram", deliveries.filter((item) => item.views > 0).length],
            ["Clicaram em avaliar", deliveries.filter((item) => item.review_clicked_at).length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{label}</p>
              <p className="mt-1 text-xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
          <Star className="h-4 w-4 text-[#e9c77b]" />
          <span className="text-sm font-medium">Avaliação no Google</span>
          {reviewDraft !== null ? (
            <>
              <Input className="h-9 min-w-[240px] flex-1 rounded-xl border-white/20 bg-black/20 text-white" value={reviewDraft} placeholder="https://g.page/r/.../review" onChange={(e) => setReviewDraft(e.target.value)} />
              <Button size="sm" className="rounded-xl bg-[#e9c77b] text-[#1b1610] hover:bg-[#f3d692]" onClick={saveReviewUrl}><Save className="mr-1.5 h-3.5 w-3.5" />Salvar</Button>
              <Button size="sm" variant="ghost" className="rounded-xl text-white hover:bg-white/10" onClick={() => setReviewDraft(null)}>Cancelar</Button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate text-xs text-white/60">{reviewUrl || "Nenhum link cadastrado — o pedido de avaliação não aparece."}</span>
              {reviewUrl ? <Button size="sm" variant="ghost" className="rounded-xl text-white hover:bg-white/10" onClick={() => openExternal(reviewUrl)}>Testar</Button> : null}
              <Button size="sm" variant="ghost" className="rounded-xl text-white hover:bg-white/10" onClick={() => setReviewDraft(reviewUrl)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Editar</Button>
            </>
          )}
        </div>
      </div>

      {message ? (
        <div className="fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-lg">
          <p className="flex-1">{message}</p>
          <button type="button" className="rounded-full p-1 text-amber-700 hover:bg-amber-100" aria-label="Fechar aviso" onClick={() => setMessage("")}><X className="h-4 w-4" /></button>
        </div>
      ) : null}

      <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold">Álbuns, impressões e indicação</h3>
              <p className="text-sm text-slate-500">Aparece na página de todas as entregas, logo abaixo das fotos.</p>
            </div>
            {!extrasDraft ? (
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setExtrasDraft({ products: extras.products.map((item) => ({ ...item })), referral_reward: extras.referral_reward })}><Pencil className="mr-2 h-4 w-4" />Editar</Button>
            ) : null}
          </div>
          {extrasDraft ? (
            <div className="space-y-3">
              {extrasDraft.products.map((item, index) => (
                <div key={index} className="grid gap-2 rounded-2xl border border-slate-200 p-3 md:grid-cols-[1fr_1.6fr_0.8fr_36px] md:items-center">
                  <Input className="rounded-xl" placeholder="Nome (ex.: Álbum 20x30)" value={item.name} onChange={(e) => setExtrasDraft({ ...extrasDraft, products: extrasDraft.products.map((p, i) => (i === index ? { ...p, name: e.target.value } : p)) })} />
                  <Input className="rounded-xl" placeholder="Descrição curta" value={item.description} onChange={(e) => setExtrasDraft({ ...extrasDraft, products: extrasDraft.products.map((p, i) => (i === index ? { ...p, description: e.target.value } : p)) })} />
                  <Input className="rounded-xl" placeholder="a partir de R$ 390" value={item.price} onChange={(e) => setExtrasDraft({ ...extrasDraft, products: extrasDraft.products.map((p, i) => (i === index ? { ...p, price: e.target.value } : p)) })} />
                  <button type="button" className="text-red-600" title="Remover" onClick={() => setExtrasDraft({ ...extrasDraft, products: extrasDraft.products.filter((_, i) => i !== index) })}><Trash2 className="mx-auto h-4 w-4" /></button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setExtrasDraft({ ...extrasDraft, products: [...extrasDraft.products, { name: "", description: "", price: "" }] })}><Plus className="mr-2 h-4 w-4" />Adicionar produto</Button>
              <div className="space-y-1">
                <Label>Prêmio do “Indique e ganhe”</Label>
                <Textarea className="min-h-[70px] rounded-2xl" value={extrasDraft.referral_reward} placeholder="Ex.: Para cada amigo que fechar, você ganha 3 fotos extras." onChange={(e) => setExtrasDraft({ ...extrasDraft, referral_reward: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button className="rounded-2xl" onClick={saveExtras}><Save className="mr-2 h-4 w-4" />Salvar</Button>
                <Button variant="ghost" className="rounded-2xl" onClick={() => setExtrasDraft(null)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-600">
              <p>{extras.products.length ? extras.products.map((item) => `${item.name}${item.price ? ` (${item.price})` : ""}`).join(" • ") : "Nenhum produto cadastrado — a seção não aparece."}</p>
              <p className="mt-1 text-xs text-slate-500">🎁 {extras.referral_reward || "Sem prêmio de indicação definido."}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold">Álbum scrapbook (10×15 e 15×21)</h3>
              <p className="text-sm text-slate-500">Aparece só nas entregas em que você marcar “Oferecer álbum scrapbook”. O valor é opcional.</p>
            </div>
            {!scrapbookDraft ? (
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setScrapbookDraft({ ...scrapbook })}><Pencil className="mr-2 h-4 w-4" />Editar</Button>
            ) : null}
          </div>
          {scrapbookDraft ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Valor do 10×15</Label><Input className="rounded-xl" placeholder="Ex.: R$ 89 (vazio = não mostra valor)" value={scrapbookDraft.price_10x15} onChange={(e) => setScrapbookDraft({ ...scrapbookDraft, price_10x15: e.target.value })} /></div>
                <div className="space-y-1"><Label>Valor do 15×21</Label><Input className="rounded-xl" placeholder="Ex.: R$ 129 (vazio = não mostra valor)" value={scrapbookDraft.price_15x21} onChange={(e) => setScrapbookDraft({ ...scrapbookDraft, price_15x21: e.target.value })} /></div>
              </div>
              <div className="space-y-1">
                <Label>Texto de apresentação (opcional)</Label>
                <Textarea className="min-h-[70px] rounded-2xl" value={scrapbookDraft.text} placeholder="Vazio = usa o texto padrão: um álbum para a família montar junta, com as fotos reveladas para colar e personalizar." onChange={(e) => setScrapbookDraft({ ...scrapbookDraft, text: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button className="rounded-2xl" onClick={saveScrapbook}><Save className="mr-2 h-4 w-4" />Salvar</Button>
                <Button variant="ghost" className="rounded-2xl" onClick={() => setScrapbookDraft(null)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
              <p>10×15: {scrapbook.price_10x15 || "sem valor"} • 15×21: {scrapbook.price_15x21 || "sem valor"}</p>
              <p className="mt-1 text-xs text-slate-500">{deliveries.filter((item) => item.scrapbook).length} entrega(s) com a oferta ligada.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {form ? (
        <Card ref={formRef} className="studio-panel scroll-mt-4 rounded-3xl border-0 bg-white/95 shadow-sm">
          <CardContent className="space-y-5 pt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{form.id ? "Editar entrega" : "Nova entrega"}</h3>
              <button type="button" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => setForm(null)}><X className="h-4 w-4" /></button>
            </div>

            {!form.id && agendaOptions.length ? (
              <div className="space-y-1">
                <Label>Puxar dados da agenda (opcional)</Label>
                <select
                  className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                  value={form.event_id}
                  onChange={(e) => fillFromEvent(e.target.value)}
                >
                  <option value="">Escolha um evento…</option>
                  {agendaOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatDateBR(item.eventDate)} — {item.clientName || "Sem nome"} — {item.eventType || "Evento"}{deliveredEventIds.has(String(item.id)) ? " (já entregue)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1"><Label>Nome do cliente *</Label><Input className="rounded-2xl" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Título *</Label><Input className="rounded-2xl" placeholder="Ex.: Ensaio Gestante, Casamento Ana & João" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div className="space-y-1"><Label>WhatsApp do cliente</Label><Input className="rounded-2xl" placeholder="(48) 99999-9999" inputMode="tel" value={form.client_whatsapp} onChange={(e) => setForm({ ...form, client_whatsapp: formatPhoneLoose(e.target.value) })} /><PhoneHint value={form.client_whatsapp} /></div>
              <div className="space-y-1"><Label>Data do evento</Label><Input type="date" className="rounded-2xl" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} /></div>
            </div>

            <div className="space-y-1">
              <Label>Link da pasta no Google Drive *</Label>
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
                <Input className="rounded-2xl" placeholder="https://drive.google.com/drive/folders/..." value={form.drive_url} onChange={(e) => setForm({ ...form, drive_url: e.target.value })} />
              </div>
              <DriveImportButton kind="entrega" clientName={form.client_name} eventDate={form.event_date} currentUrl={form.drive_url} onFolderReady={(url) => setForm((current) => ({ ...current, drive_url: url }))} />
              <p className={`text-xs ${form.drive_url && !isDriveFolder(form.drive_url) ? "text-amber-700" : "text-slate-500"}`}>
                {form.drive_url && !isDriveFolder(form.drive_url)
                  ? "Esse link não parece ser de uma pasta. Funciona, mas a galeria embutida só aparece com link de pasta."
                  : "No Drive: botão direito na pasta → Compartilhar → Acesso geral: “Qualquer pessoa com o link” → Copiar link."}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="space-y-2">
                <Label>Foto de capa</Label>
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                  {form.cover_url ? (
                    <>
                      <img
                        src={form.cover_url}
                        alt="Capa — clique no rosto ou no assunto principal"
                        title="Clique no rosto ou no assunto principal para centralizar"
                        className="h-full w-full cursor-crosshair object-cover"
                        style={coverFocusStyle(form.cover_focus)}
                        onClick={(event) => setForm({ ...form, cover_focus: focusFromClick(event) })}
                      />
                      <span
                        className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.35)]"
                        style={{ left: (form.cover_focus || DEFAULT_COVER_FOCUS).split(" ")[0], top: (form.cover_focus || DEFAULT_COVER_FOCUS).split(" ")[1] }}
                      />
                      <span className="pointer-events-none absolute inset-x-2 bottom-2 rounded-lg bg-black/60 px-2 py-1 text-center text-[11px] text-white">Clique no rosto para centralizar</span>
                      <button type="button" title="Remover capa" className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white" onClick={() => setForm({ ...form, cover_url: "", cover_path: "" })}><X className="h-3.5 w-3.5" /></button>
                    </>
                  ) : (
                    <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-2 text-center text-sm text-slate-500 hover:bg-slate-100">
                      <ImagePlus className="h-6 w-6" />
                      {uploading ? "Enviando…" : "Escolher a melhor foto"}
                      <input type="file" accept="image/*" className="hidden" onChange={uploadCover} />
                    </label>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">A foto é reduzida automaticamente para abrir rápido no celular.</p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Mensagem para o cliente</Label>
                  <Textarea className="min-h-[120px] rounded-2xl" placeholder="Foi um prazer registrar esse momento…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Senha (opcional)</Label>
                    <div className="flex gap-2">
                      <Input className="rounded-2xl" placeholder="Sem senha" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\s/g, "").slice(0, 12) })} />
                      <Button type="button" variant="outline" className="rounded-2xl" title="Gerar senha" onClick={() => setForm({ ...form, pin: String(Math.floor(1000 + Math.random() * 9000)) })}><KeyRound className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Disponível até</Label>
                    <Input type="date" className="rounded-2xl" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  Link ativo
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={Boolean(form.scrapbook)} onChange={(e) => setForm({ ...form, scrapbook: e.target.checked })} />
                  Oferecer álbum scrapbook neste link (ensaios especiais)
                </label>
              </div>
            </div>

            <div className="flex gap-2">
              <Button className="rounded-2xl" disabled={busy || uploading} onClick={save}>{busy ? "Salvando…" : "Salvar entrega"}</Button>
              <Button variant="ghost" className="rounded-2xl" onClick={() => setForm(null)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {deliveries.length === 0 && !form ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center text-slate-500">
          Nenhuma entrega ainda. Clique em <strong>Nova entrega</strong> para criar a primeira.
        </div>
      ) : null}

      {reviewItem ? <DeliveryReview item={reviewItem} onClose={() => setReviewItem(null)} onChanged={load} /> : null}
      {qrItem ? <DeliveryQrCard url={linkFor(qrItem)} item={qrItem} onClose={() => setQrItem(null)} /> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {deliveries.map((item) => {
          const [label, tone] = statusOf(item);
          const mark = marks[item.id];
          return (
            <div key={item.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-[3/2] bg-[#1b1610]">
                {item.cover_url ? <img src={item.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" style={coverFocusStyle(item.cover_focus)} /> : null}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <DeliveredStamp digital={mark ? mark.digital_delivered_at : item.digital_delivered_at} prints={mark ? mark.prints_delivered_at : item.prints_delivered_at} />
                <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>{label}</span>
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="truncate text-lg font-semibold">{item.client_name}</p>
                  <p className="truncate text-xs text-white/80">{item.title}{item.event_date ? ` • ${formatDateBR(item.event_date)}` : ""}</p>
                </div>
              </div>
              <div className="space-y-3 p-4">
                {mark
                  ? <DeliveredToggles digital={mark.digital_delivered_at} prints={mark.prints_delivered_at} onToggle={(field) => toggleMark(mark, field)} />
                  : <DeliveredToggles digital={item.digital_delivered_at} prints={item.prints_delivered_at} onToggle={(field) => toggleOwnMark(item, field)} />}
                <p className="text-xs text-slate-500">
                  {item.pin ? `🔑 Senha ${item.pin} • ` : ""}
                  {item.expires_at ? `até ${formatDateBR(item.expires_at)}` : "sem prazo"}
                  {item.last_viewed_at ? ` • última visita ${new Date(item.last_viewed_at).toLocaleDateString("pt-BR")}` : ""}
                </p>
                <p className="text-[11px] text-slate-500">
                  {Array.isArray(item.photos) && item.photos.length
                    ? `📷 ${item.photos.filter((photo) => !(item.hidden_photos || []).includes(photo.id)).length} fotos com botão Baixar • `
                    : "📁 Galeria do Drive (sem botão de baixar por foto) • "}
                  {Array.isArray(item.photos) && item.photos.length ? (
                    <>
                      <button type="button" className="font-medium text-violet-700 underline-offset-2 hover:underline" onClick={() => setReviewItem(item)}>
                        Revisar fotos
                      </button>
                      {" • "}
                    </>
                  ) : null}
                  <button type="button" className="font-medium text-slate-700 underline-offset-2 hover:underline disabled:opacity-50" disabled={busy || !apiKey} title={apiKey ? "Ler de novo as fotos da pasta do Drive" : "Cadastre a chave do Google na aba Seleção"} onClick={() => refreshPhotos(item)}>
                    Atualizar fotos
                  </button>
                </p>
                {(() => {
                  const info = storageInfo(item, mark);
                  if (!info) return null;
                  if (item.deletion_ack_at) {
                    return (
                      <details className="rounded-2xl bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
                        <summary className="cursor-pointer font-semibold">✅ Ciente da exclusão em {new Date(item.deletion_ack_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} — ver prova</summary>
                        <div className="mt-2 space-y-1">
                          <p><strong>Nome digitado:</strong> {item.deletion_ack_name}</p>
                          <p><strong>Data e hora:</strong> {new Date(item.deletion_ack_at).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "medium" })}</p>
                          <p className="break-all"><strong>Aparelho:</strong> {item.deletion_ack_agent || "—"}</p>
                          <p className="whitespace-pre-line rounded-xl bg-white p-2 text-[11px] leading-5 text-slate-700">{item.deletion_ack_text}</p>
                          <p>Apagar os arquivos a partir de <strong>{info.deleteOn}</strong>.</p>
                        </div>
                      </details>
                    );
                  }
                  const due = info.days >= NOTICE_FROM_DAY;
                  return (
                    <div className={`flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 text-[11px] ${due ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-500"}`}>
                      <span className="min-w-0 flex-1">
                        🗂️ {info.left > 0 ? `Guardar até ${info.deleteOn} (faltam ${info.left} dias)` : `Prazo de 90 dias acabou em ${info.deleteOn}`}
                        {item.deletion_notice_sent_at ? ` • aviso enviado em ${new Date(item.deletion_notice_sent_at).toLocaleDateString("pt-BR")}, aguardando o cliente confirmar` : due ? " • hora de mandar o aviso" : ""}
                      </span>
                      {due || item.deletion_notice_sent_at ? (
                        <Button size="sm" variant="outline" className="h-8 rounded-xl border-amber-300 bg-white text-amber-900 hover:bg-amber-100" onClick={() => sendDeletionNotice(item, mark)}>
                          <Send className="mr-1.5 h-3.5 w-3.5" />{item.deletion_notice_sent_at ? "Reenviar aviso" : "Aviso de exclusão"}
                        </Button>
                      ) : null}
                    </div>
                  );
                })()}
                {item.referral_code ? (
                  <p className="text-[11px] text-slate-500">🎁 Código de indicação <strong>{item.referral_code}</strong>{referralCounts[item.referral_code] ? ` • ${referralCounts[item.referral_code]} indicação(ões) recebida(s)` : ""}</p>
                ) : null}
                {item.review_clicked_at ? (
                  <p className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">⭐ Clicou em avaliar no Google</p>
                ) : item.review_requested_at ? (
                  <p className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">Avaliação pedida em {new Date(item.review_requested_at).toLocaleDateString("pt-BR")}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => sendWhatsApp(item)}><Send className="mr-1.5 h-3.5 w-3.5" />Enviar</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => copyLink(item)}><Copy className="mr-1.5 h-3.5 w-3.5" />{copiedId === item.id ? "Copiado!" : "Link"}</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" title="Cartão com QR Code para imprimir" onClick={() => setQrItem(item)}><QrCode className="mr-1.5 h-3.5 w-3.5" />QR</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => openExternal(linkFor(item).replace(DELIVERY_PUBLIC_BASE, `${window.location.origin}/entrega/`))}><Eye className="mr-1.5 h-3.5 w-3.5" />Ver</Button>
                  {!item.review_clicked_at ? (
                    <Button size="sm" variant="outline" className="rounded-xl border-amber-200 text-amber-800 hover:bg-amber-50" title="Pedir avaliação no Google pelo WhatsApp" onClick={() => askReview(item)}><Star className="mr-1.5 h-3.5 w-3.5" />Avaliação</Button>
                  ) : null}
                  <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => startEdit(item)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" className="rounded-xl" title={item.active ? "Desativar link" : "Ativar link"} onClick={() => toggleActive(item)}>{item.active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</Button>
                  <Button size="sm" variant="ghost" className="rounded-xl text-red-600" disabled={busy} onClick={() => remove(item)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
