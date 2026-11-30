import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/supabase";
import { STUDIO_WHATSAPP, formatDateBR } from "@/lib/delivery";

const LOGO = "/Emerson%20Honorato%20Retratos%20Logo.png";
const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif" };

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

const thumbUrl = (id, size = 500) => `https://drive.google.com/thumbnail?id=${id}&sz=w${size}`;
const altThumbUrl = (id, size = 500) => `https://lh3.googleusercontent.com/d/${id}=w${size}`;
const brl = (value) => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Galerias grandes travam o celular (iPhone fecha a página) se todas as fotos ficarem na tela de uma vez.
// Mostramos em páginas e com miniaturas leves.
const PAGE_SIZE = 48;
const shortName = (name = "") => String(name).replace(/\.[A-Za-z0-9]{2,5}$/, "");

// Marca d'água discreta (prévia): texto repetido na diagonal por cima das fotos
function watermarkBackground(label) {
  const text = String(label || "").replace(/[<>&"]/g, "").slice(0, 60);
  const width = Math.max(360, text.length * 10 + 80);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${Math.round(width * 0.42)}'><text x='50%' y='50%' text-anchor='middle' dominant-baseline='middle' transform='rotate(-22 ${width / 2} ${Math.round(width * 0.21)})' fill='white' fill-opacity='0.17' font-family='Arial, sans-serif' font-size='15' letter-spacing='1'>${text}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

// Marca forte: aparece só enquanto a foto está nítida, para o print sair marcado com o nome do cliente.
// O desenho se ajusta ao tamanho (o texto sempre cabe inteiro, até nas miniaturas).
function strongWatermark(label) {
  const name = String(label || "").split("•").pop().replace(/[<>&"]/g, "").trim().slice(0, 32) || "PROVA";
  const line = (y, txt, size, opacity) =>
    `<text x='200' y='${y}' text-anchor='middle' textLength='330' lengthAdjust='spacingAndGlyphs' fill='white' fill-opacity='${opacity}' stroke='black' stroke-opacity='0.3' stroke-width='0.8' font-weight='bold' font-family='Arial, sans-serif' font-size='${size}'>${txt}</text>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 220'><g transform='rotate(-20 200 110)'>${line(100, `PROVA • ${name}`, 30, 0.55)}${line(138, "EMERSON HONORATO RETRATOS • NÃO PUBLICAR", 18, 0.45)}</g></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

// Atalhos de print (Mac: Cmd+Shift…, Windows: PrtSc / Win+Shift+S) desfocam tudo por um instante.
// Também bloqueia clique direito, arrastar, salvar (Ctrl/Cmd+S) e imprimir (Ctrl/Cmd+P).
let printBlockUntil = 0;
const printListeners = new Set();
function blockPrintNow() {
  printBlockUntil = Date.now() + 2500;
  printListeners.forEach((fn) => fn());
  try { navigator.clipboard?.writeText?.(""); } catch { /* sem permissão: tudo bem */ }
}
let shieldInstalled = false;
function installShield() {
  if (shieldInstalled || typeof window === "undefined") return;
  shieldInstalled = true;
  const onKey = (event) => {
    const key = String(event.key || "");
    if (key === "PrintScreen" || ((event.metaKey || event.ctrlKey) && event.shiftKey)) blockPrintNow();
    if ((event.metaKey || event.ctrlKey) && /^[sp]$/i.test(key)) {
      event.preventDefault();
      blockPrintNow();
    }
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", (event) => { if (event.key === "PrintScreen") blockPrintNow(); }, true);
  document.addEventListener("contextmenu", (event) => event.preventDefault(), true);
  document.addEventListener("dragstart", (event) => event.preventDefault(), true);
  window.addEventListener("beforeprint", blockPrintNow);
}

const noSave = { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" };
const blockEvent = (event) => event.preventDefault();

// Proteção contra print: a foto fica desfocada e só aparece nítida enquanto o cliente segura (dedo ou clique)
function useHoldToSee(enabled) {
  const [holding, setHolding] = useState(false);
  useEffect(() => {
    if (!enabled) return undefined;
    installShield();
    const stop = () => setHolding(false);
    printListeners.add(stop);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      printListeners.delete(stop);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [enabled]);
  const handlers = enabled
    ? {
        onPointerDown: (event) => {
          if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
          if (Date.now() < printBlockUntil) return;
          setHolding(true);
        },
        onPointerLeave: () => setHolding(false),
        onPointerUp: () => setHolding(false),
      }
    : {};
  return [enabled && !holding, handlers];
}

function Photo({ photo, size, className, alt, watermark = "", framed = false, hold = false, holdHint = false, maxHeight = 0 }) {
  const [src, setSrc] = useState(thumbUrl(photo.id, size));
  const [blurred, holdHandlers] = useHoldToSee(hold);
  const image = (
    <img
      src={src}
      alt={alt || shortName(photo.name)}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onContextMenu={blockEvent}
      onDragStart={blockEvent}
      style={{ ...noSave, ...(maxHeight ? { maxHeight } : null), filter: blurred ? "blur(16px)" : "none", transform: blurred ? "scale(1.06)" : undefined, transition: "filter 120ms ease-out" }}
      onError={() => setSrc((current) => (current.includes("lh3.") ? current : altThumbUrl(photo.id, size)))}
      className={className}
    />
  );
  const hint =
    hold && holdHint && blurred ? (
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="rounded-full bg-black/55 px-4 py-2 text-sm font-semibold text-white shadow-lg">👆 Segure para ver a foto</span>
      </span>
    ) : null;
  if (!watermark && !hold) return image;
  const strong = hold && !blurred;
  const overlay = watermark ? (
    <span
      aria-hidden="true"
      onContextMenu={blockEvent}
      className="pointer-events-auto absolute inset-0 select-none"
      style={{
        ...noSave,
        backgroundImage: strong ? strongWatermark(watermark) : watermarkBackground(watermark),
        backgroundRepeat: "repeat",
        backgroundSize: strong ? (framed ? "440px auto" : "100% auto") : undefined,
        backgroundPosition: strong ? "center" : undefined,
      }}
    />
  ) : null;
  // No visualizador, a marca fica do tamanho exato da foto
  if (framed) {
    return (
      <span className="relative inline-flex max-h-full max-w-full overflow-hidden" onContextMenu={blockEvent} style={noSave} {...holdHandlers}>
        {image}
        {overlay}
        {hint}
      </span>
    );
  }
  return (
    <span className="relative block h-full w-full overflow-hidden" onContextMenu={blockEvent} style={noSave} {...holdHandlers}>
      {image}
      {overlay}
      {hint}
    </span>
  );
}

function Heart({ filled, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.8 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z" strokeLinejoin="round" />
    </svg>
  );
}

// Página pública: o cliente vê as fotos em baixa (do Google Drive) e marca as favoritas
// Quantas colunas a galeria tem (igual aos tamanhos de tela de antes: 2 / 3 / 4)
function useColumnCount() {
  const calc = () => (typeof window === "undefined" ? 2 : window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 3 : 2);
  const [count, setCount] = useState(calc);
  useEffect(() => {
    const onResize = () => setCount(calc());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return count;
}

export default function PublicPhotoSelection({ slug }) {
  const columnCount = useColumnCount();
  useSerifFont();
  const [state, setState] = useState("loading");
  const [data, setData] = useState(null);
  const [pin, setPin] = useState("");
  const [pinValue, setPinValue] = useState("");
  const [selected, setSelected] = useState([]);
  const [filter, setFilter] = useState("todas");
  const [page, setPage] = useState(0);
  const gridTop = useRef(null);
  const [viewer, setViewer] = useState(-1);
  const [saveState, setSaveState] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const saveTimer = useRef(null);
  const [prints, setPrints] = useState([]);
  const latest = useRef({ selected: [], note: "", prints: [] });
  // arrastar com o dedo no visualizador
  const swipe = useRef(null);
  const [payment, setPayment] = useState(null);
  const [coverId, setCoverId] = useState("");
  const [dragX, setDragX] = useState(0);

  const load = useCallback(async (pinTry) => {
    const { data: result, error: rpcError } = await supabase.rpc("get_selection", { p_slug: slug, p_pin: pinTry || null });
    if (rpcError || !result) {
      setState("error");
      return;
    }
    setData(result);
    setState(result.status);
    if (Array.isArray(result.selected)) setSelected(result.selected);
    if (Array.isArray(result.prints)) setPrints(result.prints);
    if (result.client_note) setNote(result.client_note);
    if (pinTry) setPinValue(pinTry);
  }, [slug]);

  useEffect(() => {
    const timer = setTimeout(() => load(null), 0);
    return () => clearTimeout(timer);
  }, [load]);

  // escolha enviada: busca (ou cria) o link de pagamento dos extras/revelações
  // foto de capa escolhida pelo fotógrafo
  useEffect(() => {
    if (!data) return;
    supabase.rpc("get_selection_cover", { p_slug: slug, p_pin: pinValue || null }).then(({ data: id }) => setCoverId(typeof id === "string" ? id : ""));
  }, [data, slug, pinValue]);

  const loadPayment = useCallback(async (pinTry) => {
    const { data: result, error: rpcError } = await supabase.rpc("selection_payment", { p_slug: slug, p_pin: pinTry || null });
    if (!rpcError && result) setPayment(result);
  }, [slug]);

  useEffect(() => {
    if (state !== "enviada") return undefined;
    const timer = setTimeout(() => loadPayment(pinValue), 0);
    return () => clearTimeout(timer);
  }, [state, pinValue, loadPayment]);

  useEffect(() => {
    if (data?.client_name) document.title = `Escolha das fotos — ${data.client_name}`;
  }, [data]);

  const photos = useMemo(() => (Array.isArray(data?.photos) ? data.photos : []), [data]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const visible =
    filter === "escolhidas"
      ? photos.filter((p) => selectedSet.has(p.name))
      : filter === "revelacao"
        ? photos.filter((p) => prints.some((item) => item.name === p.name))
        : photos;
  const included = Number(data?.included_count || 0);
  const extraPrice = Number(data?.extra_price || 0);
  const maxCount = Number(data?.max_count || 0);
  const extras = included > 0 ? Math.max(0, selected.length - included) : 0;
  const locked = state !== "aberta";
  const printSizes = useMemo(() => (Array.isArray(data?.print_sizes) ? data.print_sizes.filter((z) => z && z.size) : []), [data]);
  const printsEnabled = printSizes.length > 0;
  const printsIncluded = Number(data?.prints_included || 0);
  const printMap = useMemo(() => {
    const map = new Map();
    for (const item of prints) {
      const key = item.name;
      if (!map.has(key)) map.set(key, {});
      map.get(key)[item.size] = Number(item.qty) || 0;
    }
    return map;
  }, [prints]);
  const printUnits = prints.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const printCost = useMemo(() => {
    const priceOf = Object.fromEntries(printSizes.map((z) => [z.size, Number(z.price) || 0]));
    const units = [];
    for (const item of prints) for (let i = 0; i < (Number(item.qty) || 0); i += 1) units.push(priceOf[item.size] || 0);
    units.sort((a, b) => a - b);
    return units.slice(printsIncluded).reduce((sum, value) => sum + value, 0);
  }, [prints, printSizes, printsIncluded]);
  const printsBySize = printSizes
    .map((z) => ({ size: z.size, qty: prints.filter((item) => item.size === z.size).reduce((sum, item) => sum + (Number(item.qty) || 0), 0) }))
    .filter((row) => row.qty > 0);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  function closeViewer() {
    setViewer((current) => {
      if (current >= 0) setPage(Math.floor(current / PAGE_SIZE));
      return -1;
    });
  }
  const safePage = Math.min(page, pageCount - 1);
  const goPage = (next) => {
    setPage(Math.max(0, Math.min(pageCount - 1, next)));
    requestAnimationFrame(() => gridTop.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const pager = (
    <div className="flex items-center justify-center gap-2 py-2 text-sm text-white/80">
      <button type="button" disabled={safePage === 0} onClick={() => goPage(safePage - 1)} className="whitespace-nowrap rounded-full bg-white/10 px-3 py-2 font-medium disabled:opacity-30">‹ Voltar</button>
      <select value={safePage} onChange={(e) => goPage(Number(e.target.value))} className="rounded-full bg-white/10 px-3 py-2 text-white" aria-label="Página">
        {Array.from({ length: pageCount }, (_, i) => (
          <option key={i} value={i} className="text-black">Fotos {i * PAGE_SIZE + 1}–{Math.min(visible.length, (i + 1) * PAGE_SIZE)}</option>
        ))}
      </select>
      <button type="button" disabled={safePage >= pageCount - 1} onClick={() => goPage(safePage + 1)} className="whitespace-nowrap rounded-full bg-white/10 px-3 py-2 font-medium disabled:opacity-30">Próximas ›</button>
    </div>
  );
  const extrasCost = extras * extraPrice;
  const totalToPay = extrasCost + printCost;

  const scheduleSave = useCallback((nextSelected, nextNote, nextPrints) => {
    latest.current = { selected: nextSelected, note: nextNote, prints: nextPrints };
    setSaveState("salvando");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const { error: rpcError } = await supabase.rpc("save_selection", {
        p_slug: slug,
        p_pin: pinValue || null,
        p_selected: latest.current.selected,
        p_note: latest.current.note || null,
        p_submit: false,
        p_prints: latest.current.prints || [],
      });
      setSaveState(rpcError ? "erro" : "salvo");
      if (rpcError) setError(rpcError.message);
    }, 900);
  }, [slug, pinValue]);

  function toggle(name) {
    if (locked) return;
    setError("");
    const has = selectedSet.has(name);
    if (!has && maxCount > 0 && selected.length >= maxCount) {
      setError(`Você pode escolher no máximo ${maxCount} fotos.`);
      return;
    }
    const next = has ? selected.filter((n) => n !== name) : [...selected, name];
    setSelected(next);
    scheduleSave(next, note, prints);
  }

  function setPrintQty(name, size, qty) {
    if (locked) return;
    setError("");
    const value = Math.max(0, Math.min(50, Number(qty) || 0));
    const rest = prints.filter((item) => !(item.name === name && item.size === size));
    const next = value > 0 ? [...rest, { name, size, qty: value }] : rest;
    setPrints(next);
    scheduleSave(selected, note, next);
  }

  // teclado no visualizador
  useEffect(() => {
    if (viewer < 0) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowRight") setViewer((i) => Math.min(visible.length - 1, i + 1));
      if (event.key === "ArrowLeft") setViewer((i) => Math.max(0, i - 1));
      if (event.key === " " || event.key.toLowerCase() === "f") {
        event.preventDefault();
        const photo = visible[viewer];
        if (photo) toggle(photo.name);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function submit() {
    setSending(true);
    setError("");
    clearTimeout(saveTimer.current);
    const { error: rpcError } = await supabase.rpc("save_selection", {
      p_slug: slug,
      p_pin: pinValue || null,
      p_selected: selected,
      p_note: note || null,
      p_submit: true,
      p_prints: prints,
    });
    setSending(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setConfirming(false);
    setState("enviada");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const wa = (text) => `https://api.whatsapp.com/send?phone=${STUDIO_WHATSAPP}&text=${encodeURIComponent(text)}`;
  const first = String(data?.client_name || "").trim().split(/\s+/)[0];
  // Fotos desfocadas até o cliente segurar (dificulta print). Pode ser desligado por galeria
  // Altura livre para a foto aberta (descontando os botões e o "Revelar esta foto"), para a foto caber inteira, sem corte
  const viewerAreaRef = useRef(null);
  const [viewerAreaH, setViewerAreaH] = useState(0);
  const viewerOpen = viewer !== null && viewer !== undefined && viewer >= 0;
  useEffect(() => {
    const el = viewerAreaRef.current;
    if (!viewerOpen || !el || typeof ResizeObserver === "undefined") return undefined;
    const update = () => setViewerAreaH(Math.floor(el.clientHeight));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewerOpen]);
  const [protectSetting, setProtectSetting] = useState(true);
  useEffect(() => {
    let alive = true;
    supabase.rpc("selection_protect", { p_slug: slug }).then(({ data: value, error }) => {
      if (alive && !error && value === false) setProtectSetting(false);
    });
    return () => { alive = false; };
  }, [slug]);
  const protectPhotos = data?.protect_photos === false ? false : protectSetting;
  const watermarkText = `EMERSON HONORATO RETRATOS • PRÉVIA • ${String(data?.client_name || "").trim().toUpperCase()}`;

  const shell = (children) => (
    <div className="flex min-h-screen items-center justify-center bg-[#0f0d0b] px-5 py-12 text-white">
      <div className="w-full max-w-sm text-center">
        <img src={LOGO} alt="Emerson Honorato Retratos" className="mx-auto h-16 w-16 object-contain" />
        {children}
      </div>
    </div>
  );

  if (state === "loading") return shell(<p className="mt-5 text-sm text-white/70">Carregando suas fotos…</p>);
  if (state === "not_found" || state === "error") {
    return shell(
      <>
        <h1 className="mt-6 text-4xl" style={SERIF}>Galeria não encontrada</h1>
        <p className="mt-3 text-sm text-white/70">Confira se o link está completo ou fale comigo pelo WhatsApp.</p>
        <a href={wa("Olá! Não consegui abrir o link para escolher minhas fotos.")} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-2xl bg-emerald-600 px-6 py-3 font-semibold">Falar no WhatsApp</a>
      </>,
    );
  }
  if (state === "need_pin" || state === "wrong_pin") {
    return shell(
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pin.trim()) load(pin.trim());
        }}
        className="mt-6 rounded-[28px] border border-white/10 bg-white/[0.06] p-7"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[#e9c77b]">Escolha das fotos</p>
        <h1 className="mt-2 text-4xl" style={SERIF}>Olá, {String(data?.client_name || "").split(" ")[0]}</h1>
        <p className="mt-2 text-sm text-white/70">Digite a senha que você recebeu.</p>
        <input autoFocus inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Senha" className="mt-6 w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-3.5 text-center text-lg tracking-[0.4em] placeholder:tracking-normal placeholder:text-white/40 focus:border-[#e9c77b] focus:outline-none" />
        {state === "wrong_pin" ? <p className="mt-3 text-sm text-red-300">Senha incorreta. Tente de novo.</p> : null}
        <button type="submit" className="mt-5 w-full rounded-2xl bg-[#e9c77b] px-5 py-3.5 font-semibold text-[#1b1610]">Ver minhas fotos</button>
      </form>,
    );
  }

  const current = viewer >= 0 ? visible[viewer] : null;

  return (
    <div className="min-h-screen bg-[#0f0d0b] pb-36 text-white">
      {coverId ? (
        <div className="relative h-[46vh] min-h-[260px] w-full overflow-hidden sm:h-[58vh]">
          <Photo photo={{ id: coverId, name: "capa" }} size={1600} alt="" watermark={watermarkText} className="h-full w-full object-cover object-[50%_30%]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#0f0d0b]" />
        </div>
      ) : null}
      <header className={`relative mx-auto max-w-6xl px-5 pb-6 text-center ${coverId ? "-mt-24 pt-0" : "pt-8"}`}>
        <img src={LOGO} alt="Emerson Honorato Retratos" className="mx-auto h-14 w-14 object-contain" />
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-[#e9c77b]">{state === "enviada" ? "Escolha enviada" : "Escolha suas favoritas"}</p>
        <h1 className="mt-2 text-4xl leading-tight sm:text-6xl" style={SERIF}>{data.title}</h1>
        <p className="mt-2 text-sm text-white/70">{data.client_name}{data.event_date ? ` • ${formatDateBR(data.event_date)}` : ""} • {photos.length} fotos</p>
        <p className="mx-auto mt-3 max-w-xl text-xs leading-5 text-white/55">📸 Estas são prévias em baixa, com marca d'água. As fotos finais, tratadas, em alta e sem marca, chegam na entrega.{protectPhotos ? " 👆 Para ver cada foto nítida, toque e segure em cima dela." : ""}</p>
        {state === "enviada" ? (
          <div className="mx-auto mt-6 max-w-lg rounded-[24px] border border-emerald-400/30 bg-emerald-500/10 p-5">
            <p className="text-lg font-semibold">Recebi sua escolha, {first}! 💛</p>
            <p className="mt-1 text-sm text-white/75">{selected.length} fotos escolhidas{printUnits ? ` e ${printUnits} revelaç${printUnits > 1 ? "ões" : "ão"}` : ""}{data.submitted_at ? ` em ${new Date(data.submitted_at).toLocaleString("pt-BR")}` : ""}. Agora é comigo: vou tratar cada uma com carinho.</p>
            {payment?.status === "pendente" ? (
              <div className="mt-4 rounded-2xl bg-black/25 p-4 text-left">
                <p className="text-sm text-white/80">Fotos extras e revelações{Number(payment.paid) > 0 ? ` (já recebi ${brl(payment.paid)}, falta a diferença)` : ""}:</p>
                <p className="mt-1 text-2xl font-semibold text-[#e9c77b]">{brl(payment.amount)}</p>
                <a href={`/pagar/${payment.slug}`} className="mt-3 flex w-full items-center justify-center rounded-2xl bg-[#e9c77b] px-5 py-3 text-sm font-bold text-[#1b1610] hover:bg-[#f3d692]">Pagar agora — Pix ou cartão</a>
                <p className="mt-2 text-[11px] text-white/50">Pagamento seguro pelo Mercado Pago. Se preferir, pode pagar depois por este mesmo link.</p>
              </div>
            ) : payment?.status === "manual" ? (
              <p className="mt-3 text-sm text-[#e9c77b]">Total das fotos extras e revelações: <strong>{brl(payment.amount)}</strong>. Vou te mandar como pagar pelo WhatsApp.</p>
            ) : payment?.status === "pago" ? (
              <p className="mt-3 text-sm font-semibold text-emerald-300">Pagamento recebido ✓ Obrigado!</p>
            ) : null}
            <a href={wa(`Olá, Emerson! Enviei minha escolha de fotos (${data.title}).`)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold">Falar no WhatsApp</a>
          </div>
        ) : state === "expired" ? (
          <div className="mx-auto mt-6 max-w-lg rounded-[24px] border border-red-400/30 bg-red-500/10 p-5 text-sm">
            O prazo para escolher terminou{data.expires_at ? ` em ${formatDateBR(data.expires_at)}` : ""}. Fale comigo que eu libero de novo.
            <a href={wa(`Olá, Emerson! O prazo para escolher as fotos (${data.title}) terminou. Pode liberar de novo?`)} target="_blank" rel="noopener noreferrer" className="mt-3 block font-semibold text-emerald-300">Falar no WhatsApp →</a>
          </div>
        ) : (
          <div className="mx-auto mt-5 max-w-2xl text-[15px] leading-7 text-white/80">
            {data.message ? <p className="whitespace-pre-line">{data.message}</p> : null}
            <p className="mt-2 text-sm text-white/60">
              Toque no <span className="text-rose-300">♥</span> para escolher. {included > 0 ? `Seu pacote inclui ${included} fotos` : "Escolha quantas quiser"}
              {included > 0 && extraPrice > 0 ? `; cada foto a mais custa ${brl(extraPrice)}` : ""}.
              {data.expires_at ? ` Escolha até ${formatDateBR(data.expires_at)}.` : ""} Sua escolha fica salva sozinha — pode voltar depois.
            </p>
            {printsEnabled ? (
              <p className="mt-2 text-sm text-white/60">
                🖨️ Quer fotos <strong className="text-white/85">reveladas</strong>? Abra a foto e escolha o tamanho e a quantidade
                {printsIncluded > 0 ? ` (${printsIncluded} revelaç${printsIncluded > 1 ? "ões inclusas" : "ão inclusa"} no pacote)` : ""}:{" "}
                {printSizes.map((z) => `${z.size} ${brl(z.price)}`).join(" • ")}.
              </p>
            ) : null}
          </div>
        )}
      </header>

      <div className="sticky top-0 z-20 border-y border-white/10 bg-[#0f0d0b]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 text-sm">
          {[["todas", `Todas (${photos.length})`], ["escolhidas", `Escolhidas (${selected.length})`], ...(printsEnabled ? [["revelacao", `Revelação (${printUnits})`]] : [])].map(([key, label]) => (
            <button key={key} type="button" onClick={() => { setFilter(key); setPage(0); }} className={`rounded-full px-4 py-1.5 font-medium transition ${filter === key ? "bg-white text-[#1b1610]" : "text-white/70 hover:bg-white/10"}`}>{label}</button>
          ))}
          <span className="ml-auto text-xs text-white/50">{saveState === "salvando" ? "Salvando…" : saveState === "salvo" ? "Salvo ✓" : saveState === "erro" ? "Não salvou — verifique a internet" : ""}</span>
        </div>
      </div>

      <main ref={gridTop} className="mx-auto max-w-6xl scroll-mt-14 px-2 pt-3 sm:px-4">
        {pageCount > 1 ? pager : null}
        {visible.length === 0 ? (
          <p className="py-16 text-center text-white/60">{filter === "escolhidas" ? "Você ainda não escolheu nenhuma foto." : filter === "revelacao" ? "Nenhuma foto para revelar ainda. Abra uma foto e escolha o tamanho." : "Nenhuma foto nesta galeria."}</p>
        ) : (
          // Fotos no formato original (em pé ou deitada), em colunas; a ordem segue da esquerda para a direita
          <div className="flex items-start gap-1.5 sm:gap-2">
            {Array.from({ length: columnCount }, (_, column) => (
              <div key={column} className="min-w-0 flex-1">
                {visible.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE).map((photo, pageIndex) => {
              if (pageIndex % columnCount !== column) return null;
              const index = safePage * PAGE_SIZE + pageIndex;
              const isSel = selectedSet.has(photo.name);
              return (
                <div key={photo.id} className={`group relative mb-1.5 overflow-hidden rounded-lg bg-white/5 sm:mb-2 ${isSel ? "ring-2 ring-rose-400" : ""}`}>
                  <button type="button" onClick={() => setViewer(index)} className="block w-full">
                    <Photo photo={photo} size={360} watermark={watermarkText} hold={protectPhotos} className="block h-auto min-h-24 w-full" />
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => toggle(photo.name)}
                    aria-label={isSel ? "Remover da escolha" : "Escolher esta foto"}
                    className={`absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition ${isSel ? "bg-rose-500 text-white" : "bg-black/45 text-white hover:bg-black/65"} ${locked && !isSel ? "hidden" : ""}`}
                  >
                    <Heart filled={isSel} />
                  </button>
                  <span className="pointer-events-none absolute bottom-1.5 left-2 text-[10px] font-medium text-white/80 drop-shadow">{shortName(photo.name)}</span>
                  {printMap.has(photo.name) ? (
                    <span className="pointer-events-none absolute bottom-1.5 right-2 rounded-full bg-[#e9c77b] px-2 py-0.5 text-[10px] font-bold text-[#1b1610] shadow">
                      🖨️ {Object.values(printMap.get(photo.name)).reduce((a, b) => a + b, 0)}
                    </span>
                  ) : null}
                </div>
              );
                })}
              </div>
            ))}
          </div>
        )}
        {pageCount > 1 ? <div className="mt-3">{pager}</div> : null}
      </main>

      {/* barra de resumo */}
      {state === "aberta" ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#171310]/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">
                {selected.length} escolhida{selected.length === 1 ? "" : "s"}
                {included > 0 ? <span className="font-normal text-white/60"> de {included} inclusas</span> : null}
              </p>
              {included > 0 ? (
                <>
                  <div className="mt-1.5 h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
                    <div className={`h-full rounded-full transition-all duration-300 ${extras > 0 ? "bg-amber-400" : selected.length >= included ? "bg-emerald-400" : "bg-rose-400"}`} style={{ width: `${Math.min(100, (selected.length / included) * 100)}%` }} />
                  </div>
                  <p className={`mt-1 text-xs ${extras > 0 ? "text-amber-300" : selected.length >= included ? "text-emerald-300" : "text-white/60"}`}>
                    {extras > 0
                      ? `Passou ${extras} do pacote${extraPrice > 0 ? ` • ${extras} × ${brl(extraPrice)} = ${brl(extras * extraPrice)}` : ""}`
                      : selected.length >= included
                        ? "Pacote completo ✓ Pode enviar ou escolher extras."
                        : `Faltam ${included - selected.length} para completar o pacote`}
                  </p>
                </>
              ) : null}
              {printUnits > 0 ? (
                <p className="text-xs text-[#e9c77b]">
                  🖨️ {printUnits} revelaç{printUnits > 1 ? "ões" : "ão"}{printCost > 0 ? ` = ${brl(printCost)}` : printsIncluded ? " (inclusas)" : ""}
                </p>
              ) : null}
              {error ? <p className="mt-1 text-xs text-red-300">{error}</p> : null}
            </div>
            <button type="button" disabled={!selected.length} onClick={() => setConfirming(true)} className="rounded-2xl bg-[#e9c77b] px-6 py-3 text-sm font-bold text-[#1b1610] shadow-lg transition hover:bg-[#f3d692] disabled:opacity-40">
              Enviar minha escolha
            </button>
          </div>
        </div>
      ) : null}

      {/* visualizador */}
      {current ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-black">
          <div className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
            <span>{shortName(current.name)} • {viewer + 1} de {visible.length}</span>
            <span className={`ml-auto mr-2 rounded-full px-3 py-1 text-xs font-semibold ${included > 0 && extras > 0 ? "bg-amber-400/20 text-amber-200" : included > 0 && selected.length >= included ? "bg-emerald-400/20 text-emerald-200" : "bg-white/10 text-white/80"}`}>
              ♥ {selected.length}{included > 0 ? ` de ${included}` : ""}
            </span>
            <button type="button" onClick={() => closeViewer()} className="rounded-full px-3 py-1.5 text-lg hover:bg-white/10" aria-label="Fechar">✕</button>
          </div>
          <div
            ref={viewerAreaRef}
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2"
            style={{ touchAction: "pan-y pinch-zoom" }}
            onTouchStart={(event) => {
              if (event.touches.length !== 1) { swipe.current = null; return; }
              swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, horizontal: null };
            }}
            onTouchMove={(event) => {
              const start = swipe.current;
              if (!start || event.touches.length !== 1) return;
              const dx = event.touches[0].clientX - start.x;
              const dy = event.touches[0].clientY - start.y;
              if (start.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) start.horizontal = Math.abs(dx) > Math.abs(dy);
              if (!start.horizontal) return;
              const atEdge = (dx > 0 && viewer === 0) || (dx < 0 && viewer === visible.length - 1);
              setDragX(atEdge ? dx / 4 : dx);
            }}
            onTouchEnd={(event) => {
              const start = swipe.current;
              swipe.current = null;
              if (!start?.horizontal) { setDragX(0); return; }
              const dx = (event.changedTouches[0]?.clientX ?? start.x) - start.x;
              const limit = Math.min(80, window.innerWidth * 0.18);
              if (dx < -limit && viewer < visible.length - 1) setViewer(viewer + 1);
              else if (dx > limit && viewer > 0) setViewer(viewer - 1);
              setDragX(0);
            }}
            onTouchCancel={() => { swipe.current = null; setDragX(0); }}
          >
            <div className="flex max-h-full max-w-full items-center justify-center" style={{ transform: `translateX(${dragX}px)`, transition: dragX ? "none" : "transform 200ms ease-out" }}>
              <Photo key={current.id} photo={current} size={1200} watermark={watermarkText} framed hold={protectPhotos} holdHint maxHeight={viewerAreaH ? viewerAreaH - 12 : 0} className="max-h-[calc(100vh-11rem)] max-w-full object-contain" />
            </div>
            {viewer > 0 ? <button type="button" onClick={() => setViewer(viewer - 1)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-4 py-3 text-2xl hover:bg-white/20" aria-label="Anterior">‹</button> : null}
            {viewer < visible.length - 1 ? <button type="button" onClick={() => setViewer(viewer + 1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-4 py-3 text-2xl hover:bg-white/20" aria-label="Próxima">›</button> : null}
          </div>
          <div className="flex items-center justify-center gap-3 px-4 py-4">
            {!locked ? (
              <button type="button" onClick={() => toggle(current.name)} className={`inline-flex items-center gap-2 rounded-2xl px-6 py-3 font-semibold ${selectedSet.has(current.name) ? "bg-rose-500 text-white" : "bg-white text-[#1b1610]"}`}>
                <Heart filled={selectedSet.has(current.name)} />
                {selectedSet.has(current.name) ? "Escolhida" : "Escolher esta"}
              </button>
            ) : null}
            <span className="hidden text-xs text-white/40 sm:inline">← → para navegar • espaço para escolher</span>
            {visible.length > 1 ? <span className="text-xs text-white/40 sm:hidden">Arraste para o lado ↔</span> : null}
          </div>
          {printsEnabled && (!locked || printMap.has(current.name)) ? (
            <div className="mx-auto mb-4 w-full max-w-xl px-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e9c77b]">🖨️ Revelar esta foto</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {printSizes.map((z) => {
                    const qty = printMap.get(current.name)?.[z.size] || 0;
                    return (
                      <div key={z.size} className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-sm ${qty ? "bg-[#e9c77b] text-[#1b1610]" : "bg-black/30 text-white"}`}>
                        <span className="px-1 font-semibold">{z.size}</span>
                        <span className={`text-xs ${qty ? "text-[#1b1610]/70" : "text-white/50"}`}>{brl(z.price)}</span>
                        {!locked ? (
                          <>
                            <button type="button" aria-label={`Menos ${z.size}`} onClick={() => setPrintQty(current.name, z.size, qty - 1)} disabled={!qty} className="ml-1 h-7 w-7 rounded-lg bg-black/20 text-base font-bold disabled:opacity-30">−</button>
                            <span className="w-6 text-center font-bold">{qty}</span>
                            <button type="button" aria-label={`Mais ${z.size}`} onClick={() => setPrintQty(current.name, z.size, qty + 1)} className="h-7 w-7 rounded-lg bg-black/20 text-base font-bold">+</button>
                          </>
                        ) : (
                          <span className="ml-1 font-bold">× {qty}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* confirmar envio */}
      {confirming ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onClick={() => setConfirming(false)}>
          <div className="w-full max-w-md rounded-t-[28px] bg-white p-6 text-[#1b1610] sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-3xl" style={SERIF}>Enviar sua escolha?</h2>
            <p className="mt-2 text-sm leading-6 text-[#4a4036]">
              Você escolheu <strong>{selected.length} fotos</strong>
              {included > 0 ? ` (${Math.min(selected.length, included)} do pacote${extras ? ` + ${extras} extra${extras > 1 ? "s" : ""}` : ""})` : ""}.
              {extras > 0 && extraPrice > 0 ? <> Valor das extras: <strong>{brl(extrasCost)}</strong>.</> : null}
              {included > 0 && selected.length < included ? <> Ainda dá para escolher mais {included - selected.length} sem custo.</> : null}
            </p>
            {printUnits > 0 ? (
              <div className="mt-3 rounded-2xl bg-[#f6f1ea] p-3 text-sm text-[#4a4036]">
                <p className="font-semibold">🖨️ Revelação: {printUnits} foto{printUnits > 1 ? "s" : ""}</p>
                <p className="mt-0.5">{printsBySize.map((row) => `${row.qty}× ${row.size}`).join(" • ")}</p>
                <p className="mt-0.5">{printCost > 0 ? <>Valor: <strong>{brl(printCost)}</strong>{printsIncluded ? ` (já ${printsIncluded > 1 ? `descontadas ${printsIncluded} inclusas` : "descontada 1 inclusa"})` : ""}</> : "Inclusas no pacote 💛"}</p>
              </div>
            ) : null}
            {totalToPay > 0 ? <p className="mt-3 text-sm font-semibold text-[#1b1610]">Total a pagar: {brl(totalToPay)} — depois de enviar, já aparece o botão para pagar (Pix ou cartão).</p> : null}
            <label className="mt-4 block text-sm font-medium">
              Algum pedido especial? (opcional)
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Ex.: a foto EME_1230 em preto e branco…" className="mt-1 min-h-[90px] w-full rounded-2xl border border-[#e4dbd0] px-4 py-3 text-sm focus:border-[#a8875a] focus:outline-none" />
            </label>
            {error ? <p className="mt-3 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p> : null}
            <p className="mt-3 text-xs text-[#7a6650]">Depois de enviar, a escolha fica travada. Se precisar mudar, é só me chamar.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={sending} onClick={submit} className="flex-1 rounded-2xl bg-[#1b1610] px-5 py-3.5 font-semibold text-white disabled:opacity-60">{sending ? "Enviando…" : "Enviar escolha"}</button>
              <button type="button" onClick={() => setConfirming(false)} className="rounded-2xl px-4 py-3.5 text-sm text-[#7a6650]">Voltar</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
