import "./styles.css";
import { supabase, supabaseConfigured } from "./supabase.js";
import { defaultContent, ensaioPhotos, fieldGroups, focusOf, galleryPhotos, imageAssets, imageConfigs } from "./content.js";

const allPhotos = [...galleryPhotos, ...ensaioPhotos];

const LANDING_SLUG = "main";

const app = document.querySelector("#app");

const state = {
  content: { ...defaultContent },
  pendingUploads: {},
  session: null,
  loadingContent: true,
  loadingSession: true,
  feedback: "",
  error: "",
  campaign: null,
};

const escapeHtml = (text) =>
  String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const mergeContent = (content) => ({ ...defaultContent, ...(content || {}) });
const getImageSource = (content, key, fallback) => content[key] || fallback;

// Campanha de ensaios ativa no app (ex.: Natal): pacotes, preços e botão de agendar
const todayInBrazil = () => new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

const fetchCampaign = async () => {
  if (!supabaseConfigured) return;
  try {
    const { data } = await supabase
      .from("booking_campaigns")
      .select("id, title, subtitle, packages, extra_photo_price, slot_minutes, location, start_date, end_date")
      .eq("active", true)
      .order("start_date", { ascending: false });
    const today = todayInBrazil();
    state.campaign = (data || []).find((item) =>
      Array.isArray(item.packages) && item.packages.length > 0 && (!item.end_date || item.end_date >= today),
    ) || null;
  } catch {
    state.campaign = null;
  }
};

// Conta a visita (só números por dia) para a aba Site do app
const countVisit = () => {
  if (!supabaseConfigured || window.location.hash === "#admin") return;
  if (!/(^|\.)emersonhonoratoretratos\.com\.br$/.test(window.location.hostname)) return;
  let isNew = true;
  try {
    const today = todayInBrazil();
    isNew = window.localStorage.getItem("eh-site-visita") !== today;
    window.localStorage.setItem("eh-site-visita", today);
  } catch {
    isNew = true;
  }
  supabase.rpc("site_hit", { p_new_visitor: isNew }).then(() => null, () => null);
};

