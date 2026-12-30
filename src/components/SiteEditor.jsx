import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, ImageUp, RotateCcw, Save } from "lucide-react";
import { supabase } from "@/supabase";
import { Button } from "@/components/ui/button";
import SiteNumeros from "@/components/SiteNumeros";
import { defaultContent, fieldGroups, imageConfigs, proposalPhotoDefaults, proposalPhotoSlots, readPhotoList } from "../../site/src/content.js";

const SITE_URL = "https://emersonhonoratoretratos.com.br";
const SLUG = "main";

const ASPECTO = {
  "image-preview-tall": "0.9 / 1.5",
  "image-preview-wide": "1.9 / 1",
  "image-preview-gallery": "1 / 1",
  "image-preview-gallery-tall": "1 / 1.9",
  "image-preview-gallery-wide": "2 / 1",
};

// "center 42%" → { x: 50, y: 42 }
const PALAVRAS = { left: 0, top: 0, center: 50, right: 100, bottom: 100 };
function lerPosicao(texto) {
  const partes = String(texto || "center center").trim().split(/\s+/);
  const valor = (p) => (p in PALAVRAS ? PALAVRAS[p] : Number.parseFloat(p));
  let x = valor(partes[0] ?? "center");
  let y = valor(partes[1] ?? "center");
  if (partes.length === 1 && (partes[0] === "top" || partes[0] === "bottom")) {
    y = x;
    x = 50;
  }
  return { x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 50 };
}
const lerZoom = (v) => {
  const n = Number.parseFloat(String(v ?? "100"));
  return Number.isFinite(n) ? Math.min(220, Math.max(60, n)) : 100;
};

