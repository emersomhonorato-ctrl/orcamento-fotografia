import { useRef, useState } from "react";
import { EyeOff, ExternalLink, RefreshCw, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/supabase";
import DeliveryThumb from "@/components/DeliveryThumb";
import { driveFolderId } from "@/lib/delivery";
import { trashDriveFile, uploadPhotoToFolder } from "@/lib/driveUpload";

const driveFileUrl = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

// Revisar as fotos de uma entrega: excluir (some da galeria do cliente) ou substituir por outra
export default function DeliveryReview({ item, onClose, onChanged }) {
  const [photos, setPhotos] = useState(Array.isArray(item.photos) ? item.photos : []);
  const [hidden, setHidden] = useState(Array.isArray(item.hidden_photos) ? item.hidden_photos : []);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(60);
  const fileRef = useRef(null);
  const replacing = useRef(null);
  const visibleCount = photos.filter((photo) => !hidden.includes(photo.id)).length;
  const term = query.trim().toLowerCase();
  const filtered = term ? photos.filter((photo) => String(photo.name || "").toLowerCase().includes(term)) : photos;
  const shown = filtered.slice(0, limit);

  async function save(nextPhotos, nextHidden) {
    const { error } = await supabase
      .from("photo_deliveries")
      .update({ photos: nextPhotos, hidden_photos: nextHidden, updated_at: new Date().toISOString() })
      .eq("id", item.id);
    if (error) {
      const missing = /hidden_photos/.test(error.message);
      throw new Error(missing ? "Falta atualizar o banco (arquivo supabase/entrega-revisar.sql)." : error.message);
    }
    setPhotos(nextPhotos);
    setHidden(nextHidden);
    onChanged?.();
  }

  async function removePhoto(photo) {
    if (!window.confirm(`Excluir a foto ${photo.name}?\n\nEla sai da galeria do cliente na hora.`)) return;
    setBusyId(photo.id);
    setNotice(null);
    try {
      const nextHidden = [...new Set([...hidden, photo.id])];
      await save(photos, nextHidden);
      try {
        await trashDriveFile(photo.id);
        await save(photos.filter((p) => p.id !== photo.id), nextHidden);
        setNotice({ ok: true, text: `${photo.name} foi excluída da galeria e foi para a lixeira do Drive.` });
      } catch {
        setNotice({
          ok: true,
          text: `${photo.name} saiu da galeria do cliente. Ela continua na pasta do Drive (que o cliente abre em “Baixar todas”); se quiser tirar de lá também, apague no Drive.`,
          link: driveFileUrl(photo.id),
        });
      }
    } catch (error) {
      setNotice({ ok: false, text: `Não consegui excluir: ${error.message}` });
    }
    setBusyId("");
  }

  async function restorePhoto(photo) {
    setBusyId(photo.id);
    setNotice(null);
    try {
      await save(photos, hidden.filter((id) => id !== photo.id));
      setNotice({ ok: true, text: `${photo.name} voltou para a galeria do cliente.` });
    } catch (error) {
      setNotice({ ok: false, text: `Não consegui mostrar de novo: ${error.message}` });
    }
    setBusyId("");
  }

  function askReplace(photo) {
    replacing.current = photo;
    fileRef.current?.click();
  }

  async function replacePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const photo = replacing.current;
    if (!file || !photo) return;
    const folderId = driveFolderId(item.drive_url);
    if (!folderId) return setNotice({ ok: false, text: "Esta entrega não tem uma pasta do Drive." });
    setBusyId(photo.id);
    setNotice({ ok: true, text: `Enviando ${file.name}…` });
    let newId = "";
    try {
      newId = await uploadPhotoToFolder(file, folderId);
    } catch {
      setBusyId("");
      return setNotice({
        ok: false,
        text: "O app não tem permissão para enviar fotos nesta pasta (ela não foi criada pelo app). Coloque a foto nova direto na pasta do Drive, toque em “Atualizar fotos” e exclua a antiga aqui.",
        link: item.drive_url,
      });
    }
    try {
      const nextPhotos = photos.map((p) => (p.id === photo.id ? { id: newId, name: file.name } : p));
      const nextHidden = [...new Set([...hidden, photo.id])];
      await save(nextPhotos, nextHidden);
      let trashed = true;
      try {
        await trashDriveFile(photo.id);
      } catch {
        trashed = false;
      }
      setNotice({
        ok: true,
        text: `Foto substituída: o cliente já vê ${file.name} no lugar de ${photo.name}.${trashed ? " A antiga foi para a lixeira do Drive." : " A antiga continua na pasta do Drive; apague lá se quiser."}`,
        link: trashed ? "" : driveFileUrl(photo.id),
      });
    } catch (error) {
      setNotice({ ok: false, text: `A foto nova foi enviada, mas não consegui atualizar a galeria: ${error.message}` });
    }
    setBusyId("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Revisar fotos — {item.client_name}</h3>
            <p className="text-xs text-slate-500">
              {visibleCount} foto(s) na galeria do cliente{hidden.length ? ` • ${photos.filter((p) => hidden.includes(p.id)).length} excluída(s)` : ""}. Toque em uma ação embaixo da foto.
            </p>
          </div>
          <button type="button" className="rounded-full p-1 text-slate-400 hover:text-slate-700" aria-label="Fechar" onClick={onClose}><X className="h-5 w-5" /></button>
        </div>

        {notice ? (
          <div className={`mx-4 mt-3 rounded-2xl px-4 py-2 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
            {notice.text}
            {notice.link ? (
              <a href={notice.link} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 font-semibold underline">
                Abrir no Drive <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        ) : null}

        {photos.length > 12 ? (
          <div className="px-4 pt-3">
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setLimit(60); }}
              placeholder="Procurar pelo nome do arquivo (ex.: 1234)"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-violet-400"
            />
          </div>
        ) : null}

        <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-3 overflow-y-auto p-4 sm:grid-cols-3 lg:grid-cols-4">
          {shown.length ? shown.map((photo) => {
            const isHidden = hidden.includes(photo.id);
            const working = busyId === photo.id;
            return (
              <div key={photo.id} className={`flex flex-col overflow-hidden rounded-2xl border ${isHidden ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
                <div className="relative">
                  <DeliveryThumb id={photo.id} size={400} className={`aspect-[4/5] w-full bg-slate-100 object-cover ${isHidden ? "opacity-30 grayscale" : ""}`} />
                  {isHidden ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white"><EyeOff className="h-3 w-3" />Excluída</span>
                  ) : null}
                  {working ? <span className="absolute inset-0 grid place-items-center bg-white/60 text-xs font-semibold text-slate-700">Aguarde…</span> : null}
                </div>
                <p className="truncate px-2 pt-1.5 text-[11px] text-slate-500" title={photo.name}>{photo.name}</p>
                <div className="flex gap-1 p-2 pt-1">
                  {isHidden ? (
                    <Button size="sm" variant="outline" className="h-8 flex-1 rounded-xl text-xs" disabled={Boolean(busyId)} onClick={() => restorePhoto(photo)}>
                      <RotateCcw className="mr-1 h-3.5 w-3.5" />Mostrar
                    </Button>
                  ) : (
                    <>
                      <Button size="sm" variant="outline" className="h-8 flex-1 rounded-xl px-2 text-xs" disabled={Boolean(busyId)} onClick={() => askReplace(photo)}>
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />Substituir
                      </Button>
                      <Button size="sm" variant="outline" className="h-8 rounded-xl px-2 text-xs text-red-600" disabled={Boolean(busyId)} title="Excluir" onClick={() => removePhoto(photo)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          }) : (
            <p className="col-span-full rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-600">
              {photos.length ? "Nenhuma foto com esse nome." : "Esta entrega ainda não tem a lista de fotos. Toque em “Atualizar fotos” no cartão da entrega."}
            </p>
          )}
          {filtered.length > shown.length ? (
            <div className="col-span-full flex justify-center py-2">
              <Button variant="outline" className="rounded-xl" onClick={() => setLimit((current) => current + 60)}>
                Mostrar mais ({filtered.length - shown.length} restantes)
              </Button>
            </div>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={replacePhoto} />
      </div>
    </div>
  );
}