const renderCampaign = (campaign) => {
  if (!campaign) return "";
  const packages = campaign.packages.filter((item) => item && Number(item.photos) > 0);
  if (!packages.length) return "";
  const details = [
    campaign.slot_minutes ? `Ensaios de ${Number(campaign.slot_minutes)} minutos` : "",
    campaign.location || "",
    "Vagas limitadas",
  ].filter(Boolean).join(" • ");
  return `
      <section class="campaign" id="agendar">
        <div class="campaign-box reveal">
          <div class="campaign-copy">
            <p class="eyebrow">Agenda aberta</p>
            <h2>${escapeHtml(campaign.title)}</h2>
            ${campaign.subtitle ? `<p class="campaign-subtitle">${escapeHtml(campaign.subtitle)}</p>` : ""}
            <p class="campaign-details">${escapeHtml(details)}</p>
          </div>
          <div class="campaign-side">
            <div class="campaign-packs">
              ${packages
                .map(
                  (item) => `
              <div class="campaign-pack"><strong>${escapeHtml(String(Number(item.photos)))}</strong><span>fotos</span></div>`,
                )
                .join("")}
            </div>
            <a class="button button-primary" href="/ensaio">Ver horários disponíveis</a>
          </div>
        </div>
      </section>`;
};
const getImagePosition = (content, key) => content[key] || "center center";
const getImageZoom = (content, key) => {
  const value = Number.parseFloat(String(content[key] ?? "100"));
  return Number.isFinite(value) ? clamp(value, 60, 220) : 100;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatPositionValue = ({ x, y }) => `${Math.round(x)}% ${Math.round(y)}%`;
const renderCoverMedia = (src, position, zoom, mediaClass = "") => `
  <img
    class="${escapeHtml(`cover-media ${mediaClass}`.trim())}"
    src="${escapeHtml(src)}"
    alt=""
    style="object-position: ${escapeHtml(position)}; transform: scale(${(zoom / 100).toFixed(2)});"
  />
`;
const portugueseTextFixes = new Map([
  ["Sideropolis, SC | fotografia com proposito para casamentos", "Siderópolis, SC | fotografia com propósito para casamentos"],
  ["Fotografia de casamento com delicadeza, elegancia e verdade.", "Fotografia de casamento com delicadeza, elegância e verdade."],
  ["Uma assinatura fotografica romantica e autoral para registrar cada gesto, cada encontro e cada emocao do seu grande dia.", "Uma assinatura fotográfica romântica e autoral para registrar cada gesto, cada encontro e cada emoção do seu grande dia."],
  ["Emocao", "Emoção"],
  ["Cerimonia", "Cerimônia"],
  ["Memorias sofisticadas para celebrar o amor com presenca e verdade.", "Memórias sofisticadas para celebrar o amor com presença e verdade."],
  ["Uma cobertura pensada para transformar o casamento em memoria viva, elegante e verdadeira.", "Uma cobertura pensada para transformar o casamento em memória viva, elegante e verdadeira."],
  ["O instante do sim, os votos, os olhares e a atmosfera do altar com leitura sensivel e refinada.", "O instante do sim, os votos, os olhares e a atmosfera do altar com uma leitura sensível e refinada."],
  ["Pausas leves ao longo do dia para criar imagens romanticas, naturais e atemporais.", "Pausas leves ao longo do dia para criar imagens românticas, naturais e atemporais."],
  ["Decoracao, encontros, abracos e toda a energia da celebracao contados com beleza e verdade.", "Decoração, encontros, abraços e toda a energia da celebração contados com beleza e verdade."],
  ["Um processo autoral, elegante e acolhedor do primeiro contato a entrega final.", "Um processo autoral, elegante e acolhedor, do primeiro contato à entrega final."],
  ["Entendemos o estilo da celebracao, o cronograma e o tipo de memoria que voces desejam viver.", "Entendemos o estilo da celebração, o cronograma e o tipo de memória que vocês desejam viver."],
  ["Direcao editorial", "Direção editorial"],
  ["Durante a experiencia, a conduzir e suave para transformar movimento real em imagem sofisticada.", "Durante o casamento, a direção é sutil e cuidadosa, transformando momentos reais em imagens sofisticadas."],
  ["Durante o casamento, a direcao e sutil para transformar momentos reais em imagem sofisticada.", "Durante o casamento, a direção é sutil e cuidadosa, transformando momentos reais em imagens sofisticadas."],
  ["Entrega de colecao", "Entrega da coleção"],
  ["A selecao final chega tratada com refinamento para ser vista, sentida e lembrada por muitos anos.", "A seleção final chega tratada com refinamento para ser vista, sentida e lembrada por muitos anos."],
  ['"Minha fotografia nasce do encontro entre luz, afeto e intencao, para que cada lembranca continue viva com beleza e verdade."', '"Minha fotografia nasce do encontro entre luz, afeto e intenção, para que cada lembrança continue viva com beleza e verdade."'],
  ["Incrivel, trabalho magnifico. Que lugar agradavel, que presenca e cuidado.", "Incrível, trabalho magnífico. Que lugar agradável, que presença e cuidado."],
  ["Vamos criar algo inesquecivel?", "Vamos criar algo inesquecível?"],
  ["Atendimentos em Sideropolis, SC e regiao para casamentos com direcao romantica, sensivel e acabamento atemporal.", "Atendimentos em Siderópolis, SC e região para casamentos com direção romântica, sensível e acabamento atemporal."],
  ["Assinatura fotografica romantica", "Assinatura fotográfica romântica"],
  ["Para noivos que valorizam imagem atemporal, direcao sensivel e uma memoria feita para permanecer.", "Para noivos que valorizam imagem atemporal, direção sensível e uma memória feita para permanecer."],
  ["Direcao visual", "Direção visual"],
  ["Uma estetica limpa, romantica e luminosa para retratos que envelhecem bem.", "Uma estética limpa, romântica e luminosa para retratos que envelhecem bem."],
  ["Atmosfera romantica, luz suave e memorias construidas com delicadeza.", "Atmosfera romântica, luz suave e memórias construídas com delicadeza."],
  ["Promessas, abracos e olhares que pedem eternidade.", "Promessas, abraços e olhares que pedem eternidade."],
  ["Preparacao", "Preparação"],
  ["Imagens delicadas que traduzem presenca, beleza e emocao.", "Imagens delicadas que traduzem presença, beleza e emoção."],
  ["Celebracao", "Celebração"],
  ["A alegria do casamento contada com movimento, luz e verdade.", "A alegria do casamento contada com movimento, luz e verdade."],
  ["Recepcao", "Recepção"],
  ["Da cerimonia a festa, cada parte do dia com unidade visual e emocao.", "Da cerimônia à festa, cada parte do dia com unidade visual e emoção."],
  ["Selecione uma opcao", "Selecione uma opção"],
  ["Cidade, espaco ou igreja", "Cidade, espaço ou igreja"],
  ["Conte um pouco sobre o casamento, local e o que voces desejam registrar.", "Conte um pouco sobre o casamento, o local e o que vocês desejam registrar."],
]);
const applyPortugueseFixes = (content) =>
  Object.fromEntries(
    Object.entries(content).map(([key, value]) => {
      if (typeof value !== "string") {
        return [key, value];
      }

      return [key, portugueseTextFixes.get(value) ?? value];
    }),
  );
const isMissingSupabaseSetup = (error) =>
  error?.code === "PGRST205" || error?.code === "PGRST202";
const sanitizeLegacyWeddingContent = (content) => {
  const next = applyPortugueseFixes({ ...content });
  const legacyChecks = [
    ["portfolioTwoTitle", ["casais"]],
    ["portfolioTwoText", ["casais", "afeto", "intimistas"]],
    ["portfolioThreeTitle", ["retratos premium", "newborn"]],
    ["portfolioThreeText", ["newborn", "retratos profissionais", "ensaios autorais"]],
    ["metricTwoValue", ["casais"]],
    ["metricTwoLabel", ["conexao", "presenca"]],
    ["metricThreeValue", ["autoral", "newborn"]],
    ["metricThreeLabel", ["newborn", "editorial"]],
    ["contactText", ["casais", "retratos profissionais", "newborn"]],
  ];

  legacyChecks.forEach(([key, terms]) => {
    const value = String(next[key] ?? "").toLowerCase();
    if (terms.some((term) => value.includes(term))) {
      next[key] = defaultContent[key];
    }
  });

  return next;
};

const renderLanding = (content) => `
  <div class="page-shell">
    <div class="ambient ambient-left"></div>
    <div class="ambient ambient-right"></div>

    <header class="topbar">
      <a class="brand" href="#inicio">
        <img class="brand-logo" src="/emerson-honorato-logo.png" alt="${escapeHtml(content.brandName)}" />
      </a>

      <nav class="nav">
        <a href="#depoimentos">Depoimentos</a>
        <a href="#galeria">Galeria</a>
        <a href="#pre-wedding">Pré-wedding</a>
        <a href="#quem-somos">Quem somos</a>
        <a href="#processo">Como funciona</a>
        ${state.campaign ? `<a href="#agendar">Natal</a>` : ""}
        <a class="nav-cta" href="#contato">Consultar data</a>
      </nav>
    </header>

    <main>
      <section class="hero" id="inicio">
        <div class="hero-copy reveal">
          <p class="eyebrow">${escapeHtml(content.eyebrow)}</p>
          <h1>${escapeHtml(content.heroTitle)}</h1>
          <p class="lede">${escapeHtml(content.heroText)}</p>

          <div class="hero-actions">
            <a class="button button-primary" href="#contato">${escapeHtml(content.primaryCta)}</a>
            <a class="button button-secondary" href="#ensaios">${escapeHtml(content.secondaryCta)}</a>
          </div>
          ${content.heroUrgency ? `<p class="hero-urgency"><span></span>${escapeHtml(content.heroUrgency)}</p>` : ""}

          <div class="hero-metrics">
            <div>
              <strong>${escapeHtml(content.metricOneValue)}</strong>
              <span>${escapeHtml(content.metricOneLabel)}</span>
            </div>
            <div>
              <strong>${escapeHtml(content.metricTwoValue)}</strong>
              <span>${escapeHtml(content.metricTwoLabel)}</span>
            </div>
            <div>
              <strong>${escapeHtml(content.metricThreeValue)}</strong>
              <span>${escapeHtml(content.metricThreeLabel)}</span>
            </div>
          </div>

        </div>

        <div class="hero-art reveal">
          <article class="photo-card tall">
            ${renderCoverMedia(
              getImageSource(content, "imageHeroEntrance", imageAssets.heroEntrance),
              getImagePosition(content, "imageHeroEntrancePosition"),
              getImageZoom(content, "imageHeroEntranceZoom"),
            )}
            <span>${escapeHtml(content.cardOneTag)}</span>
            <h2>${escapeHtml(content.cardOneTitle)}</h2>
          </article>
          <article class="photo-card wide">
            ${renderCoverMedia(
              getImageSource(content, "imageHeroCouple", imageAssets.heroCouple),
              getImagePosition(content, "imageHeroCouplePosition"),
              getImageZoom(content, "imageHeroCoupleZoom"),
            )}
            <span>${escapeHtml(content.cardTwoTag)}</span>
            <h2>${escapeHtml(content.cardTwoTitle)}</h2>
          </article>
        </div>
      </section>

      <section class="social-proof" id="depoimentos">
        <div class="social-proof-head reveal">
          <div class="section-heading">
            <p class="eyebrow">Depoimentos</p>
            <h2>O que dizem os casais e famílias</h2>
          </div>
          ${content.googleRating ? `<a class="google-badge" href="${escapeHtml(content.googleUrl || "#")}" target="_blank" rel="noreferrer">
            <strong>${escapeHtml(content.googleRating)}</strong>
            <span class="google-badge-stars">★★★★★</span>
            <span>${escapeHtml(content.googleCount)} avaliações no Google</span>
          </a>` : ""}
        </div>
        <div class="testimonials">
          ${content.testimonialOne ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialOne)}"</p>
            <span>${escapeHtml(content.testimonialOneAuthor)}</span>
          </article>` : ""}
          ${content.testimonialTwo ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialTwo)}"</p>
            <span>${escapeHtml(content.testimonialTwoAuthor)}</span>
          </article>` : ""}
          ${content.testimonialThree ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialThree)}"</p>
            <span>${escapeHtml(content.testimonialThreeAuthor)}</span>
          </article>` : ""}
          ${content.testimonialFour ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialFour)}"</p>
            <span>${escapeHtml(content.testimonialFourAuthor)}</span>
          </article>` : ""}
          ${content.testimonialFive ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialFive)}"</p>
            <span>${escapeHtml(content.testimonialFiveAuthor)}</span>
          </article>` : ""}
          ${content.testimonialSix ? `<article class="testimonial reveal">
            <div class="testimonial-stars" aria-label="5 estrelas">★★★★★</div>
            <p>"${escapeHtml(content.testimonialSix)}"</p>
            <span>${escapeHtml(content.testimonialSixAuthor)}</span>
          </article>` : ""}
        </div>
      </section>

      <section class="gallery" id="galeria">
        <div class="section-heading reveal">
          <p class="eyebrow">Galeria</p>
          <h2>Momentos reais de casamentos</h2>
        </div>

        <div class="photo-wall">
          ${galleryPhotos
            .map(
              (photo, index) => `
          <button type="button" class="photo-wall-item reveal${[0, 3, 6, 9].includes(index) ? " photo-wall-big" : ""}" data-lightbox="${index}">
            <img src="${photo.src}" alt="${escapeHtml(photo.alt)}" loading="lazy" decoding="async" style="object-position:${focusOf(photo.src)}" />
            <span>${escapeHtml(photo.tag)}</span>
          </button>`,
            )
            .join("")}
        </div>
      </section>

      <div class="lightbox" id="lightbox" hidden>
        <button type="button" class="lightbox-close" aria-label="Fechar">×</button>
        <button type="button" class="lightbox-prev" aria-label="Anterior">‹</button>
        <img alt="" />
        <button type="button" class="lightbox-next" aria-label="Próxima">›</button>
      </div>

      <section class="ensaios" id="pre-wedding">
        <div class="ensaios-head reveal">
          <div>
            <p class="eyebrow">Antes do grande dia</p>
            <h2>${escapeHtml(content.ensaiosTitle)}</h2>
          </div>
          <p>${escapeHtml(content.ensaiosText)}</p>
        </div>
        <div class="ensaios-strip">
          ${ensaioPhotos
            .map(
              (photo, index) => `
          <button type="button" class="photo-wall-item ensaios-item reveal" data-lightbox="${galleryPhotos.length + index}">
            <img src="${photo.src}" alt="${escapeHtml(photo.alt)}" loading="lazy" decoding="async" style="object-position:${focusOf(photo.src)}" />
            <span>${escapeHtml(photo.tag)}</span>
          </button>`,
            )
            .join("")}
        </div>
        <div class="ensaios-cta reveal">
          <a class="button button-primary" href="#contato" data-servico="Pré-wedding">Quero um pré-wedding</a>
        </div>
      </section>

      <section class="about" id="quem-somos">
        <div class="about-photo reveal">
          <img src="/images/quem-somos.jpg" alt="Emerson, Isabel e Eloá Honorato no estúdio" loading="lazy" decoding="async" />
        </div>
        <div class="about-copy reveal">
          <p class="eyebrow">Quem somos</p>
          <h2>${escapeHtml(content.aboutTitle)}</h2>
          <p class="about-text">${escapeHtml(content.aboutText)}</p>
          <ul class="about-points">
            ${[content.aboutPointOne, content.aboutPointTwo, content.aboutPointThree]
              .filter(Boolean)
              .map((item) => `<li>${escapeHtml(item)}</li>`)
              .join("")}
          </ul>
          ${content.aboutSignature ? `<p class="about-signature">${escapeHtml(content.aboutSignature)}</p>` : ""}
          <a class="button button-primary" href="#contato">Consultar minha data</a>
        </div>
      </section>

      <section class="portfolio" id="ensaios">
        <div class="section-heading reveal">
          <p class="eyebrow">O que eu registro</p>
          <h2>${escapeHtml(content.portfolioTitle)}</h2>
        </div>

        <div class="portfolio-grid">
          <article class="portfolio-item reveal">
            <p>01</p>
            <h3>${escapeHtml(content.portfolioOneTitle)}</h3>
            <span>${escapeHtml(content.portfolioOneText)}</span>
          </article>
          <article class="portfolio-item reveal">
            <p>02</p>
            <h3>${escapeHtml(content.portfolioTwoTitle)}</h3>
            <span>${escapeHtml(content.portfolioTwoText)}</span>
          </article>
          <article class="portfolio-item reveal">
            <p>03</p>
            <h3>${escapeHtml(content.portfolioThreeTitle)}</h3>
            <span>${escapeHtml(content.portfolioThreeText)}</span>
          </article>
        </div>
      </section>

      <section class="process" id="processo">
        <div class="section-heading reveal">
          <p class="eyebrow">Como funciona</p>
          <h2>${escapeHtml(content.processTitle)}</h2>
        </div>

        <div class="steps">
          <article class="step reveal">
            <strong>1</strong>
            <h3>${escapeHtml(content.stepOneTitle)}</h3>
            <p>${escapeHtml(content.stepOneText)}</p>
          </article>
          <article class="step reveal">
            <strong>2</strong>
            <h3>${escapeHtml(content.stepTwoTitle)}</h3>
            <p>${escapeHtml(content.stepTwoText)}</p>
          </article>
          <article class="step reveal">
            <strong>3</strong>
            <h3>${escapeHtml(content.stepThreeTitle)}</h3>
            <p>${escapeHtml(content.stepThreeText)}</p>
          </article>
        </div>
      </section>

      <section class="quote reveal">
        <p>${escapeHtml(content.quote)}</p>
      </section>

      ${renderCampaign(state.campaign)}

      <section class="faq" id="duvidas">
        <div class="section-heading reveal">
          <p class="eyebrow">Dúvidas</p>
          <h2>${escapeHtml(content.faqTitle)}</h2>
        </div>
        <div class="faq-list">
          <details class="faq-item reveal">
            <summary>${escapeHtml(content.faqOneQ)}</summary>
            <p>${escapeHtml(content.faqOneA)}</p>
          </details>
          <details class="faq-item reveal">
            <summary>${escapeHtml(content.faqTwoQ)}</summary>
            <p>${escapeHtml(content.faqTwoA)}</p>
          </details>
          <details class="faq-item reveal">
            <summary>${escapeHtml(content.faqThreeQ)}</summary>
            <p>${escapeHtml(content.faqThreeA)}</p>
          </details>
          <details class="faq-item reveal">
            <summary>${escapeHtml(content.faqFourQ)}</summary>
            <p>${escapeHtml(content.faqFourA)}</p>
          </details>
        </div>
      </section>

      <section class="contact reveal" id="contato">
        <div>
          <p class="eyebrow">Contato</p>
          <h2>${escapeHtml(content.contactTitle)}</h2>
          <p class="contact-copy">${escapeHtml(content.contactText)}</p>
          <div class="contact-links">
            <a class="button button-primary" href="${escapeHtml(content.whatsappUrl)}" target="_blank" rel="noreferrer">WhatsApp</a>
            <a class="button button-secondary" href="${escapeHtml(content.instagramUrl)}" target="_blank" rel="noreferrer">Instagram</a>
          </div>
        </div>

        <form class="contact-card" id="contact-briefing-form">
          <p class="contact-card-title contact-card-span-2">Consulte a disponibilidade da sua data</p>
          <label>
            Nome e sobrenome
            <input name="name" type="text" placeholder="Seu nome" autocomplete="name" required />
          </label>
          <label>
            WhatsApp
            <input name="phone" type="tel" placeholder="(48) 99999-9999" autocomplete="tel" required />
          </label>
          <label>
            E-mail
            <input name="email" type="email" placeholder="nome@exemplo.com" autocomplete="email" required />
          </label>
          <label>
            Data do evento
            <input name="eventDate" type="date" required />
          </label>
          <label class="contact-card-span-2">
            Tipo de trabalho
            <select name="eventType" required>
              <option value="">Selecione uma opção</option>
              <option value="Casamento completo">Casamento completo</option>
              <option value="Mini wedding">Mini wedding</option>
              <option value="Casamento civil">Casamento civil</option>
              <option value="Pré-wedding">Pré-wedding</option>
              <option value="Elopement wedding">Elopement wedding</option>
            </select>
          </label>
          <details class="contact-more contact-card-span-2">
            <summary>Quer contar mais? (opcional)</summary>
            <div class="contact-more-fields">
              <label>
                Local do evento
                <input name="eventLocation" type="text" placeholder="Cidade, espaço ou igreja" />
              </label>
              <label>
                Quantidade de convidados
                <input name="guestCount" type="number" min="1" step="1" placeholder="Ex.: 120" />
              </label>
              <label class="contact-card-span-2">
                Mensagem
                <textarea name="message" rows="3" placeholder="Conte um pouco sobre o casamento e o que vocês desejam registrar."></textarea>
              </label>
            </div>
          </details>
          <p class="contact-form-status contact-card-span-2" id="contact-form-status"></p>
          <button class="button button-primary contact-card-submit" type="submit">Consultar disponibilidade</button>
          <p class="contact-trust contact-card-span-2">Sem compromisso. A resposta chega pelo seu WhatsApp.</p>
        </form>
      </section>
    </main>

    <nav class="mobile-cta" aria-label="Contato rápido">
      <a class="mobile-cta-main" href="#contato">Consultar minha data</a>
      <a class="mobile-cta-wa" href="${escapeHtml(content.whatsappUrl)}" target="_blank" rel="noreferrer">WhatsApp</a>
    </nav>
    <a class="floating-whatsapp" href="${escapeHtml(
      content.whatsappUrl,
    )}" target="_blank" rel="noreferrer" aria-label="Conversar no WhatsApp">
      WhatsApp
    </a>
  </div>