// Reduz a foto (igual ao painel antigo do site) para não pesar no carregamento
function reduzirFoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não consegui ler a foto."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Esse arquivo não parece ser uma foto."));
      img.onload = () => {
        const escala = Math.min(1, 1200 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function FotoCard({ config, conteudo, onChange }) {
  const { key, label, fallback, positionKey, zoomKey, previewClass } = config;
  const inputRef = useRef(null);
  const [erro, setErro] = useState("");
  const src = conteudo[key] || fallback;
  const pos = lerPosicao(conteudo[positionKey]);
  const zoom = lerZoom(conteudo[zoomKey]);
  const ehPadrao = !conteudo[key] || conteudo[key] === fallback;

  async function trocar(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro("");
    try {
      onChange({ [key]: await reduzirFoto(file), [positionKey]: "50% 50%", [zoomKey]: "100" });
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-3">
      <p className="mb-2 text-sm font-semibold text-stone-800">{label}</p>
      <div className="mx-auto max-h-72 overflow-hidden rounded-xl bg-stone-100" style={{ aspectRatio: ASPECTO[previewClass] || "1 / 1", maxWidth: "100%" }}>
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          style={{ objectPosition: `${pos.x}% ${pos.y}%`, transform: `scale(${(zoom / 100).toFixed(2)})` }}
        />
      </div>
      <div className="mt-3 space-y-2 text-xs text-stone-600">
        <label className="flex items-center gap-2">
          <span className="w-20 shrink-0">Para os lados</span>
          <input type="range" min="0" max="100" value={Math.round(pos.x)} className="w-full accent-[#7f274f]" onChange={(e) => onChange({ [positionKey]: `${e.target.value}% ${Math.round(pos.y)}%` })} />
        </label>
        <label className="flex items-center gap-2">
          <span className="w-20 shrink-0">Para cima/baixo</span>
          <input type="range" min="0" max="100" value={Math.round(pos.y)} className="w-full accent-[#7f274f]" onChange={(e) => onChange({ [positionKey]: `${Math.round(pos.x)}% ${e.target.value}%` })} />
        </label>
        <label className="flex items-center gap-2">
          <span className="w-20 shrink-0">Zoom {Math.round(zoom)}%</span>
          <input type="range" min="60" max="220" value={Math.round(zoom)} className="w-full accent-[#7f274f]" onChange={(e) => onChange({ [zoomKey]: e.target.value })} />
        </label>
      </div>
      {erro ? <p className="mt-2 text-xs text-red-600">{erro}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          <ImageUp className="mr-1 h-4 w-4" />Trocar foto
        </Button>
        {!ehPadrao ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ [key]: fallback })}>
            Usar a original
          </Button>
        ) : null}
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={trocar} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fotos da proposta: trocar a foto (vai para o Supabase, pasta pública) e tocar no rosto para marcar o foco
const PHOTO_BUCKET = "entregas";

function fotoParaBlob(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onerror = () => reject(new Error("Esse arquivo não parece ser uma foto."));
    img.onload = () => {
      const escala = Math.min(1, 1800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Não consegui preparar a foto."))), "image/jpeg", 0.82);
    };
    img.src = url;
  });
}

function FotoProposta({ foto, aspect, onTrocar, onFoco, onOriginal, enviando, mudou }) {
  const inputRef = useRef(null);
  const [x, y] = String(foto.focus || "50% 40%").split(/\s+/).map((v) => Number.parseFloat(v));
  function marcar(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = Math.round(((e.clientX - r.left) / r.width) * 100);
    const py = Math.round(((e.clientY - r.top) / r.height) * 100);
    onFoco(`${Math.min(100, Math.max(0, px))}% ${Math.min(100, Math.max(0, py))}%`);
  }
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-2.5">
      <button type="button" onClick={marcar} className="relative block w-full overflow-hidden rounded-xl bg-stone-900" title="Toque no rosto para marcar o foco">
        <img src={foto.src} alt="" className="block w-full" />
        <span className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#7f274f]/70 shadow" style={{ left: `${x}%`, top: `${y}%` }} />
      </button>
      <p className="mt-1.5 text-[11px] text-stone-500">Toque no rosto para marcar o foco. Como fica:</p>
      <div className="mt-1 overflow-hidden rounded-lg bg-stone-100" style={{ aspectRatio: aspect }}>
        <img src={foto.src} alt="" className="h-full w-full object-cover" style={{ objectPosition: foto.focus }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button type="button" variant="outline" size="sm" disabled={enviando} onClick={() => inputRef.current?.click()}>
          <ImageUp className="mr-1 h-4 w-4" />{enviando ? "Enviando…" : "Trocar foto"}
        </Button>
        {mudou ? (
          <Button type="button" variant="ghost" size="sm" onClick={onOriginal}>Usar a original</Button>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onTrocar(file);
          }}
        />
      </div>
    </div>
  );
}

function FotosDaProposta({ conteudo, onChange }) {
  const [enviando, setEnviando] = useState("");
  const [erro, setErro] = useState("");
  const listaDe = (slot) => {
    const lista = readPhotoList(conteudo[slot.key], proposalPhotoDefaults[slot.key]);
    const padrao = readPhotoList(proposalPhotoDefaults[slot.key]);
    return Array.from({ length: slot.count }, (_, i) => lista[i] || padrao[i]).filter(Boolean);
  };
  const gravar = (slot, lista) => onChange({ [slot.key]: lista.map((f) => `${f.src} | ${f.focus}`).join("\n") });

  async function trocar(slot, index, file) {
    setErro("");
    setEnviando(`${slot.key}-${index}`);
    try {
      const blob = await fotoParaBlob(file);
      const path = `site/proposta/${slot.key}-${index}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
      const lista = listaDe(slot);
      lista[index] = { src: data.publicUrl, focus: "50% 40%" };
      gravar(slot, lista);
    } catch (err) {
      setErro(`Não consegui enviar a foto: ${err.message}`);
    }
    setEnviando("");
  }

  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-stone-500">Fotos da proposta</h3>
      <p className="mb-3 text-xs text-stone-500">Troque as fotos da página de proposta de casamento e das propostas do app (casamento e 15 anos). Depois toque no rosto de cada foto para o corte não cortar ninguém, e toque em <strong>Salvar</strong>.</p>
      {erro ? <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null}
      <div className="space-y-5">
        {proposalPhotoSlots.map((slot) => {
          const lista = listaDe(slot);
          const padrao = readPhotoList(proposalPhotoDefaults[slot.key]);
          return (
            <div key={slot.key}>
              <p className={`${slot.hint ? "" : "mb-2 "}text-sm font-semibold text-stone-800`}>{slot.label}</p>
              {slot.hint ? <p className="mb-2 text-xs text-stone-500">{slot.hint}</p> : null}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                {lista.map((foto, i) => (
                  <FotoProposta
                    key={i}
                    foto={foto}
                    aspect={slot.aspect}
                    enviando={enviando === `${slot.key}-${i}`}
                    mudou={Boolean(padrao[i]) && (foto.src !== padrao[i].src || foto.focus !== padrao[i].focus)}
                    onTrocar={(file) => trocar(slot, i, file)}
                    onFoco={(focus) => {
                      const nova = [...lista];
                      nova[i] = { ...nova[i], focus };
                      gravar(slot, nova);
                    }}
                    onOriginal={() => {
                      const nova = [...lista];
                      nova[i] = padrao[i];
                      gravar(slot, nova);
                    }}
                  />
                ))}
                {Array.from({ length: Math.max(0, slot.count - lista.length) }, (_, k) => {
                  const index = lista.length + k;
                  return (
                    <label key={`vazio-${index}`} className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-3 text-center text-xs text-stone-500 ${k > 0 ? "opacity-60" : ""}`}>
                      <ImageUp className="mb-1.5 h-5 w-5" />
                      {enviando === `${slot.key}-${index}` ? "Enviando…" : `Adicionar ${index + 1}ª foto`}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) trocar(slot, lista.length, file);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Aba "Site": edita os textos e as fotos de emersonhonoratoretratos.com.br
export default function SiteEditor({ clients = [], records = [], crm = {} }) {
  const [salvo, setSalvo] = useState(null); // conteúdo como está no ar
  const [conteudo, setConteudo] = useState(null);
  const [podeEditar, setPodeEditar] = useState(true);
  const [status, setStatus] = useState("carregando");
  const [aviso, setAviso] = useState("");
  const [atualizadoEm, setAtualizadoEm] = useState("");

  useEffect(() => {
    let ativo = true;
    (async () => {
      const [{ data, error }, admin] = await Promise.all([
        supabase.from("landing_content").select("content, updated_at").eq("slug", SLUG).maybeSingle(),
        supabase.rpc("is_landing_admin"),
      ]);
      if (!ativo) return;
      if (error) {
        setStatus("erro");
        return;
      }
      const atual = { ...defaultContent, ...(data?.content || {}) };
      setSalvo(atual);
      setConteudo(atual);
      setAtualizadoEm(data?.updated_at || "");
      setPodeEditar(admin.error ? true : Boolean(admin.data));
      setStatus("pronto");
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const alterado = useMemo(() => {
    if (!salvo || !conteudo) return false;
    return Object.keys({ ...salvo, ...conteudo }).some((k) => String(salvo[k] ?? "") !== String(conteudo[k] ?? ""));
  }, [salvo, conteudo]);

  const mudar = (campos) => {
    setAviso("");
    setConteudo((atual) => ({ ...atual, ...campos }));
  };

  async function salvar() {
    setStatus("salvando");
    setAviso("");
    const agora = new Date().toISOString();
    const { error } = await supabase.from("landing_content").upsert({ slug: SLUG, content: conteudo, updated_at: agora }, { onConflict: "slug" });
    if (error) {
      setStatus("pronto");
      setAviso("Não consegui salvar. Confira a internet e tente de novo.");
      return;
    }
    setSalvo(conteudo);
    setAtualizadoEm(agora);
    setStatus("pronto");
    setAviso("Salvo! O site já mostra as alterações.");
  }

  if (status === "carregando") return <p className="py-10 text-center text-sm text-stone-500">Abrindo o site…</p>;
  if (status === "erro" || !conteudo) return <p className="py-10 text-center text-sm text-red-600">Não consegui carregar o conteúdo do site. Tente de novo em instantes.</p>;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Site</h2>
          <p className="text-sm text-stone-500">
            Textos e fotos de emersonhonoratoretratos.com.br
            {atualizadoEm ? ` • última alteração em ${new Date(atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}
          </p>
        </div>
        <a href={SITE_URL} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm text-[#7f274f] hover:underline">
          Abrir o site <ExternalLink className="h-4 w-4" />
        </a>
        <a href={`${SITE_URL.replace(/\/$/, "")}/proposta-casamento`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-[#7f274f] hover:underline">
          Proposta de casamento <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      {!podeEditar ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Este login não tem permissão para alterar o site. Dá para ver, mas o botão Salvar não vai funcionar.
        </p>
      ) : null}

      <section>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">Números do site</h3>
        <SiteNumeros clients={clients} records={records} crm={crm} />
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">Fotos</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {imageConfigs.map((config) => (
            <FotoCard key={config.key} config={config} conteudo={conteudo} onChange={mudar} />
          ))}
        </div>
      </section>

      <FotosDaProposta conteudo={conteudo} onChange={mudar} />

      {fieldGroups.map((grupo) => (
        <section key={grupo.title}>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">{grupo.title}</h3>
          <div className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 md:grid-cols-2">
            {grupo.fields.map(([key, label]) => {
              const valor = conteudo[key] ?? "";
              const longo = String(valor).length > 60 || /Text|Title|quote|testimonial/.test(key);
              return (
                <label key={key} className={`block text-sm ${longo ? "md:col-span-2" : ""}`}>
                  <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
                  {longo ? (
                    <textarea value={valor} rows={3} onChange={(e) => mudar({ [key]: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-[#7f274f]" />
                  ) : (
                    <input value={valor} onChange={(e) => mudar({ [key]: e.target.value })} className="h-10 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#7f274f]" />
                  )}
                </label>
              );
            })}
          </div>
        </section>
      ))}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <p className={`text-sm ${aviso.startsWith("Salvo") ? "text-emerald-700" : aviso ? "text-red-600" : "text-stone-500"}`}>
          {aviso || (alterado ? "Você tem alterações que ainda não foram salvas." : "Tudo salvo.")}
        </p>
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" disabled={!alterado || status === "salvando"} onClick={() => { setConteudo(salvo); setAviso(""); }}>
            <RotateCcw className="mr-1 h-4 w-4" />Desfazer
          </Button>
          <Button type="button" disabled={!alterado || status === "salvando"} onClick={salvar} className="bg-[#7f274f] text-white hover:bg-[#6a1f42]">
            <Save className="mr-1 h-4 w-4" />{status === "salvando" ? "Salvando…" : "Salvar no site"}
          </Button>
        </div>
      </div>
    </div>
  );
}
