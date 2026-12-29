import { proposalPhotoDefaults, readPhotoList } from "../../site/src/content.js";
// Textos de venda da proposta, por tipo de evento.
// Usados quando o orçamento nasce de um pedido do site/formulário: o texto fala do evento
// que o cliente pediu (ex.: "festa de empresa" vira texto de confraternização, não de palestra).
// Tudo continua editável no campo "Descrição do orçamento".

const KINDS = [
  {
    id: "confraternizacao",
    test: /confraterniza|festa (de|da) (empresa|firma|equipe|fim de ano)|fim de ano|happy hour|festa corporativa|festa da empresa|festa de empresa/i,
    label: "a confraternização da sua empresa",
    about:
      "A confraternização é o momento em que a equipe se encontra fora da rotina: abraços, brindes, risadas e aquelas fotos que todo mundo vai querer guardar e postar.\n\nRegistramos tudo com discrição, sem atrapalhar a festa: a equipe, os grupos, a decoração, os momentos de descontração e os destaques da noite. Sua empresa ganha imagens para as redes, o endomarketing e a lembrança de cada colaborador.",
    included:
      "- Cobertura da festa no horário contratado\n- Fotos espontâneas da equipe e dos convidados\n- Fotos posadas dos grupos, setores e da diretoria\n- Decoração, ambientação, brindes e momentos especiais\n- Seleção e tratamento profissional de cor e luz\n- Galeria online privada para a equipe ver, baixar e compartilhar\n- Imagens prontas para Instagram, LinkedIn e comunicação interna",
  },
  {
    id: "corporativo",
    test: /corporativ|palestra|congresso|semin[aá]rio|workshop|convenç|feira|lançamento|treinamento|evento (de|da) empresa/i,
    label: "o evento da sua empresa",
    about:
      "Um evento bem fotografado continua trabalhando pela sua marca muito depois de terminar. A cobertura corporativa entrega imagens profissionais para comunicação, redes sociais, relatórios e divulgação dos próximos eventos.\n\nAtuamos com discrição e olhar estratégico, registrando o que valoriza a empresa: as pessoas, o conteúdo e a experiência do evento, com padrão visual consistente e entrega rápida.",
    included:
      "- Cobertura no horário contratado\n- Palestras, painéis, apresentações e premiações\n- Networking, convidados e patrocinadores\n- Ambientação, estandes, marca e detalhes do evento\n- Seleção e tratamento profissional de cor, luz e pele\n- Galeria online privada para ver, baixar e compartilhar\n- Imagens prontas para site, redes sociais e imprensa",
  },
  {
    id: "casamento",
    test: /casamento|noiv|bodas|mini ?wedding|elopement/i,
    label: "o seu casamento",
    about:
      "O dia do casamento passa rápido, e são as fotos que guardam cada detalhe: o olhar na entrada, a emoção dos votos, os abraços da família e a festa.\n\nTrabalhamos com olhar documental e direção leve nos momentos certos, para vocês viverem o dia sem preocupação e receberem uma história completa, bonita e verdadeira.",
    included:
      "- Cobertura no horário contratado\n- Making of, cerimônia, fotos com a família e festa\n- Retratos do casal com direção leve\n- Detalhes, decoração e momentos espontâneos\n- Seleção e tratamento profissional de todas as fotos\n- Galeria online privada para ver, baixar e compartilhar",
  },
  {
    id: "quinze",
    test: /15 anos|quinze anos|debutante/i,
    label: "a sua festa de 15 anos",
    about:
      "Os 15 anos são um marco que a família inteira vai querer lembrar: a entrada, a valsa, os amigos e cada detalhe que foi sonhado por meses.\n\nRegistramos a festa com sensibilidade e direção nos momentos certos, para a debutante aproveitar cada minuto e ter fotos lindas para guardar para sempre.",
    included:
      "- Cobertura no horário contratado\n- Making of, entrada, valsa e cerimonial\n- Fotos com família e amigos\n- Decoração, detalhes e momentos espontâneos\n- Seleção e tratamento profissional de todas as fotos\n- Galeria online privada para ver, baixar e compartilhar",
  },
  {
    id: "infantil",
    test: /anivers[aá]rio infantil|festa infantil|\b1 ?ano\b|primeiro aninho|aninho|mesvers|smash the cake/i,
    label: "a festa do seu pequeno",
    about:
      "Festa infantil passa num piscar de olhos: a decoração que deu tanto trabalho, os sorrisos no parabéns, os avós, os amiguinhos e as caretas mais fofas.\n\nFotografamos com paciência e leveza, sem interromper a brincadeira, para a família curtir a festa e receber lembranças que vão emocionar por muitos anos.",
    included:
      "- Cobertura no horário contratado\n- Decoração, mesa do bolo e detalhes antes da festa\n- Momentos espontâneos das crianças\n- Fotos com família e convidados\n- Parabéns completo\n- Seleção e tratamento profissional de todas as fotos\n- Galeria online privada para ver, baixar e compartilhar",
  },
  {
    id: "gestante",
    test: /gestante|gr[aá]vid|barriga|maternidade|newborn|rec[eé]m.?nascid/i,
    label: "o seu ensaio",
    about:
      "Essa fase passa rápido, e as fotos ficam para sempre. O ensaio é um momento leve e acolhedor, pensado para você se sentir à vontade e linda.\n\nConduzimos cada pose com calma, cuidando da luz, do figurino e dos detalhes, para entregar imagens delicadas que contam a história da chegada de alguém tão esperado.",
    included:
      "- Ensaio com direção durante toda a sessão\n- Orientação de figurino e locação\n- Fotos individuais, com o parceiro(a) e família, se quiser\n- Seleção e tratamento profissional das imagens\n- Galeria online privada para ver, baixar e compartilhar",
  },
  {
    id: "aniversario",
    test: /anivers[aá]rio|festa de \d+ anos|\b\d{2} anos\b/i,
    label: "a sua festa de aniversário",
    about:
      "Aniversário bem comemorado merece ser lembrado: os amigos reunidos, o parabéns, os abraços e aquela decoração caprichada.\n\nRegistramos a festa com leveza e discrição, para você aproveitar com os convidados e depois reviver cada momento nas fotos.",
    included:
      "- Cobertura no horário contratado\n- Decoração e detalhes da festa\n- Fotos com família e convidados\n- Momentos espontâneos e parabéns\n- Seleção e tratamento profissional de todas as fotos\n- Galeria online privada para ver, baixar e compartilhar",
  },
];

