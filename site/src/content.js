// Conteúdo padrão do site e lista de campos editáveis.
// Usado pelo site e pela aba "Site" do app.

export const imageAssets = {
  heroEntrance: "/images/hero-entrance.jpg",
  heroCouple: "/images/hero-couple.jpg",
  galleryVows: "/images/gallery-vows.jpg",
  galleryCeremony: "/images/gallery-ceremony.jpg",
  galleryBride: "/images/gallery-bride.jpg",
  galleryExit: "/images/gallery-exit.jpg",
};

export const imageConfigs = [
  {
    key: "imageHeroEntrance",
    label: "Hero cerimônia",
    fallback: imageAssets.heroEntrance,
    positionKey: "imageHeroEntrancePosition",
    zoomKey: "imageHeroEntranceZoom",
    previewClass: "image-preview-tall",
  },
  {
    key: "imageHeroCouple",
    label: "Hero casal",
    fallback: imageAssets.heroCouple,
    positionKey: "imageHeroCouplePosition",
    zoomKey: "imageHeroCoupleZoom",
    previewClass: "image-preview-wide",
  },
];

// Galeria principal do site (fotos em public/images/galeria)
export const galleryPhotos = [
  { src: "/images/galeria/01-preparacao.jpg", tag: "Preparação", alt: "Noiva sorrindo no carro a caminho da cerimônia" },
  { src: "/images/galeria/03-igreja.jpg", tag: "Cerimônia", alt: "Entrada da noiva na igreja vista do alto" },
  { src: "/images/galeria/05-olhar.jpg", tag: "O olhar", alt: "Noivo olhando para a noiva no altar" },
  { src: "/images/galeria/04-entrada.jpg", tag: "Entrada", alt: "Noiva entrando de braço dado, sorrindo" },
  { src: "/images/galeria/08-emocao.jpg", tag: "Emoção", alt: "Noiva emocionada abraçada a uma amiga" },
  { src: "/images/galeria/02-madrinhas.jpg", tag: "Madrinhas", alt: "Noiva e madrinhas segurando o buquê" },
  { src: "/images/galeria/06-altar.jpg", tag: "No altar", alt: "Noivo beijando a mão da noiva no altar" },
  { src: "/images/galeria/07-pajens.jpg", tag: "Detalhes", alt: "Pajem e daminha olhando a cerimônia" },
  { src: "/images/galeria/09-saida.jpg", tag: "Saída", alt: "Saída dos noivos com chuva de arroz" },
  { src: "/images/galeria/10-danca.jpg", tag: "Festa", alt: "Noivos dançando abraçados na festa" },
  { src: "/images/galeria/11-casal-noite.jpg", tag: "O casal", alt: "Casal sorrindo sob luzes à noite" },
  { src: "/images/galeria/12-casal-praia.jpg", tag: "Ensaio", alt: "Casal abraçado entre pedras na praia" },
];

// Ponto de foco de cada foto (onde estão os rostos), para recortar sem cortar ninguém
export const photoFocus = {
  "/images/galeria/01-preparacao.jpg": "55% 30%",
  "/images/galeria/02-madrinhas.jpg": "55% 25%",
  "/images/galeria/03-igreja.jpg": "50% 40%",
  "/images/galeria/04-entrada.jpg": "55% 22%",
  "/images/galeria/05-olhar.jpg": "60% 25%",
  "/images/galeria/06-altar.jpg": "50% 25%",
  "/images/galeria/07-pajens.jpg": "55% 45%",
  "/images/galeria/08-emocao.jpg": "75% 40%",
  "/images/galeria/09-saida.jpg": "50% 30%",
  "/images/galeria/10-danca.jpg": "58% 30%",
  "/images/galeria/11-casal-noite.jpg": "60% 42%",
  "/images/galeria/12-casal-praia.jpg": "35% 50%",
  "/images/ensaios/01-pier.jpg": "35% 45%",
  "/images/ensaios/02-campo-carro.jpg": "52% 40%",
  "/images/ensaios/03-abraco.jpg": "33% 35%",
  "/images/ensaios/04-eolicas.jpg": "52% 55%",
  "/images/ensaios/05-por-do-sol.jpg": "42% 45%",
  "/images/ensaios/06-bicicleta.jpg": "45% 35%",
};
export const focusOf = (src) => photoFocus[src] || "50% 40%";