`;

const renderStatus = (message, tone = "neutral") =>
  message
    ? `<p class="admin-status admin-status-${tone}">${escapeHtml(message)}</p>`
    : "";

const renderAdmin = () => {
  if (!supabaseConfigured) {
    return `
      <section class="admin-shell">
        <div class="admin-card">
          <p class="eyebrow">Configurar primeiro</p>
          <h1>Supabase não encontrado</h1>
          <p class="admin-copy">
            Adicione as variáveis <strong>VITE_SUPABASE_URL</strong> e
            <strong>VITE_SUPABASE_ANON_KEY</strong> antes de usar o painel seguro.
          </p>
        </div>
      </section>
    `;
  }

  if (state.loadingSession || state.loadingContent) {
    return `
      <section class="admin-shell">
        <div class="admin-card">
          <p class="eyebrow">Carregando</p>
          <h1>Painel de edição</h1>
          <p class="admin-copy">Buscando sessão e conteúdo salvo no banco.</p>
        </div>
      </section>
    `;
  }

  if (!state.session) {
    return `
      <section class="admin-shell">
        <div class="admin-card">
          <p class="eyebrow">Acesso restrito</p>
          <h1>Painel seguro</h1>
          <p class="admin-copy">
            Entre com o e-mail e a senha criados no Supabase Auth para editar a landing.
          </p>
          ${renderStatus(state.error, "error")}
          <form class="admin-login" id="admin-login-form">
            <label>
              E-mail
              <input name="email" type="email" placeholder="nome@dominio.com" required />
            </label>
            <label>
              Senha
              <input name="password" type="password" placeholder="Sua senha" required />
            </label>
            <button class="button button-primary" type="submit">Entrar</button>
          </form>
        </div>
      </section>
    `;
  }

  return `
    <section class="admin-shell">
      <div class="admin-panel">
        <div class="admin-heading">
          <div>
            <p class="eyebrow">Edição autenticada</p>
          <h1>Conteúdo da landing</h1>
            <p class="admin-copy">
              Logado como ${escapeHtml(state.session.user.email || "usuário")}.
            </p>
          </div>
          <div class="admin-actions">
            <a class="button button-secondary" href="#">Ver landing</a>
            <button class="button button-secondary" type="button" id="reset-content">Restaurar padrão</button>
            <button class="button button-primary" type="button" id="logout-button">Sair</button>
          </div>
        </div>

        ${renderStatus(state.feedback, "success")}
        ${renderStatus(state.error, "error")}

        <form class="editor-grid" id="editor-form">
          <fieldset class="editor-group">
            <legend>Fotos da landing</legend>
            <div class="image-editor-grid">
              ${imageConfigs
                .map(({ key, label, positionKey, zoomKey, previewClass }) => {
                  const contentValue = state.content[key] ?? "";
                  const previewValue = state.pendingUploads[key] || contentValue;
                  const positionValue = state.content[positionKey] ?? "center center";
                  const zoomValue = String(getImageZoom(state.content, zoomKey));
                  const value = escapeHtml(contentValue);
                  const preview = escapeHtml(previewValue);
                  const previewPosition = escapeHtml(positionValue);
                  return `
                    <div class="image-editor-card">
                      <p class="image-editor-title">${escapeHtml(label)}</p>
                      <div
                        class="image-preview ${escapeHtml(previewClass)}"
                        data-position-target="${escapeHtml(positionKey)}"
                        data-zoom-target="${escapeHtml(zoomKey)}"
                      >
                        ${renderCoverMedia(preview, previewPosition, Number(zoomValue), "image-preview-media")}
                      </div>
                      ${
                        state.pendingUploads[key]
                          ? '<p class="image-upload-hint">Imagem local pronta para salvar.</p>'
                          : ""
                      }
                      <p class="image-drag-hint">Arraste a foto para os lados, para cima ou para baixo para enquadrar.</p>
                      <label>
                        URL da imagem
                        <input name="${escapeHtml(key)}" type="text" value="${value}" />
                      </label>
                      <label>
                        Posição da foto
                        <input name="${escapeHtml(positionKey)}" type="text" value="${escapeHtml(positionValue)}" placeholder="center center ou 50% 35%" />
                      </label>
                      <label>
                        Zoom da foto
                        <input name="${escapeHtml(zoomKey)}" type="range" min="60" max="220" step="1" value="${escapeHtml(zoomValue)}" data-zoom-input="${escapeHtml(zoomKey)}" />
                        <span class="image-zoom-value" data-zoom-value="${escapeHtml(zoomKey)}">${escapeHtml(zoomValue)}%</span>
                      </label>
                      <div class="image-editor-actions">
                        <button class="button button-secondary" type="button" data-image-trigger="${escapeHtml(key)}">Enviar foto</button>
                        <input class="sr-only-input" data-image-upload="${escapeHtml(key)}" type="file" accept="image/*" />
                        <button class="button button-secondary" type="button" data-image-reset="${escapeHtml(key)}">Usar padrão</button>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </fieldset>

          ${fieldGroups
            .map(
              (group) => `
                <fieldset class="editor-group">
                  <legend>${escapeHtml(group.title)}</legend>
                  ${group.fields
                    .map(([key, label]) => {
                      const value = escapeHtml(state.content[key] ?? "");
                      const isLong =
                        value.length > 90 ||
                        key.includes("Text") ||
                        key === "quote" ||
                        key.includes("testimonial") ||
                        key.includes("Title");

                      return isLong
                        ? `
                            <label>
                              ${escapeHtml(label)}
                              <textarea name="${escapeHtml(key)}" rows="4">${value}</textarea>
                            </label>
                          `
                        : `
                            <label>
                              ${escapeHtml(label)}
                              <input name="${escapeHtml(key)}" type="text" value="${value}" />
                            </label>
                          `;
                    })
                    .join("")}
                </fieldset>
              `,
            )
            .join("")}

          <div class="editor-submit">
            <button class="button button-primary" type="submit">Salvar alteracoes</button>
          </div>
        </form>
      </div>
    </section>
  `;
};

const activateReveal = () => {
  const revealElements = document.querySelectorAll(".reveal");

  if (!revealElements.length) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.18 },
  );

  revealElements.forEach((element) => observer.observe(element));
};