export function detectEventKind(...texts) {
  const text = texts.filter(Boolean).join(" ");
  if (!text.trim()) return null;
  return KINDS.find((kind) => kind.test.test(text)) || null;
}

// Linhas que vêm do pedido do site e servem só para o estúdio (não vão para o cliente no PDF)
export const INTERNAL_NOTE_PATTERN = /^(pedido do cliente|hor[aá]rio desejado|pessoas\/convidados|conheceu por)\b/i;

export function readRequestInfo(notes = "") {
  const lines = String(notes || "").split("\n");
  const pick = (re) => {
    const line = lines.find((item) => re.test(item.trim()));
    return line ? line.replace(/^[^:]*:\s*/, "").trim() : "";
  };
  return {
    details: pick(/^pedido do cliente\b/i),
    people: pick(/^pessoas\/convidados\b/i).replace(/[^\d]/g, ""),
  };
}

// "1200", "12h", "12h30", "12:00" -> "12:00"
export function normalizeTime(value) {
  const raw = String(value || "").trim().toLowerCase();
  let match = raw.match(/^(\d{1,2})[:h.]?(\d{2})?h?$/);
  if (!match && /^\d{3,4}$/.test(raw)) match = [raw, raw.slice(0, -2), raw.slice(-2)];
  if (!match) return "";
  const hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  if (hours > 23 || minutes > 59) return "";
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// Frase de abertura pessoal da proposta
export function personalIntro(record = {}) {
  const first = String(record.clientName || "").trim().split(/\s+/)[0] || "";
  const info = readRequestInfo(record.notes);
  const kind = detectEventKind(info.details, record.eventType, record.packageName);
  const what = kind ? kind.label : `o seu ${String(record.eventType || record.packageName || "trabalho").toLowerCase()}`;
  const people = Number(info.people) >= 10 ? `, com cerca de ${info.people} convidados` : "";
  const name = first ? `${first}, ` : "";
  const opening = `${name}preparamos esta proposta especialmente para ${what}${people}.`;
  return opening.charAt(0).toUpperCase() + opening.slice(1);
}

// Sugestão inicial de pacotes (Emerson ajusta os valores no cadastro do serviço)
const SUGGESTED_PACKAGES = {
  casamento: [
    { name: "Essencial", price: 2400, highlight: false, items: "- Cobertura de cerimônia e recepção (até 4h)\n- Retratos do casal e fotos com a família\n- Cerca de 400 fotos tratadas\n- Galeria online privada" },
    { name: "Completo", price: 3200, highlight: true, items: "- Making of, cerimônia e festa (até 7h)\n- Retratos do casal e fotos com a família\n- Cerca de 700 fotos tratadas\n- Prévia com 30 fotos em até 7 dias\n- Galeria online privada" },
    { name: "Premium", price: 4800, highlight: false, items: "- Tudo do Completo, sem limite de horas no dia\n- Ensaio pré-wedding\n- Segundo fotógrafo na cerimônia\n- Álbum impresso\n- Prévia com 30 fotos em até 7 dias" },
  ],
  confraternizacao: [
    { name: "Essencial", price: 750, highlight: false, items: "- Cobertura de até 2 horas\n- Fotos da equipe, grupos e ambientação\n- Cerca de 400 fotos tratadas\n- Galeria online privada" },
    { name: "Completo", price: 950, highlight: true, items: "- Cobertura de até 3 horas\n- Fotos da equipe, grupos, setores e diretoria\n- Cerca de 800 fotos tratadas\n- Prévia com 30 fotos em até 48h para as redes\n- Galeria online privada" },
    { name: "Premium", price: 1450, highlight: false, items: "- Cobertura de até 4 horas\n- Tudo do Completo\n- Retratos individuais da equipe (LinkedIn e site)\n- Vídeo curto para Instagram\n- Prévia com 30 fotos em até 48h" },
  ],
  corporativo: [
    { name: "Essencial", price: 650, highlight: false, items: "- Cobertura de até 2 horas\n- Palestras, convidados e ambientação\n- Cerca de 300 fotos tratadas\n- Galeria online privada" },
    { name: "Completo", price: 1100, highlight: true, items: "- Cobertura de até 4 horas\n- Palestras, networking, estandes e marca\n- Cerca de 600 fotos tratadas\n- Prévia com 30 fotos em até 48h\n- Galeria online privada" },
    { name: "Premium", price: 1900, highlight: false, items: "- Cobertura do dia todo (até 8h)\n- Tudo do Completo\n- Retratos de palestrantes e diretoria\n- Vídeo curto para redes sociais\n- Prévia no mesmo dia" },
  ],
};

export function suggestedPackagesFor(serviceName = "") {
  const kind = detectEventKind(serviceName);
  const list = SUGGESTED_PACKAGES[kind?.id] || SUGGESTED_PACKAGES.confraternizacao;
  return list.map((item) => ({ ...item }));
}

// ---------------------------------------------------------------------------
// Prova social da proposta: números do estúdio, nota do Google, depoimento e fotos parecidas
export const STUDIO_METRICS = [
  { value: "Desde 2010", label: "fotografando histórias" },
  { value: "+800", label: "eventos registrados" },
  { value: "5,0 ★", label: "de nota no Google" },
];

const TESTIMONIALS = {
  casamento: { text: "Extraordinário é o trabalho deles, super recomendo, ficamos muito satisfeitos com o resultado. Eles têm uma sensibilidade e cuidado nos detalhes que fazem total diferença.", author: "Renata Deluca" },
  ensaio: { text: "Eles têm um olhar diferenciado e uma sensibilidade única para a fotografia. Conseguem enxergar a beleza de cada pessoa e fazer com que ela se sinta à vontade, confiante e bonita diante das câmeras.", author: "Clarice Macedo" },
  evento: { text: "Excelente profissional. São muito atenciosos, criam um ambiente muito agradável, o que faz ficarmos à vontade, e as fotos ficam maravilhosas.", author: "Natalina Jardim de Melo Ronchi" },
  geral: { text: "Profissional de excelência! Trabalho impecável, com um olhar sensível e muito cuidado em cada detalhe. O atendimento foi excepcional do início ao fim. Super indico de olhos fechados!", author: "Michelli Souza" },
};

// Fotos de trabalhos parecidos: só onde combinam com o trabalho. Trocáveis na aba Site (Fotos da proposta).
let PROOF_PHOTOS = {
  casamento: readPhotoList(proposalPhotoDefaults.proofPhotosCasamento),
  ensaio: readPhotoList(proposalPhotoDefaults.proofPhotosEnsaio),
};

// Chamado pelo app quando carrega o conteúdo do site
export function setProofPhotosFromContent(content = {}) {
  PROOF_PHOTOS = {
    casamento: readPhotoList(content.proofPhotosCasamento, proposalPhotoDefaults.proofPhotosCasamento).slice(0, 3),
    ensaio: readPhotoList(content.proofPhotosEnsaio, proposalPhotoDefaults.proofPhotosEnsaio).slice(0, 3),
  };
}
export const allProofPhotos = () => [...new Set(Object.values(PROOF_PHOTOS).flat().map((photo) => photo.src))];

const ENSAIO_TEST = /ensaio|pr[eé].?wedding|book|fam[ií]lia|casal|gestante|gr[aá]vid|retrato|newborn/i;

export function proofFor(record = {}) {
  const info = readRequestInfo(record.notes);
  const kind = detectEventKind(info.details, record.eventType, record.packageName);
  const text = [info.details, record.eventType, record.packageName].filter(Boolean).join(" ");
  let group = "geral";
  if (kind?.id === "casamento") group = "casamento";
  else if (kind?.id === "gestante" || ENSAIO_TEST.test(text)) group = "ensaio";
  else if (kind) group = "evento";
  return {
    group,
    metrics: STUDIO_METRICS,
    testimonial: TESTIMONIALS[group] || TESTIMONIALS.geral,
    photos: (PROOF_PHOTOS[group] || []).map((photo) => photo.src),
    focus: Object.fromEntries((PROOF_PHOTOS[group] || []).map((photo) => [photo.src, photo.focus])),
  };
}

export const ALL_PROOF_PHOTOS = allProofPhotos();

// ---------------------------------------------------------------------------
// Linha do tempo da proposta: reserva → dia → prévia → entrega → guardadas 90 dias
export function deliveryTimeline(record = {}) {
  const days = Number(record.recommendedDeliveryDays || 0) || 30;
  const previewPhotos = Number(record.previewPhotosCount || 0);
  const previewHours = Number(record.previewHours || 0) || 48;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(record.eventDate || ""))
    ? String(record.eventDate).split("-").reverse().join("/")
    : "";
  const steps = [
    { title: "Reserva", text: "Contrato e sinal garantem a data" },
    { title: "O grande dia", text: date ? `Cobertura em ${date}` : "Cobertura na data combinada" },
  ];
  if (previewPhotos > 0) steps.push({ title: "Prévia", text: `${previewPhotos} fotos em até ${previewHours}h` });
  steps.push({ title: "Entrega final", text: `Galeria online em até ${days} dias` });
  steps.push({ title: "Fotos guardadas", text: "Por 90 dias após a entrega" });
  return steps;
}