// Fotos da proposta de casamento e da proposta do app (trocáveis na aba Site).
// Cada campo é uma lista: uma foto por linha, "endereço | foco".
const photoLine = (src) => `${src} | ${photoFocus[src] || "50% 40%"}`;
export const proposalPhotoSlots = [
  { key: "wedPhotosHero", label: "Capa da proposta de casamento", hint: "PDF de casamento: 1ª = capa • 2ª, 3ª e 4ª = páginas dos pacotes Essencial, Completo e Premium", count: 6, aspect: "4 / 5", defaults: ["/images/galeria/11-casal-noite.jpg", "/images/galeria/04-entrada.jpg", "/images/galeria/03-igreja.jpg", "/images/galeria/10-danca.jpg", "/images/galeria/12-casal-praia.jpg", "/images/galeria/06-altar.jpg"] },
  { key: "wedPhotosIntro", label: "“Do nosso jeito”", hint: "PDF de casamento: 1ª = página do contato (fundo escuro) • 2ª = foto redonda de “Antes do grande dia”", count: 2, aspect: "3 / 4", defaults: ["/images/galeria/08-emocao.jpg", "/images/ensaios/03-abraco.jpg"] },
  { key: "wedPhotosCta", label: "Faixa do “Vamos conversar?”", hint: "PDF de casamento: 1ª = página dos adicionais", count: 4, aspect: "1 / 1", defaults: ["/images/galeria/01-preparacao.jpg", "/images/galeria/02-madrinhas.jpg", "/images/galeria/09-saida.jpg", "/images/galeria/03-igreja.jpg"] },
  { key: "wedPhotoAbout", label: "Foto de vocês dois", hint: "PDF de casamento: página “Oi, nós somos Emerson e Isabel”", count: 1, aspect: "3 / 4", defaults: ["/images/quem-somos.jpg"] },
  { key: "proofPhotosCasamento", label: "Orçamento de casamento (PDF e link)", hint: "PDF de casamento: as 3 fotos de “Por que nós”", count: 3, aspect: "4 / 3", defaults: ["/images/galeria/04-entrada.jpg", "/images/galeria/08-emocao.jpg", "/images/galeria/11-casal-noite.jpg"] },
  { key: "proofPhotosEnsaio", label: "Orçamento de ensaio (PDF e link)", count: 3, aspect: "4 / 3", defaults: ["/images/ensaios/03-abraco.jpg", "/images/ensaios/05-por-do-sol.jpg", "/images/ensaios/01-pier.jpg"] },
];
export const proposalPhotoDefaults = Object.fromEntries(proposalPhotoSlots.map((slot) => [slot.key, slot.defaults.map(photoLine).join("\n")]));

// "endereço | 50% 40%" por linha -> [{ src, focus }]
export function readPhotoList(text, fallbackText = "") {
  const parse = (value) =>
    String(value || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.lastIndexOf("|");
        const src = (at > 0 ? line.slice(0, at) : line).trim();
        const focus = (at > 0 ? line.slice(at + 1) : "").trim() || photoFocus[src] || "50% 40%";
        return { src, focus };
      })
      .filter((item) => item.src);
  const list = parse(text);
  return list.length ? list : parse(fallbackText);
}