const fetchContent = async () => {
  if (!supabaseConfigured) {
    state.loadingContent = false;
    state.content = { ...defaultContent };
    return;
  }

  const { data, error } = await supabase
    .from("landing_content")
    .select("content")
    .eq("slug", LANDING_SLUG)
    .maybeSingle();

  if (error) {
    state.error = isMissingSupabaseSetup(error)
      ? "Falta rodar o SQL da landing no Supabase para ativar o painel."
      : "Não foi possível carregar o conteúdo online.";
    state.content = { ...defaultContent };
    state.loadingContent = false;
    return;
  }

  state.content = sanitizeLegacyWeddingContent(mergeContent(data?.content));
  state.loadingContent = false;
};

const fetchSession = async () => {
  if (!supabaseConfigured) {
    state.loadingSession = false;
    state.session = null;
    return;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    state.error = "Não foi possível validar a sessão.";
    state.loadingSession = false;
    return;
  }

  state.session = data.session;
  state.loadingSession = false;
};

const saveRemoteContent = async (content) => {
  state.feedback = "";
  state.error = "";

  const payload = {
    slug: LANDING_SLUG,
    content,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("landing_content").upsert(payload, {
    onConflict: "slug",
  });

  if (error) {
    state.error = isMissingSupabaseSetup(error)
      ? "Falta rodar o SQL da landing no Supabase. Depois disso o salvar vai funcionar."
      : "Não foi possível salvar. Confirme se seu usuário está na lista de admins do Supabase.";
    renderApp();
    return;
  }

  state.content = sanitizeLegacyWeddingContent(mergeContent(content));
  state.pendingUploads = {};
  state.feedback = "Alterações salvas online com sucesso.";
  renderApp();
};

const resetRemoteContent = async () => {
  state.pendingUploads = {};
  await saveRemoteContent({ ...defaultContent });
};

const resizeImageFile = async (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const img = new Image();

      img.onload = () => {
        const maxSize = 1200;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const context = canvas.getContext("2d");

        if (!context) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }

        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };

      img.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      img.src = String(reader.result);
    };

    reader.onerror = () => reject(new Error("Falha ao abrir o arquivo."));
    reader.readAsDataURL(file);
  });

