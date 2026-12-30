import { formatCurrency, formatDateBR } from "@/utils/formatters";

// Link de aprovação de casamento: mesma cara da página de proposta do site e do PDF.
// Capa com foto, "quem somos", como trabalhamos, pacotes (escuro com o destaque em creme),
// adicionais, por que nós, perguntas e, no fim, contrato + aprovação (vêm prontos de fora).

const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif" };
const LOGO_WHITE = "/emerson-honorato-logo.png";

const lines = (text) =>
  String(text || "")
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

const money = (value) => formatCurrency(value).replace(/,00$/, "");

function Photo({ photo, className = "", style = {} }) {
  if (!photo?.src) return <div className={`bg-[#e7ddd0] ${className}`} style={style} />;
  return <img src={photo.src} alt="" loading="lazy" className={`object-cover ${className}`} style={{ objectPosition: photo.focus || "50% 40%", ...style }} />;
}

function Kicker({ children, className = "" }) {
  return <p className={`text-[11px] font-medium uppercase tracking-[0.32em] ${className}`}>{children}</p>;
}

export default function WeddingProposalView({ snap, data, packages, pickedIndex, onPick, total, approveRef, approvalSections, wa, expired, extrasOptions = [], extrasPicked = [], onToggleExtra = () => {} }) {
  const w = snap.wedding || {};
  const photos = w.photos || {};
  const hero = photos.hero || [];
  const cover = hero[0];
  const about = photos.about?.[0] || { src: "/images/quem-somos.jpg", focus: "50% 35%" };
  const processPhoto = photos.intro?.[1] || hero[5];
  const proofPhotos = photos.proof?.length ? photos.proof : w.kind === "quinze" ? [] : snap.proof?.photos?.map((src) => ({ src, focus: snap.proof?.focus?.[src] })) || [];
  const contactPhoto = photos.intro?.[0] || hero[3];
  // sem pacotes no orçamento, mostra os da página do site (só para ver)
  const cards = packages.length ? packages : w.packages || [];
  const canPick = packages.length > 0;
  const extras = (snap.items || []).filter((item) => !item.fromPackage && item.unitPrice && canPick);
  const pct = Number((String(snap.paymentTerms || "").match(/(\d{1,3})\s*%/) || [])[1] || 0);
  const dateLine = [snap.eventDate ? formatDateBR(snap.eventDate) : "", snap.location].filter(Boolean).join("  •  ");

  // linha de adicional/álbum que o cliente pode marcar
  const optionIndex = (name) => extrasOptions.findIndex((option) => option.name === name);
  const canAdd = canPick && !expired;
  const PriceRow = ({ name, value }) => {
    const index = optionIndex(name);
    const added = index >= 0 && extrasPicked.includes(index);
    return (
      <li className={`flex items-center justify-between gap-3 py-3.5 ${added ? "bg-[#fbf6ea] -mx-3 px-3" : ""}`}>
        <span className="text-xl leading-tight" style={SERIF}>{name}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-lg" style={SERIF}>{value}</span>
          {canAdd && index >= 0 ? (
            <button
              type="button"
              onClick={() => onToggleExtra(index)}
              aria-pressed={added}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${added ? "bg-[#a68454] text-white" : "border border-[#cdb48c] text-[#7d6340] hover:bg-[#fbf6ea]"}`}
            >
              {added ? "✓ Incluído" : "+ Incluir"}
            </button>
          ) : null}
        </span>
      </li>
    );
  };
  const pickedExtras = extrasPicked.map((index) => extrasOptions[index]).filter(Boolean);

  const choose = (index) => {
    if (canPick) onPick(index);
    approveRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#f4eee6] text-[#221e1b]">
      {/* Capa */}
      <header className="relative flex min-h-[92svh] flex-col items-center justify-end overflow-hidden px-6 pb-14 pt-10 text-center text-white">
        {cover?.src ? <Photo photo={cover} className="absolute inset-0 h-full w-full" /> : <div className="absolute inset-0 bg-[#1f1c19]" />}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,11,9,.55)_0%,rgba(14,11,9,0)_22%,rgba(14,11,9,0)_45%,rgba(14,11,9,.65)_75%,rgba(14,11,9,.88)_100%)]" />
        <img src={LOGO_WHITE} alt="Emerson Honorato Retratos" className="absolute left-1/2 top-8 h-24 w-24 -translate-x-1/2 object-contain" />
        <div className="relative max-w-xl">
          <Kicker className="text-white/80">{w.heroTitle}{w.year ? ` • ${w.year}` : ""}</Kicker>
          <h1 className="mt-3 text-5xl italic leading-[1.05] sm:text-6xl" style={SERIF}>Para {snap.clientName || "vocês"}</h1>
          {w.heroText ? <p className="mx-auto mt-4 max-w-md text-xl italic leading-snug text-white/85" style={SERIF}>{w.heroText}</p> : null}
          {dateLine ? <p className="mt-6 text-[11px] uppercase tracking-[0.28em] text-white/70">{dateLine}</p> : null}
          <p className="mt-8 text-[11px] uppercase tracking-[0.3em] text-white/50">Role para ver a proposta ↓</p>
        </div>
      </header>

      {/* Quem somos */}
      <section className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        <div className="grid items-center gap-8 sm:grid-cols-[0.9fr_1.1fr]">
          <Photo photo={about} className="mx-auto aspect-[3/4] w-full max-w-[300px] rounded-[999px]" />
          <div>
            <Kicker className="text-[#8a7d70]">{w.kicker || "Fotógrafos de casamento"}</Kicker>
            <h2 className="mt-2 text-4xl leading-tight sm:text-5xl" style={SERIF}>Oi, nós somos Emerson e Isabel</h2>
            <p className="mt-4 text-xl italic leading-snug text-[#5a4f45]" style={SERIF}>{w.intro}</p>
            {lines(w.aboutText).map((paragraph, i) => (
              <p key={i} className="mt-3 text-[15px] leading-7 text-[#54493f]">{paragraph}</p>
            ))}
          </div>
        </div>
      </section>

      {/* Como trabalhamos */}
      {w.process?.length ? (
        <section className="bg-[#fbf8f4] px-6 py-16 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <Kicker className="text-center text-[#8a7d70]">Como trabalhamos</Kicker>
            <h2 className="mt-2 text-center text-4xl italic sm:text-5xl" style={SERIF}>{w.processTitle}</h2>
            <div className="mt-10 grid gap-8 sm:grid-cols-[1fr_0.8fr] sm:items-center">
              <ol className="divide-y divide-[#e6dccf] border-y border-[#e6dccf]">
                {w.process.map((step, i) => (
                  <li key={i} className="flex gap-4 py-4">
                    <span className="pt-1.5 text-[11px] tracking-[0.2em] text-[#a68454]">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="block text-2xl" style={SERIF}>{step.title}</span>
                      {step.text ? <span className="mt-0.5 block text-sm leading-6 text-[#5f554b]">{step.text}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
              {processPhoto ? <Photo photo={processPhoto} className="mx-auto aspect-[4/5] w-full max-w-[320px] rounded-t-[999px]" /> : null}
            </div>
            {Array.isArray(snap.timeline) && snap.timeline.length ? (
              <div className="mt-12">
                <Kicker className="text-center text-[#a68454]">Prazos</Kicker>
                <ol className="mt-6 grid gap-6" style={{ gridTemplateColumns: `repeat(${snap.timeline.length}, minmax(0, 1fr))` }}>
                  {snap.timeline.map((step, i) => (
                    <li key={i} className="relative text-center">
                      {i < snap.timeline.length - 1 ? <span className="absolute left-1/2 top-[7px] h-px w-[calc(100%+1.5rem)] bg-[#cdb48c]" aria-hidden="true" /> : null}
                      <span className={`relative mx-auto block h-[15px] w-[15px] rounded-full border-2 border-[#a68454] ${i === snap.timeline.length - 1 ? "bg-[#a68454]" : "bg-[#fbf8f4]"}`} />
                      <span className="mt-3 block text-lg leading-tight" style={SERIF}>{step.title}</span>
                      <span className="mt-1 block text-[11px] leading-4 text-[#7c7066]">{step.text}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Pacotes */}
      <section className="bg-[#1f1c19] px-4 py-16 text-[#f3ece2] sm:py-20">
        <div className="mx-auto max-w-6xl">
          <Kicker className="text-center text-[#c4a46e]">{canPick ? "Escolham o pacote" : "Pacotes"}</Kicker>
          <h2 className="mt-2 text-center text-4xl sm:text-5xl" style={SERIF}>{w.packagesTitle}</h2>
          {w.packagesText ? <p className="mx-auto mt-4 max-w-xl text-center text-[15px] leading-7 text-white/65">{w.packagesText}</p> : null}
          <div className="mt-14 grid gap-6 lg:grid-cols-3 lg:items-center">
            {cards.map((pkg, i) => {
              const featured = Boolean(pkg.highlight);
              const picked = canPick && i === pickedIndex;
              const subtitle = w.subtitles?.[i] || "";
              return (
                <article
                  key={i}
                  className={`relative flex flex-col rounded-[30px] border px-7 pb-8 pt-10 transition ${featured ? "border-[#c4a46e] bg-[#f6f1e9] text-[#221e1b] lg:py-12" : "border-white/10 bg-[#282521]"} ${picked ? "ring-2 ring-[#c4a46e] ring-offset-4 ring-offset-[#1f1c19]" : ""}`}
                >
                  {featured ? (
                    <span className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#c4a46e] px-6 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#221e1b]">Mais escolhido</span>
                  ) : null}
                  <p className={`text-[12px] uppercase tracking-[0.32em] ${featured ? "text-[#7d7268]" : "text-white/55"}`}>Proposta {String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-1 text-5xl leading-none" style={SERIF}>{pkg.name}</h3>
                  {subtitle ? <p className={`mt-3 text-[15px] ${featured ? "text-[#6b6057]" : "text-white/65"}`}>{subtitle}</p> : null}
                  <ul className="mt-6 space-y-3">
                    {lines(pkg.items).map((line, k) => (
                      <li key={k} className="flex gap-3 text-[15px] leading-6">
                        <span className="text-[#c4a46e]">+</span>
                        <span className={featured ? "text-[#2c2723]" : "text-white/90"}>{line}</span>
                      </li>
                    ))}
                  </ul>
                  <div className={`mt-8 border-t pt-6 ${featured ? "border-[#dccdb6]" : "border-[#c4a46e]/30"}`}>
                    <p className="text-5xl" style={SERIF}>{money(pkg.price)}</p>
                    {pct > 0 && pct < 100 ? (
                      <p className={`mt-2 text-[12px] leading-5 ${featured ? "text-[#7d7268]" : "text-white/50"}`}>Sinal de {pct}% ({money((pkg.price * pct) / 100)}) para reservar • restante parcelado {w.until || "até o casamento"}</p>
                    ) : null}
                    {!expired ? (
                      <button
                        type="button"
                        onClick={() => choose(i)}
                        className={`mt-6 w-full rounded-full px-5 py-3.5 text-[12px] font-semibold uppercase tracking-[0.22em] transition ${picked ? "bg-[#c4a46e] text-[#221e1b]" : featured ? "bg-[#221e1b] text-[#f6f1e9] hover:bg-black" : "border border-white/30 text-white hover:bg-white/10"}`}
                      >
                        {picked ? "✓ Pacote escolhido" : "Quero este pacote"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          {w.packagesNote ? <p className="mx-auto mt-10 max-w-xl text-center text-sm text-white/50">{w.packagesNote}</p> : null}
        </div>
      </section>

      {/* Adicionais e álbuns */}
      <section className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        <Kicker className="text-center text-[#8a7d70]">Para acrescentar à sua cobertura</Kicker>
        <h2 className="mt-2 text-center text-4xl italic sm:text-5xl" style={SERIF}>{w.addonsTitle}</h2>
        {canAdd && extrasOptions.length ? <p className="mt-3 text-center text-sm text-[#7c7066]">Toque em <strong>+ Incluir</strong> no que quiserem acrescentar: o valor já entra no total da proposta.</p> : null}
        <ul className="mt-8 divide-y divide-[#e2d7c9] border-y border-[#e2d7c9]">
          {(w.addons || []).map(([name, value], i) => (
            <PriceRow key={i} name={name} value={value} />
          ))}
        </ul>
        {extras.length ? (
          <div className="mt-8 rounded-3xl bg-[#fbf8f4] p-5">
            <Kicker className="text-[#a68454]">Já incluído na sua proposta</Kicker>
            <ul className="mt-3 space-y-2">
              {extras.map((item, i) => (
                <li key={i} className="flex justify-between gap-4 text-[15px]">
                  <span>{item.name}{item.quantity > 1 ? ` × ${item.quantity}` : ""}</span>
                  <span className={item.unitPrice < 0 ? "text-emerald-700" : ""}>{item.unitPrice < 0 ? "− " : ""}{money(Math.abs(item.unitPrice * (item.quantity || 1)))}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {w.albums?.length ? (
          <>
            <Kicker className="mt-14 text-center text-[#a68454]">{w.albumsTitle}</Kicker>
            {w.albumsText ? <p className="mx-auto mt-3 max-w-lg text-center text-lg italic leading-snug text-[#5a4f45]" style={SERIF}>{w.albumsText}</p> : null}
            <ul className="mt-6 divide-y divide-[#e2d7c9] border-y border-[#e2d7c9]">
              {w.albums.map(([name, value], i) => (
                <PriceRow key={i} name={name} value={value} />
              ))}
            </ul>
          </>
        ) : null}
        <div className="mt-10 text-center">
          <a href={wa(`Olá! Quero montar meu pacote de ${w.event || "casamento"} com adicionais.`)} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-[#221e1b] px-6 py-3 text-[12px] font-semibold uppercase tracking-[0.22em]">Montar meu pacote pelo WhatsApp</a>
        </div>
      </section>

      {/* Por que nós */}
      <section className="bg-[#fbf8f4] px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl tracking-[0.18em] sm:text-4xl" style={SERIF}>POR QUE NÓS?</h2>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {(snap.proof?.metrics || []).map((metric) => (
              <div key={metric.value}>
                <p className="text-3xl" style={SERIF}>{String(metric.value).replace("★", "").trim()}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#8a7d70]">{metric.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 space-y-6">
            {[
              ...(w.reasons?.length
                ? w.reasons.map((step) => [step.title, step.text])
                : [
                    ["Sempre juntos", "Emerson e Isabel fotografam cada casamento lado a lado: dois olhares, nenhum momento perdido."],
                    ["Documental e leve", "As coisas acontecem do jeito de vocês. Dirigimos só nos momentos certos."],
                  ]),
              [w.exclusiveTitle, w.exclusiveText],
            ]
              .filter(([title]) => title)
              .map(([title, text]) => (
                <div key={title}>
                  <p className="text-xl uppercase italic tracking-[0.12em]" style={SERIF}>{title}</p>
                  <p className="mx-auto mt-1 max-w-lg text-[15px] leading-7 text-[#5f554b]">{text}</p>
                </div>
              ))}
          </div>
          {proofPhotos.length ? (
            <div className="mt-10 grid grid-cols-[1.5fr_1fr] gap-2">
              <Photo photo={proofPhotos[0]} className={`h-full w-full ${proofPhotos.length > 1 ? "row-span-2" : "col-span-2 aspect-[4/3]"}`} />
              {proofPhotos.slice(1, 3).map((p, i) => (
                <Photo key={i} photo={p} className="aspect-[4/3] w-full" />
              ))}
            </div>
          ) : null}
          {snap.proof?.testimonial ? (
            <blockquote className="mt-10">
              <p className="text-2xl italic leading-snug text-[#3d352e]" style={SERIF}>“{snap.proof.testimonial.text}”</p>
              <footer className="mt-3 text-[11px] uppercase tracking-[0.24em] text-[#8a7d70]">{snap.proof.testimonial.author} • ★★★★★ no Google</footer>
            </blockquote>
          ) : null}
        </div>
      </section>

      {/* Perguntas */}
      {w.faq?.length ? (
        <section className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
          <Kicker className="text-center text-[#8a7d70]">Perguntas frequentes</Kicker>
          <h2 className="mt-2 text-center text-4xl italic sm:text-5xl" style={SERIF}>Antes de reservar</h2>
          <div className="mt-8 divide-y divide-[#e2d7c9] border-y border-[#e2d7c9]">
            {w.faq.map(([q, a], i) => (
              <details key={i} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-xl" style={SERIF}>
                  {q}
                  <span className="text-2xl text-[#a68454] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-[15px] leading-7 text-[#5f554b]">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {/* Resumo + contrato + aprovação */}
      <div ref={approveRef} className="scroll-mt-4 bg-[#f4eee6] px-4 pb-16">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-[28px] bg-[#1f1c19] px-6 py-6 text-[#f3ece2]">
            <Kicker className="text-[#c4a46e]">Resumo da proposta</Kicker>
            <div className="mt-3 flex items-end justify-between gap-4">
              <div>
                <p className="text-2xl" style={SERIF}>{canPick ? `Pacote ${packages[pickedIndex]?.name || ""}` : snap.eventType}</p>
                <p className="mt-1 text-xs text-white/55">
                  {[snap.eventDate ? formatDateBR(snap.eventDate) : "", data?.expires_at ? `${expired ? "venceu em" : "válida até"} ${formatDateBR(data.expires_at)}` : ""].filter(Boolean).join(" • ")}
                </p>
              </div>
              <p className="text-4xl" style={SERIF}>{money(total)}</p>
            </div>
            {pickedExtras.length ? (
              <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm text-white/75">
                {pickedExtras.map((extra, i) => (
                  <li key={i} className="flex justify-between gap-3"><span>+ {extra.name}</span><span>{money(extra.price)}</span></li>
                ))}
              </ul>
            ) : null}
            {canPick && packages.length > 1 ? <p className="mt-3 text-xs text-white/50">Quer outro pacote? Toque em “Quero este pacote” no pacote que preferir, lá em cima.</p> : null}
          </div>
          {approvalSections}
        </div>
      </div>

      {/* Contato */}
      <footer className="bg-[#1a1816] px-6 py-16 text-center text-[#efe7dc]">
        <img src={LOGO_WHITE} alt="" className="mx-auto h-20 w-20 object-contain" />
        {contactPhoto ? (
          <div className="mx-auto mt-8 max-w-md bg-[#faf7f2] p-2">
            <Photo photo={contactPhoto} className="aspect-[4/3] w-full" />
          </div>
        ) : null}
        <Kicker className="mt-10 text-white/50">{w.ctaTitle}</Kicker>
        <p className="mx-auto mt-3 max-w-md text-3xl italic leading-tight" style={SERIF}>{snap.clientName ? `${String(snap.clientName).split(/\s+/)[0]}, vamos reservar a sua data?` : w.kind === "quinze" ? "Reserve a data da festa" : "Reserve a data do seu casamento"}</p>
        {w.ctaText ? <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/60">{w.ctaText}</p> : null}
        <a href={wa(`Olá! Vi a proposta de ${w.event || "casamento"} e quero conversar.`)} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex rounded-full border border-[#efe7dc] px-7 py-3.5 text-[12px] font-semibold uppercase tracking-[0.22em]">Chamar no WhatsApp</a>
        {snap.studioInstagram ? <p className="mt-6 text-xs uppercase tracking-[0.22em] text-white/50">{snap.studioInstagram}</p> : null}
      </footer>
    </div>
  );
}