// Bloco "Pré-wedding e ensaios"
export const ensaioPhotos = [
  { src: "/images/ensaios/01-pier.jpg", tag: "Pré-wedding", alt: "Casal se beijando em um píer, em preto e branco" },
  { src: "/images/ensaios/05-por-do-sol.jpg", tag: "Pôr do sol", alt: "Casal dançando na praia ao pôr do sol" },
  { src: "/images/ensaios/03-abraco.jpg", tag: "Ensaio", alt: "Casal abraçado perto de um lago" },
  { src: "/images/ensaios/02-campo-carro.jpg", tag: "Na serra", alt: "Casal no muro de pedra com carro antigo vermelho" },
  { src: "/images/ensaios/04-eolicas.jpg", tag: "No campo", alt: "Casal de mãos dadas no campo com torres eólicas" },
  { src: "/images/ensaios/06-bicicleta.jpg", tag: "Com o pet", alt: "Casal com o cachorrinho na cesta da bicicleta" },
];

export const defaultContent = {
  brandName: "Emerson Honorato Retratos",
  brandInitial: "E",
  eyebrow: "Siderópolis, SC | fotografia com propósito para casamentos",
  heroTitle: "Fotografia de casamento com delicadeza, elegância e verdade.",
  heroText:
    "Uma assinatura fotográfica romântica e autoral para registrar cada gesto, cada encontro e cada emoção do seu grande dia.",
  primaryCta: "Consultar data",
  secondaryCta: "Ver casamento",
  metricOneValue: "Desde 2010",
  metricOneLabel: "fotografando histórias",
  metricTwoValue: "+800",
  metricTwoLabel: "eventos fotografados",
  metricThreeValue: "5,0 ★",
  metricThreeLabel: "nota no Google",
  cardOneTag: "Cerimônia",
  cardOneTitle: "Entradas, votos e presenças registradas com delicadeza e intenção.",
  cardTwoTag: "Wedding",
  cardTwoTitle: "Memórias sofisticadas para celebrar o amor com presença e verdade.",
  portfolioTitle: "Uma cobertura pensada para transformar o casamento em memória viva, elegante e verdadeira.",
  portfolioOneTitle: "Cerimônia",
  portfolioOneText: "O instante do sim, os votos, os olhares e a atmosfera do altar com uma leitura sensível e refinada.",
  portfolioTwoTitle: "Retratos do casal",
  portfolioTwoText: "Pausas leves ao longo do dia para criar imagens românticas, naturais e atemporais.",
  portfolioThreeTitle: "Festa e detalhes",
  portfolioThreeText: "Decoração, encontros, abraços e toda a energia da celebração contados com beleza e verdade.",
  processTitle: "Um processo autoral, elegante e acolhedor, do primeiro contato à entrega final.",
  stepOneTitle: "Curadoria inicial",
  stepOneText: "Entendemos o estilo da celebração, o cronograma e o tipo de memória que vocês desejam viver.",
  stepTwoTitle: "Direção editorial",
  stepTwoText: "Durante o casamento, a direção é sutil e cuidadosa, transformando momentos reais em imagens sofisticadas.",
  stepThreeTitle: "Entrega da coleção",
  stepThreeText: "A seleção final chega tratada com refinamento para ser vista, sentida e lembrada por muitos anos.",
  quote:
    '"Minha fotografia nasce do encontro entre luz, afeto e intenção, para que cada lembrança continue viva com beleza e verdade."',
  testimonialOne: "Eles têm um olhar diferenciado e uma sensibilidade única para a fotografia. Mais do que registrar momentos, conseguem enxergar a beleza de cada pessoa e fazer com que ela se sinta à vontade, confiante, bem e bonita diante das câmeras.",
  testimonialOneAuthor: "Clarice Macedo",
  testimonialTwo: "Profissional de excelência! Trabalho impecável, com um olhar sensível e muito cuidado em cada detalhe. O resultado ficou simplesmente lindo! O atendimento foi excepcional do início ao fim. Super indico de olhos fechados!",
  testimonialTwoAuthor: "Michelli Souza",
  testimonialThree: "Extraordinário é o trabalho deles, super recomendo, ficamos muito satisfeitos com o resultado. Eles têm uma sensibilidade e cuidado nos detalhes que fazem total diferença.",
  testimonialThreeAuthor: "Renata Deluca",
  testimonialFour: "Excelente profissional. São muito atenciosos, criam um ambiente muito agradável, o que faz ficarmos à vontade, e as fotos ficam maravilhosas.",
  testimonialFourAuthor: "Natalina Jardim de Melo Ronchi",
  testimonialFive: "O trabalho deles é incrível, não só o resultado, mas o processo. Me apaixonei pelo trabalho desde o primeiro dia: todo o cuidado, carinho e dedicação.",
  testimonialFiveAuthor: "Tamires Zomer",
  testimonialSix: "Só elogios! Desde o primeiro atendimento, sempre atenciosos, prestativos e dedicados.",
  testimonialSixAuthor: "Lay Damasceno",
  googleRating: "5,0",
  googleCount: "12",
  googleUrl: "https://www.google.com/maps/place/Emerson+Honorato+Retratos/@-28.5967634,-49.426455,17z/data=!4m8!3m7!1s0x952199ea65a5d2b7:0x7f70153fbc1739e!8m2!3d-28.5967634!4d-49.426455!9m1!1b1!16s%2Fg%2F11yfnkv8pd",
  contactTitle: "Vamos criar algo inesquecível?",
  contactText:
    "Atendimentos em Siderópolis, SC e região para casamentos com direção romântica, sensível e acabamento atemporal.",
  whatsappUrl: "https://wa.me/5548999652317",
  instagramUrl: "https://instagram.com/emersonhonoratoretratos",
  heroUrgency: "",
  ensaiosTitle: "Pré-wedding e ensaios de casal",
  ensaiosText:
    "Um ensaio antes do casamento para vocês se acostumarem com a câmera, rirem juntos e ganharem fotos lindas para o save the date, o convite e a decoração da festa.",
  aboutTitle: "Prazer, somos Emerson, Isabel e Eloá Honorato",
  aboutText:
    "Fotografamos histórias desde 2010 e já são mais de 800 eventos registrados, sempre juntos. Em cada um, o mesmo cuidado: deixar todo mundo à vontade, enxergar a beleza de cada pessoa e entregar memórias que emocionam por muitos anos.",
  aboutPointOne: "Desde 2010 fotografando casamentos e ensaios",
  aboutPointTwo: "Estúdio próprio em Siderópolis, SC",
  aboutPointThree: "Atendimento próximo, do primeiro contato à entrega",
  aboutSignature: "Emerson e Isabel Honorato",
  faqTitle: "Perguntas frequentes",
  faqOneQ: "Como faço para reservar a minha data?",
  faqOneA:
    "Envie a data pelo formulário ou pelo WhatsApp. Eu confirmo se ela está livre e mando a proposta. A data fica reservada quando o contrato é assinado.",
  faqTwoQ: "Vocês atendem fora de Siderópolis?",
  faqTwoA:
    "Sim. Atendo Siderópolis, Criciúma e toda a região. Para outras cidades, é só consultar.",
  faqThreeQ: "Como vou receber as fotos?",
  faqThreeA:
    "Em uma galeria online exclusiva do casal, para ver, escolher e baixar as fotos com facilidade.",
  faqFourQ: "Quanto antes devo garantir a data?",
  faqFourA:
    "Quanto antes, melhor: as datas mais procuradas (sextas, sábados e alta temporada) costumam ser reservadas com bastante antecedência.",
  imageHeroEntrance: imageAssets.heroEntrance,
  imageHeroCouple: imageAssets.heroCouple,
  imageGalleryVows: imageAssets.galleryVows,
  imageGalleryCeremony: imageAssets.galleryCeremony,
  imageGalleryBride: imageAssets.galleryBride,
  imageGalleryExit: imageAssets.galleryExit,
  imageHeroEntrancePosition: "center 42%",
  imageHeroEntranceZoom: "100",
  imageHeroCouplePosition: "center center",
  imageHeroCoupleZoom: "100",
  imageGalleryVowsPosition: "center center",
  imageGalleryVowsZoom: "100",
  imageGalleryCeremonyPosition: "center center",
  imageGalleryCeremonyZoom: "100",
  imageGalleryBridePosition: "center 28%",
  imageGalleryBrideZoom: "100",
  imageGalleryExitPosition: "center center",
  imageGalleryExitZoom: "100",
  // ---- Proposta de casamento (página /proposta-casamento) ----
  wedHeroTitle: "Proposta de casamento",
  wedHeroYear: "2027",
  wedHeroText: "Um casamento leve, vivido de verdade, e fotos que contam a história de vocês do jeito que ela aconteceu.",
  wedIntroTitle: "Do nosso jeito",
  wedIntroText: "Fotografamos casamentos desde 2010, sempre juntos: Emerson e Isabel. Dirigimos nos momentos certos e deixamos o resto acontecer, para vocês aproveitarem o dia e se reconhecerem em cada foto.\n\nNosso cuidado começa bem antes do casamento: conversamos sobre o roteiro, os horários, as pessoas importantes e cada detalhe que vocês sonharam.",
  wedProcessTitle: "Antes do grande dia",
  wedProcessSteps: "Conversa inicial: entendemos a história de vocês, o estilo do casamento e o que é importante registrar.\nPré-wedding: um ensaio para vocês se acostumarem com a câmera e com a gente.\nRoteiro do dia: alinhamos horários, locais e as fotos com a família, sem correria.\nNo casamento: chegamos cedo, cuidamos de tudo com discrição e vocês só aproveitam.",
  wedPackagesTitle: "Investimento",
  wedPackagesText: "Cada casamento tem o seu tamanho e o seu ritmo. Escolham o pacote que combina com o dia de vocês; dá para ajustar com os adicionais.",
  wedP1Name: "Essencial",
  wedP1Subtitle: "Para casamentos menores e mini weddings",
  wedP1Price: "R$ 2.400",
  wedP1Items: "Cobertura de até 5 horas (cerimônia e festa)\nUm fotógrafo\nCerca de 400 fotos tratadas em alta resolução\nGaleria online privada para ver, baixar e compartilhar\nEntrega em até 45 dias",
  wedP2Name: "Completo",
  wedP2Subtitle: "O mais escolhido pelos noivos",
  wedP2Price: "R$ 3.200",
  wedP2Items: "Cobertura de até 8 horas (making of, cerimônia e festa)\nEmerson e Isabel fotografando juntos\nEnsaio pré-wedding\nCerca de 700 fotos tratadas em alta resolução\nPrévia com 50 fotos em até 72 horas\nGaleria online privada\nEntrega em até 40 dias",
  wedP3Name: "Premium",
  wedP3Subtitle: "A experiência completa",
  wedP3Price: "R$ 4.800",
  wedP3Items: "Cobertura de até 10 horas, do making of ao fim da festa\nEmerson e Isabel fotografando juntos\nEnsaio pré-wedding com vídeo curto (reels)\nÁlbum 30x30 com 40 páginas e caixa\nCerca de 900 fotos tratadas em alta resolução\nPrévia com 100 fotos em até 48 horas\nEntrega em até 30 dias",
  wedPackagesNote: "Deslocamento incluso para Siderópolis e região (até 50 km). Para outras cidades, combinamos à parte.",
  wedAddonsTitle: "Adicionais",
  wedAddons: "Hora extra | R$ 350\nEnsaio pré ou pós-wedding avulso | R$ 900\nVídeo curto (reels) do casamento | R$ 600\nSegunda fotógrafa no pacote Essencial | R$ 700\nPrévia expressa com 100 fotos em 48 horas | R$ 300",
  wedAlbumsTitle: "Álbuns",
  wedAlbumsText: "Impressão fotográfica de alta qualidade, lâminas que abrem 180° e capa em tecido ou couro ecológico. O álbum dos noivos vem com caixa de proteção.",
  wedAlbums: "Álbum dos noivos 30x30, 40 páginas, com caixa | R$ 1.900\nÁlbum 25x25, 30 páginas | R$ 1.400\nDois álbuns dos pais 15x15 | R$ 900",
  wedExclusiveTitle: "Um casamento por data",
  wedExclusiveText: "Fotografamos apenas um casamento por dia. Assim, toda a nossa atenção e energia ficam com vocês, do começo ao fim.",
  wedCtaTitle: "Vamos conversar?",
  wedCtaText: "Marque uma conversa com a gente pelo WhatsApp: tiramos dúvidas, conhecemos a história de vocês e montamos a proposta do jeito certo.",
  wedFaq: "Vocês fotografam mais de um casamento no mesmo dia? | Não. Fotografamos só um casamento por data.\nComo reservamos a data? | Com a assinatura do contrato e o pagamento do sinal de 50%. O restante pode ser parcelado até o casamento.\nO deslocamento está incluso? | Sim, para Siderópolis e região (até 50 km). Para outras cidades, combinamos à parte.\nVocês fazem vídeo? | Fazemos vídeos curtos (reels) no pré-wedding e no casamento, como adicional ou no pacote Premium.\nEm quanto tempo recebemos as fotos? | Entre 30 e 45 dias, conforme o pacote, com uma prévia logo depois do casamento.\nPor quanto tempo vale esta proposta? | Os valores valem por 7 dias a partir do recebimento e dependem da disponibilidade da data.",
};