const bindAdminEvents = () => {
  const loginForm = document.querySelector("#admin-login-form");

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      state.error = "";
      state.feedback = "";

      const formData = new FormData(loginForm);
      const email = String(formData.get("email") ?? "").trim();
      const password = String(formData.get("password") ?? "");

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        state.error = "E-mail ou senha inválidos.";
        renderApp();
        return;
      }

      state.session = data.session;
      state.feedback = "Login realizado com sucesso.";
      renderApp();
    });
  }

  const editorForm = document.querySelector("#editor-form");

  if (editorForm) {
    editorForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(editorForm);
      const nextContent = {};

      Object.keys(defaultContent).forEach((key) => {
        nextContent[key] = String(formData.get(key) ?? "").trim();
      });

      Object.entries(state.pendingUploads).forEach(([key, value]) => {
        nextContent[key] = value;
      });

      await saveRemoteContent(nextContent);
    });
  }

  document.querySelectorAll("[data-image-trigger]").forEach((button) => {
    button.addEventListener("click", () => {
      const field = button.dataset.imageTrigger;
      const input = document.querySelector(`[data-image-upload="${field}"]`);

      if (input) {
        input.click();
      }
    });
  });

  document.querySelectorAll("[data-image-upload]").forEach((input) => {
    input.addEventListener("change", async (event) => {
      const target = event.currentTarget;
      const field = target.dataset.imageUpload;
      const file = target.files?.[0];

      if (!field || !file) {
        return;
      }

      try {
        const imageDataUrl = await resizeImageFile(file);
        state.pendingUploads = {
          ...state.pendingUploads,
          [field]: imageDataUrl,
        };

        state.feedback = "Imagem pronta para salvar.";
        state.error = "";
        renderApp();
      } catch (error) {
        state.error = error instanceof Error ? error.message : "Não foi possível preparar a imagem.";
        renderApp();
      }
    });
  });

  document.querySelectorAll(".image-editor-card input[name$='Position']").forEach((input) => {
    input.addEventListener("input", (event) => {
      const target = event.currentTarget;
      const field = target.name;
      const value = target.value.trim() || "center center";
      const preview = target.closest(".image-editor-card")?.querySelector(".image-preview .cover-media");

      state.content = {
        ...state.content,
        [field]: value,
      };

      if (preview) {
        preview.style.objectPosition = value;
      }
    });
  });

  document.querySelectorAll("[data-zoom-input]").forEach((input) => {
    input.addEventListener("input", (event) => {
      const target = event.currentTarget;
      const field = target.name;
      const value = String(clamp(Number.parseFloat(target.value) || 100, 60, 220));
      const preview = target.closest(".image-editor-card")?.querySelector(".image-preview .cover-media");
      const valueLabel = target.closest("label")?.querySelector("[data-zoom-value]");

      state.content = {
        ...state.content,
        [field]: value,
      };

      target.value = value;

      if (preview) {
        preview.style.transform = `scale(${(Number(value) / 100).toFixed(2)})`;
      }

      if (valueLabel) {
        valueLabel.textContent = `${value}%`;
      }
    });
  });

  document.querySelectorAll("[data-position-target]").forEach((preview) => {
    const positionField = preview.dataset.positionTarget;
    const zoomField = preview.dataset.zoomTarget;
    const positionInput = positionField
      ? document.querySelector(`input[name="${positionField}"]`)
      : null;
    const zoomInput = zoomField
      ? document.querySelector(`input[name="${zoomField}"]`)
      : null;
    const zoomValue = zoomField
      ? document.querySelector(`[data-zoom-value="${zoomField}"]`)
      : null;

    if (!positionField || !positionInput) {
      return;
    }

    let dragging = false;

    const updatePosition = (clientX, clientY) => {
      const rect = preview.getBoundingClientRect();
      const x = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
      const y = clamp(((clientY - rect.top) / rect.height) * 100, 0, 100);
      const value = formatPositionValue({ x, y });
      const media = preview.querySelector(".cover-media");

      state.content = {
        ...state.content,
        [positionField]: value,
      };
      if (media) {
        media.style.objectPosition = value;
      }
      positionInput.value = value;
    };

    preview.addEventListener("pointerdown", (event) => {
      dragging = true;
      preview.classList.add("is-dragging");
      preview.setPointerCapture(event.pointerId);
      updatePosition(event.clientX, event.clientY);
    });

    preview.addEventListener("pointermove", (event) => {
      if (!dragging) {
        return;
      }

      updatePosition(event.clientX, event.clientY);
    });

    const finishDrag = (event) => {
      if (!dragging) {
        return;
      }

      dragging = false;
      preview.classList.remove("is-dragging");

      if (preview.hasPointerCapture(event.pointerId)) {
        preview.releasePointerCapture(event.pointerId);
      }
    };

    preview.addEventListener("pointerup", finishDrag);
    preview.addEventListener("pointercancel", finishDrag);
  });

  document.querySelectorAll("[data-image-reset]").forEach((button) => {
    button.addEventListener("click", () => {
      const field = button.dataset.imageReset;

      if (!field) {
        return;
      }

      const imageConfig = imageConfigs.find((item) => item.key === field);

      const fieldInput = document.querySelector(`input[name="${field}"]`);
      const fallback = imageConfig?.fallback;
      const positionInput = imageConfig?.positionKey
        ? document.querySelector(`input[name="${imageConfig.positionKey}"]`)
        : null;
      const fallbackPosition = imageConfig?.positionKey
        ? defaultContent[imageConfig.positionKey]
        : null;
      const zoomInput = imageConfig?.zoomKey
        ? document.querySelector(`input[name="${imageConfig.zoomKey}"]`)
        : null;
      const zoomValue = imageConfig?.zoomKey
        ? document.querySelector(`[data-zoom-value="${imageConfig.zoomKey}"]`)
        : null;
      const fallbackZoom = imageConfig?.zoomKey
        ? defaultContent[imageConfig.zoomKey]
        : null;

      if (fieldInput && fallback) {
        state.content = {
          ...state.content,
          [field]: fallback,
          ...(imageConfig?.positionKey && fallbackPosition
            ? { [imageConfig.positionKey]: fallbackPosition }
            : {}),
          ...(imageConfig?.zoomKey && fallbackZoom
            ? { [imageConfig.zoomKey]: fallbackZoom }
            : {}),
        };
        state.pendingUploads = {
          ...state.pendingUploads,
        };
        delete state.pendingUploads[field];
        fieldInput.value = fallback;
        if (positionInput && fallbackPosition) {
          positionInput.value = fallbackPosition;
        }
        if (zoomInput && fallbackZoom) {
          zoomInput.value = fallbackZoom;
        }
        if (zoomValue && fallbackZoom) {
          zoomValue.textContent = `${fallbackZoom}%`;
        }
        const preview = fieldInput.closest(".image-editor-card")?.querySelector(".image-preview .cover-media");
        if (preview) {
          preview.src = fallback;
          if (fallbackPosition) {
            preview.style.objectPosition = fallbackPosition;
          }
          if (fallbackZoom) {
            preview.style.transform = `scale(${(Number(fallbackZoom) / 100).toFixed(2)})`;
          }
        }
        state.feedback = "Imagem padrão restaurada. Clique em salvar para publicar.";
        state.error = "";
        renderApp();
      }
    });
  });

  const resetButton = document.querySelector("#reset-content");

  if (resetButton) {
    resetButton.addEventListener("click", async () => {
      await resetRemoteContent();
    });
  }

  const logoutButton = document.querySelector("#logout-button");

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      await supabase.auth.signOut();
      state.session = null;
      state.pendingUploads = {};
      state.feedback = "";
      state.error = "";
      renderApp();
    });
  }
};

