// Página "Proposta de casamento" (emersonhonoratoretratos.com.br/proposta-casamento)
// Textos e valores vêm da aba Site do app (landing_content, slug "main"); sem internet usa o padrão.
import "./proposta.css";
import { supabase, supabaseConfigured } from "./supabase.js";
import { defaultContent, ensaioPhotos, focusOf, galleryPhotos } from "./content.js";

const root = document.querySelector("#proposta");
const LOGO = "/emerson-honorato-logo.png";

const esc = (text) =>
  String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const lines = (text) => String(text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
const pairs = (text) =>
  lines(text).map((line) => {
    const at = line.lastIndexOf("|");
    return at > 0 ? [line.slice(0, at).trim(), line.slice(at + 1).trim()] : [line, ""];
  });

function whatsappLink(content, message) {
  const base = String(content.whatsappUrl || "https://wa.me/5548999652317").split("?")[0];
  return `${base}?text=${encodeURIComponent(message)}`;
}

function render(c) {
  const wa = whatsappLink(c, `Olá, Emerson e Isabel! Vi a proposta de casamento ${c.wedHeroYear || ""} e quero conversar sobre o nosso casamento.`);
  const heroPhotos = [galleryPhotos[10], galleryPhotos[3], galleryPhotos[1], galleryPhotos[9], galleryPhotos[11], galleryPhotos[6]].filter(Boolean);
  const steps = lines(c.wedProcessSteps).map((line) => {
    const at = line.indexOf(":");
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    return at > 0 ? [line.slice(0, at).trim(), cap(line.slice(at + 1).trim())] : [line, ""];
  });
  const packages = [1, 2, 3]
    .map((n) => ({ n, name: c[`wedP${n}Name`], sub: c[`wedP${n}Subtitle`], price: c[`wedP${n}Price`], items: lines(c[`wedP${n}Items`]) }))
    .filter((pkg) => pkg.name);
  const reviews = [
    ["testimonialTwo", "testimonialTwoAuthor"],
    ["testimonialThree", "testimonialThreeAuthor"],
    ["testimonialFive", "testimonialFiveAuthor"],
  ].map(([t, a]) => [c[t], c[a]]).filter(([t]) => t);

  root.innerHTML = `
    <header class="pp-top">
      <img src="${LOGO}" alt="Emerson Honorato Retratos" />
      <a class="pp-top-cta" href="${esc(wa)}" target="_blank" rel="noopener">Falar com a gente</a>
    </header>

    <section class="pp-hero" aria-label="Capa">
      ${heroPhotos.map((photo, i) => `<div class="pp-hero-slide${i === 0 ? " is-on" : ""}" style="background-image:url('${photo.src}');background-position:${focusOf(photo.src)}" role="img" aria-label="${esc(photo.alt)}"></div>`).join("")}
      <div class="pp-hero-body">
        <p class="pp-year">Fotografia de casamento · ${esc(c.wedHeroYear)}</p>
        <h1>${esc(c.wedHeroTitle)}</h1>
        <p class="pp-lead">${esc(c.wedHeroText)}</p>
        <a class="pp-btn pp-btn-gold" href="#pacotes">Ver pacotes</a><a class="pp-btn pp-btn-ghost" href="${esc(wa)}" target="_blank" rel="noopener">Marcar uma conversa</a>
        <div class="pp-dots">${heroPhotos.map((_, i) => `<span class="${i === 0 ? "is-on" : ""}"></span>`).join("")}</div>
      </div>
    </section>

    <section>
      <div class="pp-wrap pp-intro">
        <div>
          <p class="pp-kicker">Emerson e Isabel Honorato</p>
          <h2 class="pp-title">${esc(c.wedIntroTitle)}</h2>
          <p class="pp-text">${esc(c.wedIntroText)}</p>
        </div>
        <div class="pp-intro-photos">
          <img src="${galleryPhotos[4]?.src}" alt="${esc(galleryPhotos[4]?.alt)}" loading="lazy" style="object-position:${focusOf(galleryPhotos[4]?.src)}" />
          <img src="${ensaioPhotos[2]?.src || galleryPhotos[11]?.src}" alt="${esc(ensaioPhotos[2]?.alt || "")}" loading="lazy" style="object-position:${focusOf(ensaioPhotos[2]?.src)}" />
        </div>
      </div>
    </section>

    ${steps.length ? `
    <section class="pp-process">
      <div class="pp-wrap">
        <p class="pp-kicker">O processo</p>
        <h2 class="pp-title">${esc(c.wedProcessTitle)}</h2>
        <div class="pp-steps">
          ${steps.map(([title, text]) => `<article class="pp-step"><h3>${esc(title)}</h3><p>${esc(text)}</p></article>`).join("")}
        </div>
      </div>
    </section>` : ""}

    <section class="pp-packages" id="pacotes">
      <div class="pp-wrap">
        <p class="pp-kicker">Pacotes ${esc(c.wedHeroYear)}</p>
        <h2 class="pp-title">${esc(c.wedPackagesTitle)}</h2>
        <p class="pp-text">${esc(c.wedPackagesText)}</p>
        <div class="pp-cards">
          ${packages.map((pkg, i) => `
            <article class="pp-card${i === 1 ? " is-featured" : ""}">
              ${i === 1 ? `<span class="pp-badge">Mais escolhido</span>` : ""}
              <p class="pp-num">Proposta 0${i + 1}</p>
              <h3>${esc(pkg.name)}</h3>
              ${pkg.sub ? `<p class="pp-sub">${esc(pkg.sub)}</p>` : ""}
              <ul>${pkg.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
              <p class="pp-price">${esc(pkg.price)}</p>
            </article>`).join("")}
        </div>
        ${c.wedPackagesNote ? `<p class="pp-note">${esc(c.wedPackagesNote)}</p>` : ""}
      </div>
    </section>

    <section>
      <div class="pp-wrap pp-two">
        <div>
          <p class="pp-kicker">Para completar</p>
          <h2 class="pp-title">${esc(c.wedAddonsTitle)}</h2>
          <ul class="pp-list">${pairs(c.wedAddons).map(([item, value]) => `<li><span>${esc(item)}</span><span>${esc(value)}</span></li>`).join("")}</ul>
        </div>
        <div>
          <p class="pp-kicker">Para guardar</p>
          <h2 class="pp-title">${esc(c.wedAlbumsTitle)}</h2>
          <p class="pp-text">${esc(c.wedAlbumsText)}</p>
          <ul class="pp-list">${pairs(c.wedAlbums).map(([item, value]) => `<li><span>${esc(item)}</span><span>${esc(value)}</span></li>`).join("")}</ul>
        </div>
      </div>
    </section>

    <section class="pp-cta">
      <div class="pp-cta-strip" aria-hidden="true">
        ${[galleryPhotos[0], galleryPhotos[5], galleryPhotos[8], galleryPhotos[2]].map((p) => `<img src="${p.src}" alt="" loading="lazy" style="object-position:${focusOf(p.src)}" />`).join("")}
      </div>
      <div class="pp-wrap">
        <h2 class="pp-title">${esc(c.wedCtaTitle)}</h2>
        <p class="pp-text">${esc(c.wedCtaText)}</p>
        <a class="pp-btn pp-btn-gold" href="${esc(wa)}" target="_blank" rel="noopener">Marcar uma conversa pelo WhatsApp</a>
      </div>
    </section>

    <section class="pp-exclusive">
      <div class="pp-wrap">
        <p class="pp-kicker">Nosso compromisso</p>
        <h2 class="pp-title">${esc(c.wedExclusiveTitle)}</h2>
        <p class="pp-text">${esc(c.wedExclusiveText)}</p>
      </div>
    </section>

    ${reviews.length ? `
    <section class="pp-reviews">
      <div class="pp-wrap">
        <p class="pp-kicker">${esc(c.googleRating || "5,0")} ★ no Google</p>
        <h2 class="pp-title">Quem casou com a gente</h2>
        <div class="pp-review-grid">
          ${reviews.map(([text, author]) => `<blockquote class="pp-review"><p>“${esc(text)}”</p><footer>${esc(author)} <span>· ★★★★★</span></footer></blockquote>`).join("")}
        </div>
        ${c.googleUrl ? `<p style="margin-top:22px"><a href="${esc(c.googleUrl)}" target="_blank" rel="noopener" style="color:var(--pp-gold-dark);font-weight:600">Ver todas as avaliações no Google</a></p>` : ""}
      </div>
    </section>` : ""}

    <section class="pp-faq">
      <div class="pp-wrap" style="max-width:820px">
        <p class="pp-kicker">Dúvidas</p>
        <h2 class="pp-title">Perguntas frequentes</h2>
        ${pairs(c.wedFaq).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
      </div>
    </section>

    <footer class="pp-footer">
      <img src="${LOGO}" alt="Emerson Honorato Retratos" />
      <p>Emerson Honorato Retratos · Siderópolis, SC</p>
      <p><a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>${c.instagramUrl ? ` · <a href="${esc(c.instagramUrl)}" target="_blank" rel="noopener">Instagram</a>` : ""} · <a href="/">Site</a></p>
    </footer>

    <div class="pp-bar"><a class="pp-btn pp-btn-gold" href="${esc(wa)}" target="_blank" rel="noopener">Falar com a gente no WhatsApp</a></div>
  `;

  // troca as fotos da capa
  const slides = [...root.querySelectorAll(".pp-hero-slide")];
  const dots = [...root.querySelectorAll(".pp-dots span")];
  let current = 0;
  if (slides.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    clearInterval(window.__ppTimer);
    window.__ppTimer = setInterval(() => {
      slides[current].classList.remove("is-on");
      dots[current]?.classList.remove("is-on");
      current = (current + 1) % slides.length;
      slides[current].classList.add("is-on");
      dots[current]?.classList.add("is-on");
    }, 5000);
  }
}

async function start() {
  render({ ...defaultContent });
  if (!supabaseConfigured) return;
  try {
    const { data } = await supabase.from("landing_content").select("content").eq("slug", "main").maybeSingle();
    if (data?.content) render({ ...defaultContent, ...data.content });
  } catch {
    /* fica com o padrão */
  }
}

start();