export const fieldGroups = [
  {
    title: "Marca e hero",
    fields: [
      ["brandName", "Nome da marca"],
      ["brandInitial", "Inicial da marca"],
      ["eyebrow", "Linha superior"],
      ["heroTitle", "Título principal"],
      ["heroText", "Texto principal"],
      ["heroUrgency", "Aviso de agenda (ex.: Agenda 2027 com poucas datas) — deixe vazio para não mostrar"],
      ["primaryCta", "Botão principal"],
      ["secondaryCta", "Botão secundário"],
    ],
  },
  {
    title: "Métricas e cards",
    fields: [
      ["metricOneValue", "Métrica 1 valor"],
      ["metricOneLabel", "Métrica 1 texto"],
      ["metricTwoValue", "Métrica 2 valor"],
      ["metricTwoLabel", "Métrica 2 texto"],
      ["metricThreeValue", "Métrica 3 valor"],
      ["metricThreeLabel", "Métrica 3 texto"],
      ["cardOneTag", "Card 1 tag"],
      ["cardOneTitle", "Card 1 título"],
      ["cardTwoTag", "Card 2 tag"],
      ["cardTwoTitle", "Card 2 título"],
    ],
  },
  {
    title: "Sessões e processo",
    fields: [
      ["portfolioTitle", "Título da seção de sessões"],
      ["portfolioOneTitle", "Sessão 1 título"],
      ["portfolioOneText", "Sessão 1 texto"],
      ["portfolioTwoTitle", "Sessão 2 título"],
      ["portfolioTwoText", "Sessão 2 texto"],
      ["portfolioThreeTitle", "Sessão 3 título"],
      ["portfolioThreeText", "Sessão 3 texto"],
      ["processTitle", "Título do processo"],
      ["stepOneTitle", "Passo 1 título"],
      ["stepOneText", "Passo 1 texto"],
      ["stepTwoTitle", "Passo 2 título"],
      ["stepTwoText", "Passo 2 texto"],
      ["stepThreeTitle", "Passo 3 título"],
      ["stepThreeText", "Passo 3 texto"],
    ],
  },
  {
    title: "Prova social e contato",
    fields: [
      ["quote", "Frase destaque"],
      ["testimonialOne", "Depoimento 1"],
      ["testimonialOneAuthor", "Autor 1"],
      ["testimonialTwo", "Depoimento 2"],
      ["testimonialTwoAuthor", "Autor 2"],
      ["testimonialThree", "Depoimento 3"],
      ["testimonialThreeAuthor", "Autor 3"],
      ["testimonialFour", "Depoimento 4"],
      ["testimonialFourAuthor", "Autor 4"],
      ["testimonialFive", "Depoimento 5"],
      ["testimonialFiveAuthor", "Autor 5"],
      ["testimonialSix", "Depoimento 6"],
      ["testimonialSixAuthor", "Autor 6"],
      ["googleRating", "Nota no Google"],
      ["googleCount", "Quantidade de avaliações no Google"],
      ["googleUrl", "Link das avaliações no Google"],
      ["contactTitle", "Título do contato"],
      ["contactText", "Texto do contato"],
      ["whatsappUrl", "Link do WhatsApp"],
      ["instagramUrl", "Link do Instagram"],
    ],
  },
  {
    title: "Pré-wedding e ensaios",
    fields: [
      ["ensaiosTitle", "Título"],
      ["ensaiosText", "Texto"],
    ],
  },
  {
    title: "Quem somos",
    fields: [
      ["aboutTitle", "Título"],
      ["aboutText", "Texto"],
      ["aboutPointOne", "Destaque 1"],
      ["aboutPointTwo", "Destaque 2"],
      ["aboutPointThree", "Destaque 3"],
      ["aboutSignature", "Assinatura"],
    ],
  },
  {
    title: "Perguntas frequentes",
    fields: [
      ["faqTitle", "Título"],
      ["faqOneQ", "Pergunta 1"],
      ["faqOneA", "Resposta 1"],
      ["faqTwoQ", "Pergunta 2"],
      ["faqTwoA", "Resposta 2"],
      ["faqThreeQ", "Pergunta 3"],
      ["faqThreeA", "Resposta 3"],
      ["faqFourQ", "Pergunta 4"],
      ["faqFourA", "Resposta 4"],
    ],
  },
  {
    title: "Proposta de casamento (página /proposta-casamento)",
    fields: [
      ["wedHeroTitle", "Título"],
      ["wedHeroYear", "Ano"],
      ["wedHeroText", "Frase da capa"],
      ["wedIntroTitle", "Título — nosso jeito"],
      ["wedIntroText", "Texto — nosso jeito"],
      ["wedProcessTitle", "Título — antes do grande dia"],
      ["wedProcessSteps", "Passos (um por linha: Título: texto)"],
      ["wedPackagesTitle", "Título dos pacotes"],
      ["wedPackagesText", "Texto dos pacotes"],
      ["wedP1Name", "Pacote 1 — nome"],
      ["wedP1Subtitle", "Pacote 1 — para quem é"],
      ["wedP1Price", "Pacote 1 — valor"],
      ["wedP1Items", "Pacote 1 — o que inclui (um por linha)"],
      ["wedP2Name", "Pacote 2 — nome (destaque: mais escolhido)"],
      ["wedP2Subtitle", "Pacote 2 — para quem é"],
      ["wedP2Price", "Pacote 2 — valor"],
      ["wedP2Items", "Pacote 2 — o que inclui (um por linha)"],
      ["wedP3Name", "Pacote 3 — nome"],
      ["wedP3Subtitle", "Pacote 3 — para quem é"],
      ["wedP3Price", "Pacote 3 — valor"],
      ["wedP3Items", "Pacote 3 — o que inclui (um por linha)"],
      ["wedPackagesNote", "Observação dos pacotes (deslocamento etc.)"],
      ["wedAddonsTitle", "Título dos adicionais"],
      ["wedAddons", "Adicionais (um por linha: Item | Valor)"],
      ["wedAlbumsTitle", "Título dos álbuns"],
      ["wedAlbumsText", "Texto dos álbuns"],
      ["wedAlbums", "Álbuns (um por linha: Álbum | Valor)"],
      ["wedExclusiveTitle", "Título — um casamento por data"],
      ["wedExclusiveText", "Texto — um casamento por data"],
      ["wedCtaTitle", "Título — conversa"],
      ["wedCtaText", "Texto — conversa"],
      ["wedFaq", "Perguntas (uma por linha: Pergunta | Resposta)"],
    ],
  },
];