const bindLandingEvents = () => {
  const briefingForm = document.querySelector("#contact-briefing-form");

  if (!briefingForm) {
    return;
  }

  briefingForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!briefingForm.reportValidity()) {
      return;
    }

    const formData = new FormData(briefingForm);
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const eventType = String(formData.get("eventType") ?? "").trim();
    const eventDate = String(formData.get("eventDate") ?? "").trim();
    const eventLocation = String(formData.get("eventLocation") ?? "").trim();
    const guestCount = String(formData.get("guestCount") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const status = document.querySelector("#contact-form-status");
    const submitButton = briefingForm.querySelector('button[type="submit"]');

    const dateLabel = eventDate ? eventDate.split("-").reverse().join("/") : "";
    const text = [
      "Olá, Emerson! Vim pelo site e quero consultar a disponibilidade da minha data.",
      `Nome: ${name}`,
      `Tipo: ${eventType}`,
      `Data: ${dateLabel}`,
      eventLocation ? `Local: ${eventLocation}` : "",
      guestCount ? `Convidados: ${guestCount}` : "",
      message ? `Mensagem: ${message}` : "",
    ].filter(Boolean).join("\n");

    const openWhatsapp = (statusMessage) => {
      const whatsappUrl = new URL(state.content.whatsappUrl);
      whatsappUrl.searchParams.set("text", text);

      if (status) {
        status.textContent = statusMessage;
      }

      window.open(whatsappUrl.toString(), "_blank", "noopener,noreferrer");
      briefingForm.reset();

      if (status) {
        window.setTimeout(() => {
          status.textContent = "";
        }, 3200);
      }
    };

    try {
      if (status) {
        status.textContent = "Enviando e preparando o WhatsApp...";
      }

      if (submitButton) {
        submitButton.setAttribute("disabled", "disabled");
      }

      // O contato vira um pedido no app (aparece em Pedidos e no CRM com origem "Site")
      if (!supabaseConfigured) {
        throw new Error("crm_submit_failed");
      }
      const payload = {
        name: name.slice(0, 120),
        whatsapp: phone.slice(0, 30),
        email: email.toLowerCase().slice(0, 160),
        service: eventType.slice(0, 80),
        event_date: eventDate,
        location: eventLocation.slice(0, 160) || null,
        people: guestCount ? `${guestCount} convidados`.slice(0, 60) : null,
        details: message.slice(0, 2000) || null,
        how_found: "Site",
      };
      let { error: leadError } = await supabase.from("budget_requests").insert(payload);
      // O app pede nome e sobrenome; se veio só o primeiro nome, salva mesmo assim
      if (leadError && !/\S{2,}\s+\S{2,}/.test(payload.name)) {
        ({ error: leadError } = await supabase.from("budget_requests").insert({ ...payload, name: `${payload.name} (Site)`.slice(0, 120) }));
      }

      if (leadError) {
        throw new Error("crm_submit_failed");
      }

      openWhatsapp("Recebemos seu contato. Abrindo WhatsApp...");
    } catch {
      openWhatsapp("Abrindo WhatsApp...");
    } finally {
      if (submitButton) {
        submitButton.removeAttribute("disabled");
      }
    }
  });
};

const renderApp = () => {
  const isAdminRoute = window.location.hash === "#admin";
  const markup = isAdminRoute ? renderAdmin() : renderLanding(state.content);

  document.body.classList.toggle("admin-mode", isAdminRoute);
  app.innerHTML = markup;

  if (isAdminRoute) {
    bindAdminEvents();
    return;
  }

  activateReveal();
  bindLandingEvents();
};

// Galeria: abrir foto em tela cheia
let lightboxIndex = 0;
const showLightbox = (index) => {
  const box = document.querySelector("#lightbox");
  if (!box) return;
  lightboxIndex = (index + allPhotos.length) % allPhotos.length;
  const photo = allPhotos[lightboxIndex];
  const img = box.querySelector("img");
  img.src = photo.src;
  img.alt = photo.alt;
  box.hidden = false;
  document.body.style.overflow = "hidden";
};
const hideLightbox = () => {
  const box = document.querySelector("#lightbox");
  if (box) box.hidden = true;
  document.body.style.overflow = "";
};
document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const service = target.closest("[data-servico]");
  if (service) {
    const value = service.getAttribute("data-servico");
    // a página pode se redesenhar ao trocar o endereço (#contato), então aplica logo depois
    [0, 150, 400].forEach((delay) =>
      window.setTimeout(() => {
        const select = document.querySelector('#contact-briefing-form [name="eventType"]');
        if (select && !select.value) select.value = value;
      }, delay),
    );
  }
  const item = target.closest("[data-lightbox]");
  if (item) {
    showLightbox(Number(item.getAttribute("data-lightbox")));
    return;
  }
  if (target.closest(".lightbox-next")) showLightbox(lightboxIndex + 1);
  else if (target.closest(".lightbox-prev")) showLightbox(lightboxIndex - 1);
  else if (target.closest(".lightbox-close") || target.id === "lightbox") hideLightbox();
});
document.addEventListener("keydown", (event) => {
  const box = document.querySelector("#lightbox");
  if (!box || box.hidden) return;
  if (event.key === "Escape") hideLightbox();
  if (event.key === "ArrowRight") showLightbox(lightboxIndex + 1);
  if (event.key === "ArrowLeft") showLightbox(lightboxIndex - 1);
});

const init = async () => {
  renderApp();
  countVisit();
  await Promise.all([fetchContent(), fetchSession(), fetchCampaign()]);
  renderApp();

  if (supabaseConfigured) {
    supabase.auth.onAuthStateChange((_event, session) => {
      state.session = session;
      renderApp();
    });
  }
};

window.addEventListener("hashchange", () => {
  state.pendingUploads = {};
  state.feedback = "";
  state.error = "";
  renderApp();
});

init();
