import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applySpecialDiscount, isSpecialDiscountItem } from "@/lib/specialDiscount";
import { lazyComRecarga } from "@/lib/lazyComRecarga";
import { AlertTriangle, Ban, Bell, Briefcase, CalendarClock, CalendarDays, Camera, ChevronDown, ChevronLeft, ChevronRight, CheckCircle2, Copy, Gift, Clock3, FileText, Image as ImageIcon, Mail, MapPin, Pencil, Phone, Plus, RotateCcw, Save, Search, Send, Trash2, User, Wallet, X, Receipt, TrendingUp, Menu } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import CalendarMini from "@/components/CalendarMini";
import ClientModal from "@/components/ClientModal";
import EventModal from "@/components/EventModal";
import MonthlyLinkDialog, { newMonthlyToken } from "@/components/MonthlyLinkDialog";
import MonthlyPanel from "@/components/MonthlyPanel";
import ServiceModal from "@/components/ServiceModal";
import WhatsAppAgendaTab from "@/components/WhatsAppAgendaTab";
import BudgetRequestsPanel from "@/components/BudgetRequestsPanel";
import ChristmasBookingAdmin from "@/components/ChristmasBookingAdmin";
import NewActivityAlert from "@/components/NewActivityAlert";
import PhotoDeliveryAdmin from "@/components/PhotoDeliveryAdmin";
import ReferralsPanel from "@/components/ReferralsPanel";
import CampaignQueue from "@/components/CampaignQueue";
import SalesReport from "@/components/SalesReport";
import FollowUpPanel from "@/components/FollowUpPanel";
import SafeSection from "@/components/SafeSection";
import StudioHeader from "@/components/StudioHeader";
import PhotoSelectionAdmin from "@/components/PhotoSelectionAdmin";
import PaymentsAdmin from "@/components/PaymentsAdmin";
import FinanceAdmin from "@/components/FinanceAdmin";
import ExpensesAdmin, { expensesForMonth } from "@/components/ExpensesAdmin";
import MonthGoalBar from "@/components/MonthGoalBar";
import WeekAgenda from "@/components/WeekAgenda";
import HelpGuide from "@/components/HelpGuide";
import ChristmasDashboard from "@/components/ChristmasDashboard";
import DuesAndBirthdays, { isAmRecord } from "@/components/DuesAndBirthdays";
import PaymentLinkDialog from "@/components/PaymentLinkDialog";
import FollowUpsPanel from "@/components/FollowUpsPanel";
import ReferralLinkDialog from "@/components/ReferralLinkDialog";
import SideNav, { NAV_LABELS } from "@/components/SideNav";
import useBudgetRequestStats from "@/hooks/useBudgetRequestStats";
import { HomeHeader, SalesFunnel, TodayStrip } from "@/components/HomeOverview";
import RecontactPanel from "@/components/RecontactPanel";
import RevenueChart from "@/components/RevenueChart";
import ContractSignPanel from "@/components/ContractSignPanel";
import { applyCardPayments, historyOf } from "@/lib/finance";
import MonthAgendaCalendar from "@/components/MonthAgendaCalendar";
import { getCampaignId, resolveCurrentCampaign, addMinutesToTime, bookingTotal, fetchAllRows, localDateKey, localTime } from "@/lib/bookings";
import {
  EVENT_STATUS_OPTIONS,
  PAYMENT_OPTIONS,
  STORAGE_KEY,
  defaultSettings,
  defaultForm,
  defaultServiceForm,
  deriveRecordType,
  emptyClient,
  getDefaultStatus,
  getStatusOptions,
  getSuggestedContractTemplate,
  normalizeAppState,
  normalizeClient,
  normalizeRecord,
  normalizeService,
  normalizePackages,
  hasPackages,
  readLocalAppState,
  robustContractTemplate,
} from "@/lib/appModel";
import { fetchRemoteVersion, loadAppState, saveAppState } from "@/lib/appState";
import { buildContractText } from "@/utils/contractText";
import { buildWhatsAppLink } from "@/utils/whatsappMessages";
import { SESSION_KIND_LABEL, getSessionPlan } from "@/lib/sessions";
import { PHOTOGRAPHER_OPTIONS, matchesPhotographer, photographerLabel } from "@/lib/team";
import { findDuplicateGroups, mergeClientData, recordBelongsTo } from "@/lib/duplicates";
import { BUDGET_PUBLIC_BASE, buildBudgetSnapshot } from "@/lib/budgetShare";
import { makeDeliverySlug } from "@/lib/delivery";
import { supabase } from "@/supabase";
import { generateContractPDF, generateEventPDF } from "@/utils/pdfGenerator";
import { generateBudgetPDF, generateReceiptPDF, loadProofPhotos, preparePdfImages } from "@/utils/pdfDocuments";
import {
  buildCommunicationMessage,
  buildCommunicationSubject,
  buildEmailTemplate,
  combineDateTime,
  diffInDays,
  formatCurrency,
  formatDateBR,
  getItemsTotal,
  getTodayLocalISO,
  isConflict,
  normalizeItems,
} from "@/utils/formatters";
import { openExternal } from "@/lib/openExternal";
import HdControlPanel from "@/components/HdControlPanel";
import AmReportsPanel from "@/components/AmReportsPanel";
// Carrossel Álbum carrega só quando a aba é aberta (é pesado)
const CarrosselAlbumPanel = lazyComRecarga(() => import("@/components/CarrosselAlbumPanel"));
const AlbumsPanel = lazyComRecarga(() => import("@/components/album/AlbumsPanel"));
const CrmPanel = lazyComRecarga(() => import("@/components/crm/CrmPanel"));
const SiteEditor = lazyComRecarga(() => import("@/components/SiteEditor"));
const TreatmentQueue = lazyComRecarga(() => import("@/components/TreatmentQueue"));
import { TarefasLista } from "@/components/crm/Tasks";
import { origemDoPedido, tarefasParaHoje } from "@/lib/crm";
import { allProofPhotos, detectEventKind, normalizeTime, setProofPhotosFromContent } from "@/lib/proposalCopy";
import { setWeddingContent } from "@/lib/weddingContent";

const SEARCH_TABS = ["agenda"];
const AUTH_ENABLED = String(import.meta.env.VITE_AUTH_ENABLED || "false").trim().toLowerCase() === "true";
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || "emersomhonorato@gmail.com").trim().toLowerCase();
// Equipe que pode entrar (a mesma lista fica no banco em private.studio_team)
const TEAM_MEMBERS = {
  "emersomhonorato@gmail.com": "Emerson",
  "isahonoratoneuropsicopedagoga@gmail.com": "Isabel",
};
const TEAM_EMAILS = new Set([ADMIN_EMAIL, ...Object.keys(TEAM_MEMBERS)].filter(Boolean));
const isTeamEmail = (email) => TEAM_EMAILS.has(String(email || "").trim().toLowerCase());
// Link de convite ou de "esqueci a senha": o Supabase devolve type=invite/recovery no endereço
const INITIAL_AUTH_LINK = typeof window !== "undefined" ? (window.location.hash.match(/type=(invite|recovery|signup|magiclink)/) || [])[1] || "" : "";

function StatusBadge({ value }) {
  const map = {
    Pendente: "bg-amber-100 text-amber-800 border-amber-200",
    Confirmado: "bg-blue-100 text-blue-800 border-blue-200",
    "Em negociação": "bg-sky-100 text-sky-800 border-sky-200",
    Aprovado: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Concluído: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Cancelado: "bg-red-100 text-red-800 border-red-200",
    Pago: "bg-emerald-100 text-emerald-800 border-emerald-200",
    "Entrada paga": "bg-violet-100 text-violet-800 border-violet-200",
    Atrasado: "bg-red-100 text-red-800 border-red-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        map[value] || "bg-slate-100 text-slate-800 border-slate-200"
      }`}
    >
      {value}
    </span>
  );
}

function MetricCard({ title, value, subtitle }) {
  return (
    <div className="min-w-0 border-b border-r px-5 py-4">
      <p className="text-[13px] text-stone-500">{title}</p>
      <p className="mt-1 truncate text-[1.45rem] font-semibold tabular-nums tracking-tight text-stone-900">{value}</p>
      {subtitle ? <p className="mt-0.5 truncate text-xs text-stone-400">{subtitle}</p> : null}
    </div>
  );
}

function buildClientMatchKey(client = {}) {
  const email = String(client.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;

  // telefone + primeiro nome: o mesmo número pode estar em pessoas diferentes (ex.: o seu, em trabalhos de freelancer)
  const phone = String(client.phone || client.whatsapp || "").replace(/\D/g, "");
  const first = String(client.name || client.clientName || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/)[0] || "";
  if (phone) return `phone:${phone}:${first}`;

  const name = String(client.name || client.clientName || "").trim().toLowerCase();
  if (name) return `name:${name}`;

  return `id:${client.id || crypto.randomUUID()}`;
}

function normalizePhoneDigits(value = "") {
  return String(value || "").replace(/\D/g, "");
}

function formatMonthOptionLabel(key) {
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" })
    .format(new Date(`${key}-01T12:00:00`))
    .replace(" de ", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Indique e ganhe: quem chega pelo link de indicação de outro cliente ganha este desconto
const REFERRAL_DISCOUNT_PERCENT = 10;
const isReferralDiscountItem = (item) => item.type === "Desconto" && /^Desconto de indicação/i.test(String(item.name || ""));

// Recalcula a linha "Desconto de indicação (10%)" sobre os outros itens, a cada vez que o orçamento é salvo
function applyReferralDiscount(items = [], record = {}) {
  const percent = Number(record.referralDiscountPercent || 0);
  if (!percent) return items;
  const others = items.filter((item) => !isReferralDiscountItem(item));
  const base = others.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  if (base <= 0) return others;
  const who = String(record.referredByName || "").trim();
  return [
    ...others,
    {
      id: items.find(isReferralDiscountItem)?.id || crypto.randomUUID(),
      serviceId: "",
      type: "Desconto",
      name: `Desconto de indicação (${percent}%)`,
      description: who ? `Indicação de ${who}` : "Cliente indicado",
      itemDescription: "",
      workDescription: "",
      scopeItems: [],
      quantity: 1,
      unitPrice: -Math.round(base * percent) / 100,
    },
  ];
}

function getBudgetValidityInfo(record = {}, defaultDays = 7) {
  const days = Number(record.budgetValidityDays || defaultDays || 7);
  const baseRaw = record.budgetSentAt || record.createdAt;
  const base = baseRaw ? new Date(baseRaw) : null;

  if (!base || Number.isNaN(base.getTime())) {
    return { days, baseISO: "", expiresISO: "", daysLeft: null, isSent: false };
  }

  const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const expires = new Date(baseDay);
  expires.setDate(expires.getDate() + days);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((expires.getTime() - today.getTime()) / 86400000);

  return {
    days,
    baseISO: toLocalISODate(baseDay),
    expiresISO: toLocalISODate(expires),
    daysLeft,
    isSent: Boolean(record.budgetSentAt),
  };
}

function getBudgetReferenceDate(record = {}) {
  return record.createdAt || record.eventDate || record.updatedAt || "";
}

function getMonthKeyFromDate(value) {
  if (!value) return "";
  const date = new Date(String(value).includes("T") ? value : `${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function App() {
  const [appState, setAppState] = useState(readLocalAppState);
  const [approvalLinkPanel, setApprovalLinkPanel] = useState(null); // { name, url, link, text } ou { loading: true }
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(AUTH_ENABLED);
  const [authError, setAuthError] = useState("");
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [clientForm, setClientForm] = useState(emptyClient);
  const [serviceForm, setServiceForm] = useState(defaultServiceForm);
  const [search, setSearch] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [photographerFilter, setPhotographerFilter] = useState("todos");
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [duplicateKeep, setDuplicateKeep] = useState({});
  const [clientService, setClientService] = useState("Todos");
  const [clientSort, setClientSort] = useState("az");
  const [clientLetter, setClientLetter] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [serviceCategory, setServiceCategory] = useState("Todas");
  const [serviceSort, setServiceSort] = useState("az");
  const [selectedDate, setSelectedDate] = useState(getTodayLocalISO());
  const [selectedMonth, setSelectedMonth] = useState(getTodayLocalISO().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [typeFilter, setTypeFilter] = useState("Todos");
  const [showPastEvents, setShowPastEvents] = useState(false);
  const [realizedSearch, setRealizedSearch] = useState("");
  const [realizedMonthFilter, setRealizedMonthFilter] = useState("all");
  const [realizedStatusFilter, setRealizedStatusFilter] = useState("all");
  const [realizedValueRange, setRealizedValueRange] = useState("all");
  const [canceledSearch, setCanceledSearch] = useState("");
  const [canceledMonthFilter, setCanceledMonthFilter] = useState("all");
  const [canceledValueRange, setCanceledValueRange] = useState("all");
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get("aba");
      return ["dashboard", "agenda", "orcamentos", "entregas", "selecao", "cobrancas", "financeiro", "contas", "natal", "clientes", "whatsapp"].includes(tab) ? tab : "dashboard";
    } catch {
      return "dashboard";
    }
  });
  // Menu lateral: recolhido (só ícones) fica lembrado neste computador; no celular abre como gaveta
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      return localStorage.getItem("menu-recolhido") === "1";
    } catch {
      return false;
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  function toggleNavCollapsed() {
    setNavCollapsed((current) => {
      try {
        localStorage.setItem("menu-recolhido", current ? "0" : "1");
      } catch {
        // sem armazenamento: só não lembra
      }
      return !current;
    });
  }
  const [selectedContractId, setSelectedContractId] = useState("");
  const [selectedReceiptId, setSelectedReceiptId] = useState("");
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [monthlyLink, setMonthlyLink] = useState(null);
  const [paymentLinkFor, setPaymentLinkFor] = useState(null);
  const [budgetRequestsVersion, setBudgetRequestsVersion] = useState(0);
  const [referralLinkFor, setReferralLinkFor] = useState(null);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [hasHydratedRemote, setHasHydratedRemote] = useState(false);
  const [syncStatus, setSyncStatus] = useState("Carregando dados");
  const [syncMessage, setSyncMessage] = useState("Verificando local e nuvem.");
  const [syncConflict, setSyncConflict] = useState(false);
  const [budgetShares, setBudgetShares] = useState({});
  const remoteVersionRef = useRef(null);
  const skipNextSaveRef = useRef(false);
  const dirtyRef = useRef(false);

  const { events, clients, services, settings } = appState;
  const userEmail = session?.user?.email?.toLowerCase() || "";
  const isAuthorized = !AUTH_ENABLED || (Boolean(session?.user) && isTeamEmail(userEmail));
  const userFirstName = TEAM_MEMBERS[userEmail] || "";
  const [needsPassword, setNeedsPassword] = useState(INITIAL_AUTH_LINK === "invite" || INITIAL_AUTH_LINK === "recovery");
  const [passwordForm, setPasswordForm] = useState({ password: "", confirm: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  useEffect(() => {
    if (!AUTH_ENABLED) return undefined;

    let mounted = true;

    async function bootstrapAuth() {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        setSession(initialSession);
        setAuthError("");
      } catch (error) {
        if (!mounted) return;
        setAuthError(error?.message || "Não foi possível validar a sessão no Supabase.");
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    }

    bootstrapAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setNeedsPassword(true);
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthorized) return undefined;

    let alive = true;

    async function hydrate() {
      const result = await loadAppState();
      if (!alive) return;

      if (result.data) {
        remoteVersionRef.current = result.version || null;
        skipNextSaveRef.current = true;
        setAppState(normalizeAppState(result.data));
      }

      setSyncStatus(result.source === "supabase" ? "Sincronizado com Supabase" : "Usando armazenamento local");
      setSyncMessage(result.message);
      setHasHydratedRemote(true);
    }

    hydrate();

    return () => {
      alive = false;
    };
  }, [authLoading, isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  }, [appState, isAuthorized]);

  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return undefined;
    }
    dirtyRef.current = true;
    if (syncConflict) return undefined;

    const timer = window.setTimeout(async () => {
      const result = await saveAppState(appState, remoteVersionRef.current);
      if (result.conflict) {
        setSyncConflict(true);
        setSyncStatus("Atenção: conflito");
        setSyncMessage(result.message);
        return;
      }
      if (result.version) {
        remoteVersionRef.current = result.version;
        dirtyRef.current = false;
      }
      setSyncStatus(result.source === "supabase" ? "Sincronizado com Supabase" : "Usando armazenamento local");
      setSyncMessage(result.message);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [appState, hasHydratedRemote, isAuthorized, syncConflict]);

  // Traz os dados da nuvem (usado ao voltar para o app e para resolver conflito)
  const applyRemoteState = useCallback(async (message) => {
    const result = await loadAppState();
    if (!result.data) return false;
    remoteVersionRef.current = result.version || null;
    skipNextSaveRef.current = true;
    dirtyRef.current = false;
    setAppState(normalizeAppState(result.data));
    setSyncConflict(false);
    setSyncStatus("Sincronizado com Supabase");
    setSyncMessage(message);
    return true;
  }, []);

  // Ao voltar para o app (ex.: celular que ficou aberto), atualiza se outro aparelho salvou algo
  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    let checking = false;
    async function checkRemote() {
      if (checking || document.visibilityState !== "visible" || syncConflict) return;
      checking = true;
      const remote = await fetchRemoteVersion();
      checking = false;
      if (!remote.ok || !remote.version || remote.version === remoteVersionRef.current) return;
      if (dirtyRef.current) {
        setSyncConflict(true);
        setSyncStatus("Atenção: conflito");
        setSyncMessage("Outro aparelho salvou alterações enquanto este tinha mudanças não salvas.");
        return;
      }
      applyRemoteState("Atualizado com as alterações feitas em outro aparelho.");
    }
    window.addEventListener("focus", checkRemote);
    document.addEventListener("visibilitychange", checkRemote);
    const timer = window.setInterval(checkRemote, 60 * 1000);
    return () => {
      window.removeEventListener("focus", checkRemote);
      document.removeEventListener("visibilitychange", checkRemote);
      window.clearInterval(timer);
    };
  }, [hasHydratedRemote, isAuthorized, syncConflict, applyRemoteState]);

  async function keepThisDevice() {
    const result = await saveAppState(appState, null, { force: true });
    if (result.version) {
      remoteVersionRef.current = result.version;
      dirtyRef.current = false;
      setSyncConflict(false);
    }
    setSyncStatus(result.source === "supabase" ? "Sincronizado com Supabase" : "Usando armazenamento local");
    setSyncMessage(result.source === "supabase" ? "Mantidos os dados deste aparelho." : result.message);
  }

  const eventTypes = useMemo(() => services.map((service) => service.name).filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" })), [services]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
      new Date(`${selectedMonth}-01T12:00:00`),
    );
  }, [selectedMonth]);

  const records = useMemo(() => events.map(normalizeRecord), [events]);

  const enrichedRecords = useMemo(() => {
    return records.map((record) => {
      const computedAmount = record.items.length > 0 ? getItemsTotal(record.items) : Number(record.amount || 0);

      return {
        ...record,
        computedAmount,
        hasConflict: record.recordType === "evento" ? records.some((other) => isConflict(record, other)) : false,
        daysLeft: diffInDays(record.eventDate),
        balance: Math.max(computedAmount - Number(record.amountPaid || 0), 0),
      };
    });
  }, [records]);

  const onlyEvents = useMemo(
    () => enrichedRecords.filter((record) => record.recordType === "evento"),
    [enrichedRecords],
  );

  const onlyBudgets = useMemo(
    () => enrichedRecords.filter((record) => record.recordType === "orcamento"),
    [enrichedRecords],
  );

  const activeBudgets = useMemo(
    () => onlyBudgets.filter((record) => record.status !== "Cancelado"),
    [onlyBudgets],
  );

  const canceledBudgets = useMemo(
    () => onlyBudgets.filter((record) => record.status === "Cancelado"),
    [onlyBudgets],
  );

  const filteredEvents = useMemo(() => {
    const today = new Date(`${getTodayLocalISO()}T00:00:00`);

    return onlyEvents
      .filter((record) => {
        const haystack = [
          record.clientName,
          record.email,
          record.phone,
          record.whatsapp,
          record.eventType,
          record.location,
          record.notes,
          record.packageName,
          record.budgetDescription,
        ]
          .join(" ")
          .toLowerCase();

        const matchesSearch = haystack.includes(search.toLowerCase());
        const matchesStatus = statusFilter === "Todos" ? true : record.status === statusFilter;
        const matchesType = typeFilter === "Todos" ? true : record.eventType === typeFilter;

        if (!showPastEvents && record.eventDate) {
          const eventDate = new Date(`${record.eventDate}T00:00:00`);
          if (!Number.isNaN(eventDate.getTime()) && eventDate < today) return false;
        }

        return matchesSearch && matchesStatus && matchesType && matchesPhotographer(record.photographer, photographerFilter);
      })
      .sort((a, b) => {
        const aDate = combineDateTime(a.eventDate, a.startTime || "00:00")?.getTime() || 0;
        const bDate = combineDateTime(b.eventDate, b.startTime || "00:00")?.getTime() || 0;
        return aDate - bDate;
      });
  }, [onlyEvents, search, showPastEvents, statusFilter, typeFilter, photographerFilter]);

  const pastEventsCount = useMemo(() => {
    const today = new Date(`${getTodayLocalISO()}T00:00:00`);

    return onlyEvents.filter((record) => {
      if (!record.eventDate) return false;

      const eventDate = new Date(`${record.eventDate}T00:00:00`);
      return !Number.isNaN(eventDate.getTime()) && eventDate < today;
    }).length;
  }, [onlyEvents]);

  const realizedEvents = useMemo(() => {
    const today = new Date(`${getTodayLocalISO()}T00:00:00`);

    return onlyEvents.filter((record) => {
      if (!record.eventDate) return false;

      const eventDate = new Date(`${record.eventDate}T00:00:00`);
      return !Number.isNaN(eventDate.getTime()) && eventDate < today;
    });
  }, [onlyEvents]);

  const realizedMonthOptions = useMemo(() => {
    const months = new Set();

    realizedEvents.forEach((record) => {
      const eventDate = new Date(`${record.eventDate}T00:00:00`);
      if (Number.isNaN(eventDate.getTime())) return;
      months.add(`${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, "0")}`);
    });

    return Array.from(months)
      .sort()
      .reverse()
      .map((key) => ({
        key,
        label: (() => {
          const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" })
            .format(new Date(`${key}-01T12:00:00`))
            .replace(" de ", " ");
          return label.charAt(0).toUpperCase() + label.slice(1);
        })(),
      }));
  }, [realizedEvents]);

  const realizedStatusOptions = useMemo(() => {
    return Array.from(new Set([
      ...EVENT_STATUS_OPTIONS,
      ...PAYMENT_OPTIONS,
      ...realizedEvents.flatMap((record) => [record.status, record.paymentStatus]).filter(Boolean),
    ]))
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [realizedEvents]);

  const filteredRealizedEvents = useMemo(() => {
    return realizedEvents
      .filter((record) => {
        const clientName = String(record.clientName || "").toLowerCase();
        const amount = Number(record.computedAmount || record.amount || 0);

        if (realizedSearch.trim() && !clientName.includes(realizedSearch.trim().toLowerCase())) return false;

        if (realizedMonthFilter !== "all") {
          const eventDate = new Date(`${record.eventDate}T00:00:00`);
          if (Number.isNaN(eventDate.getTime())) return false;
          const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, "0")}`;
          if (monthKey !== realizedMonthFilter) return false;
        }

        if (
          realizedStatusFilter !== "all" &&
          record.status !== realizedStatusFilter &&
          record.paymentStatus !== realizedStatusFilter
        ) {
          return false;
        }

        if (realizedValueRange === "below500" && amount >= 500) return false;
        if (realizedValueRange === "500to1500" && (amount < 500 || amount >= 1500)) return false;
        if (realizedValueRange === "1500to3000" && (amount < 1500 || amount >= 3000)) return false;
        if (realizedValueRange === "above3000" && amount < 3000) return false;

        return true;
      })
      .sort((a, b) => {
        const aDate = combineDateTime(a.eventDate, a.startTime || "00:00")?.getTime() || 0;
        const bDate = combineDateTime(b.eventDate, b.startTime || "00:00")?.getTime() || 0;
        return bDate - aDate;
      });
  }, [realizedEvents, realizedMonthFilter, realizedSearch, realizedStatusFilter, realizedValueRange]);

  const canceledMonthOptions = useMemo(() => {
    const months = new Set();

    canceledBudgets.forEach((record) => {
      const monthKey = getMonthKeyFromDate(getBudgetReferenceDate(record));
      if (monthKey) months.add(monthKey);
    });

    return Array.from(months)
      .sort()
      .reverse()
      .map((key) => ({ key, label: formatMonthOptionLabel(key) }));
  }, [canceledBudgets]);

  const filteredCanceledBudgets = useMemo(() => {
    return canceledBudgets
      .filter((record) => {
        const haystack = [
          record.clientName,
          record.email,
          record.phone,
          record.whatsapp,
          record.eventType,
          record.location,
          record.notes,
          record.packageName,
          record.budgetDescription,
        ]
          .join(" ")
          .toLowerCase();
        const amount = Number(record.computedAmount || record.amount || 0);

        if (canceledSearch.trim() && !haystack.includes(canceledSearch.trim().toLowerCase())) return false;

        if (canceledMonthFilter !== "all") {
          const monthKey = getMonthKeyFromDate(getBudgetReferenceDate(record));
          if (monthKey !== canceledMonthFilter) return false;
        }

        if (canceledValueRange === "below500" && amount >= 500) return false;
        if (canceledValueRange === "500to1500" && (amount < 500 || amount >= 1500)) return false;
        if (canceledValueRange === "1500to3000" && (amount < 1500 || amount >= 3000)) return false;
        if (canceledValueRange === "above3000" && amount < 3000) return false;

        return true;
      })
      .sort((a, b) => {
        const aDate = new Date(getBudgetReferenceDate(a)).getTime() || 0;
        const bDate = new Date(getBudgetReferenceDate(b)).getTime() || 0;
        return bDate - aDate;
      });
  }, [canceledBudgets, canceledMonthFilter, canceledSearch, canceledValueRange]);

  const selectedDayEvents = useMemo(
    () => onlyEvents.filter((record) => record.eventDate === selectedDate),
    [onlyEvents, selectedDate],
  );

  const nextUpcomingEvent = useMemo(() => {
    const today = new Date(`${getTodayLocalISO()}T00:00:00`);

    return onlyEvents
      .filter((record) => {
        if (!record.eventDate || record.status === "Cancelado") return false;

        const eventDate = new Date(`${record.eventDate}T00:00:00`);
        if (Number.isNaN(eventDate.getTime())) return false;

        return eventDate >= today;
      })
      .sort((a, b) => {
        const aDate = combineDateTime(a.eventDate, a.startTime || "00:00")?.getTime() || 0;
        const bDate = combineDateTime(b.eventDate, b.startTime || "00:00")?.getTime() || 0;
        return aDate - bDate;
      })[0] || null;
  }, [onlyEvents]);

  const selectedDayRevenue = useMemo(
    () => selectedDayEvents.reduce((sum, record) => sum + Number(record.computedAmount || record.amount || 0), 0),
    [selectedDayEvents],
  );

  const uniqueClientsFromEvents = useMemo(() => {
    const safeClients = Array.isArray(clients) ? clients : [];
    const safeRecords = Array.isArray(records) ? records : [];
    const fromRegistered = safeClients.filter(Boolean).map((client) => normalizeClient(client));
    const registeredKeys = new Set(fromRegistered.map((client) => buildClientMatchKey(client)));

    const eventDerived = Array.from(
      new Map(
        safeRecords.filter(Boolean).map((record) => [
          record.clientId || record.email || `${record.clientName}-${record.phone}`,
          {
            id: record.clientId || record.id,
            name: record.clientName,
            cpf: record.clientCpf || "",
            email: record.email,
            phone: record.phone,
            whatsapp: record.whatsapp,
            city: "",
            address: record.clientAddress || "",
            instagram: "",
            notes: record.notes,
          },
        ]),
      ).values(),
    ).map((client) => normalizeClient(client));

    const merged = new Map();

    eventDerived.forEach((client) => {
      merged.set(buildClientMatchKey(client), client);
    });

    fromRegistered.forEach((client) => {
      const key = buildClientMatchKey(client);
      merged.set(key, { ...(merged.get(key) || {}), ...client });
    });

    return Array.from(merged.values())
      .filter((client) => client && typeof client === "object")
      .map((client) => {
        const normalizedClient = normalizeClient(client);

        return {
          ...normalizedClient,
          isRegistered: registeredKeys.has(buildClientMatchKey(normalizedClient)),
        };
      });
  }, [clients, records]);

  // Clientes em duplicidade
  const duplicateGroups = useMemo(
    () => findDuplicateGroups(uniqueClientsFromEvents, settings.duplicateIgnored || []),
    [uniqueClientsFromEvents, settings.duplicateIgnored],
  );

  function ignoreDuplicateGroup(group) {
    updateAppState({ settings: { ...settings, duplicateIgnored: [...(settings.duplicateIgnored || []), group.id].slice(-500) } });
  }

  function mergeDuplicateGroup(group) {
    const keepId = duplicateKeep[group.id] || (group.clients.find((client) => client.isRegistered) || group.clients[0]).id;
    const keep = group.clients.find((client) => client.id === keepId) || group.clients[0];
    const others = group.clients.filter((client) => client.id !== keep.id);
    if (!window.confirm(`Juntar ${group.clients.length} cadastros em "${keep.name}"? Os trabalhos dos outros passam para esse cliente e os cadastros repetidos são apagados.`)) return;
    const merged = normalizeClient({ ...mergeClientData(keep, others), id: keep.isRegistered ? keep.id : crypto.randomUUID() });
    const groupIds = new Set(group.clients.map((client) => client.id));
    const nextClients = appState.clients.filter((client) => !groupIds.has(client.id));
    nextClients.push(merged);
    const nextEvents = appState.events.map((record) => {
      if (!group.clients.some((client) => recordBelongsTo(record, client))) return record;
      return {
        ...record,
        clientId: merged.id,
        clientName: merged.name || record.clientName,
        email: record.email || merged.email,
        phone: record.phone || merged.phone,
        whatsapp: record.whatsapp || merged.whatsapp,
        clientCpf: record.clientCpf || merged.cpf,
        updatedAt: new Date().toISOString(),
      };
    });
    updateAppState({ clients: nextClients, events: nextEvents });
  }

  // Serviços: busca, categoria e ordem
  const serviceCategoryOptions = useMemo(
    () => [...new Set(services.map((service) => String(service.category || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [services],
  );

  const filteredServices = useMemo(() => {
    const strip = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const term = strip(serviceSearch.trim());
    const list = services.filter((service) => {
      if (serviceCategory !== "Todas" && String(service.category || "").trim() !== serviceCategory) return false;
      if (!term) return true;
      return strip([service.name, service.category, service.itemDescription, service.workDescription, service.photoSize].join(" ")).includes(term);
    });
    const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR", { sensitivity: "base" });
    if (serviceSort === "preco-menor") return list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0) || byName(a, b));
    if (serviceSort === "preco-maior") return list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0) || byName(a, b));
    return list.sort(byName);
  }, [services, serviceSearch, serviceCategory, serviceSort]);

  // Clientes: busca, filtro por serviço e ordem alfabética
  const clientJobs = useMemo(() => {
    const digits = (value) => String(value || "").replace(/\D/g, "").slice(-9);
    const lower = (value) => String(value || "").trim().toLowerCase();
    const map = new Map();
    const safeRecords = (Array.isArray(records) ? records : []).filter((record) => record && record.status !== "Cancelado");
    uniqueClientsFromEvents.forEach((client) => {
      const phones = new Set([digits(client.phone), digits(client.whatsapp)].filter((value) => value.length >= 8));
      const email = lower(client.email);
      const name = lower(client.name);
      const jobs = safeRecords.filter((record) =>
        (client.id && record.clientId === client.id) ||
        (email && lower(record.email) === email) ||
        (phones.size && (phones.has(digits(record.phone)) || phones.has(digits(record.whatsapp)))) ||
        (name && lower(record.clientName) === name),
      );
      const services = [...new Set(jobs.map((record) => record.eventType).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
      const lastDate = jobs.map((record) => record.eventDate || "").filter(Boolean).sort().pop() || "";
      map.set(client.id, { services, lastDate, count: jobs.length });
    });
    return map;
  }, [uniqueClientsFromEvents, records]);

  const clientServiceOptions = useMemo(() => {
    const names = new Set();
    clientJobs.forEach((info) => info.services.forEach((name) => names.add(name)));
    return [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [clientJobs]);

  const filteredClients = useMemo(() => {
    const strip = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const term = strip(clientSearch.trim());
    const termDigits = clientSearch.replace(/\D/g, "");
    const list = uniqueClientsFromEvents.filter((client) => {
      const info = clientJobs.get(client.id) || { services: [] };
      if (clientService !== "Todos" && !info.services.includes(clientService)) return false;
      if (clientLetter && strip(client.name).trim().charAt(0).toUpperCase() !== clientLetter) return false;
      if (!term) return true;
      const text = strip([client.name, client.email, client.city, client.instagram, client.cpf, info.services.join(" ")].join(" "));
      if (text.includes(term)) return true;
      return termDigits.length >= 4 && `${client.phone} ${client.whatsapp}`.replace(/\D/g, "").includes(termDigits);
    });
    const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR", { sensitivity: "base" });
    if (clientSort === "za") return list.sort((a, b) => byName(b, a));
    if (clientSort === "recentes") {
      return list.sort((a, b) => String(clientJobs.get(b.id)?.lastDate || "").localeCompare(String(clientJobs.get(a.id)?.lastDate || "")) || byName(a, b));
    }
    return list.sort(byName);
  }, [uniqueClientsFromEvents, clientJobs, clientSearch, clientService, clientSort, clientLetter]);

  // Logo e assinatura reduzidos para os PDFs (evita arquivos de vários MB)
  const [pdfImages, setPdfImages] = useState({ key: "", logoDataUrl: "", signatureDataUrl: "" });
  const pdfImagesKey = `${settings.logoDataUrl?.length || 0}:${settings.signatureDataUrl?.length || 0}`;
  useEffect(() => {
    let active = true;
    preparePdfImages({ logoDataUrl: settings.logoDataUrl, signatureDataUrl: settings.signatureDataUrl }).then((result) => {
      if (active) setPdfImages({ key: pdfImagesKey, logoDataUrl: result.logoDataUrl, signatureDataUrl: result.signatureDataUrl });
    });
    return () => {
      active = false;
    };
  }, [pdfImagesKey, settings.logoDataUrl, settings.signatureDataUrl]);
  // Fotos de trabalhos parecidos para a proposta (do site, reduzidas uma vez)
  const [proofPhotoData, setProofPhotoData] = useState({});
  useEffect(() => {
    let active = true;
    // fotos escolhidas na aba Site (Fotos da proposta); sem internet, usa as do site
    supabase
      .from("landing_content")
      .select("content")
      .eq("slug", "main")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.content) {
          setProofPhotosFromContent(data.content);
          setWeddingContent(data.content);
        }
      })
      .catch(() => {})
      .finally(() => {
        loadProofPhotos(allProofPhotos()).then((map) => {
          if (active) setProofPhotoData(map);
        });
      });
    return () => {
      active = false;
    };
  }, []);
  const pdfSettings = useMemo(
    () => ({
      ...(pdfImages.key === pdfImagesKey
        ? { ...settings, logoDataUrl: pdfImages.logoDataUrl, signatureDataUrl: pdfImages.signatureDataUrl }
        : settings),
      proofPhotoData,
    }),
    [settings, pdfImages, pdfImagesKey, proofPhotoData],
  );

  const budgetPipeline = useMemo(() => {
    return {
      pending: activeBudgets.filter((record) => record.status === "Pendente").length,
      negotiation: activeBudgets.filter((record) => record.status === "Em negociação").length,
      approved: onlyEvents.filter((record) => record.convertedFromBudget).length,
      expired: activeBudgets.filter((record) => {
        const info = getBudgetValidityInfo(record, settings.budgetValidityDays);
        return info.daysLeft !== null && info.daysLeft < 0;
      }).length,
      canceled: canceledBudgets.length,
    };
  }, [activeBudgets, canceledBudgets.length, onlyEvents, settings.budgetValidityDays]);

  // "Para fazer hoje": propostas vencendo (até 2 dias antes ou 3 dias depois) e restante a cobrar até 7 dias antes do ensaio
  const requestStats = useBudgetRequestStats(hasHydratedRemote && isAuthorized, budgetRequestsVersion);

  // Números do menu: pedidos novos e trabalhos já realizados com saldo em aberto
  const navBadges = useMemo(() => {
    const today = getTodayLocalISO();
    // mesma conta do quadro de Cobranças: trabalho já feito e saldo em aberto
    const atrasados = onlyEvents.filter((record) => record.status !== "Cancelado" && !isAmRecord(record) && record.eventDate && record.eventDate < today && Number(record.balance || 0) >= 1).length;
    const badges = {};
    if (requestStats.novos) badges.orcamentos = { valor: requestStats.novos };
    if (atrasados) badges.cobrancas = { valor: atrasados, tom: "alerta" };
    const tarefas = tarefasParaHoje(appState.crm).length;
    if (tarefas) badges.crm = { valor: tarefas, tom: "alerta" };
    return badges;
  }, [onlyEvents, requestStats.novos, appState.crm]);

  // Início: números do quadro "Hoje" e do funil do mês escolhido
  const homeData = useMemo(() => {
    const today = getTodayLocalISO();
    const limit = new Date(`${today}T12:00:00`);
    limit.setDate(limit.getDate() + 7);
    const limitISO = `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, "0")}-${String(limit.getDate()).padStart(2, "0")}`;
    const ativos = onlyEvents.filter((record) => record.status !== "Cancelado" && record.eventDate);
    const mesLocal = (iso) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    };
    const todos = appState.events || [];
    return {
      ensaiosHoje: ativos.filter((record) => record.eventDate === today).length,
      ensaiosSemana: ativos.filter((record) => record.eventDate >= today && record.eventDate <= limitISO).length,
      pedidosMes: requestStats.datas.filter((iso) => mesLocal(iso) === selectedMonth).length,
      orcamentosMes: todos.filter((record) => (record.recordType === "orcamento" || record.convertedFromBudget) && mesLocal(record.createdAt) === selectedMonth).length,
      fechadosMes: todos.filter((record) => record.convertedFromBudget && mesLocal(record.budgetApprovedAt) === selectedMonth).length,
    };
  }, [appState.events, onlyEvents, requestStats.datas, selectedMonth]);

  const followUps = useMemo(() => {
    const budgets = activeBudgets
      .filter((record) => ["Pendente", "Em negociação"].includes(record.status))
      .map((record) => ({ record, info: getBudgetValidityInfo(record, settings.budgetValidityDays) }))
      .filter(({ info }) => info.daysLeft !== null && info.daysLeft >= -3 && info.daysLeft <= 2)
      .sort((a, b) => a.info.daysLeft - b.info.daysLeft);
    const events = onlyEvents
      .filter((record) => record.status !== "Cancelado" && !isAmRecord(record) && Number(record.balance || 0) >= 1 && record.eventDate && record.daysLeft !== null && record.daysLeft >= 0 && record.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return { budgets, events };
  }, [activeBudgets, onlyEvents, settings.budgetValidityDays]);

  const commercialActions = useMemo(() => {
    const reminderDays = Number(settings.reminderDaysBefore || 0);
    const agendaActions = onlyEvents
      .filter((record) => {
        if (record.status === "Cancelado") return false;
        if (record.daysLeft === 0) return settings.reminderSameDay && !record.sameDayReminderSent;
        if (reminderDays > 0 && record.daysLeft === reminderDays) return !record.reminderSent;
        return false;
      })
      .map((record) => ({
        id: `event-${record.id}`,
        type: record.daysLeft === 0 ? "lembrete_hoje" : "lembrete",
        title: record.daysLeft === 0 ? "Lembrete de hoje" : "Lembrete agendado",
        description: `${record.clientName} · ${record.eventType} · ${record.eventDate ? formatDateBR(record.eventDate) : "Sem data"}`,
        record,
      }));

    const budgetActions = activeBudgets
      .filter((record) => ["Pendente", "Em negociação"].includes(record.status))
      .map((record) => ({ record, info: getBudgetValidityInfo(record, settings.budgetValidityDays) }))
      .sort((a, b) => (a.info.daysLeft ?? 9999) - (b.info.daysLeft ?? 9999))
      .slice(0, 4)
      .map(({ record }) => ({
        id: `budget-${record.id}`,
        type: "proposta",
        title: "Follow-up de proposta",
        description: `${record.clientName} · ${record.eventType || "Orçamento"} · ${formatCurrency(record.computedAmount)}`,
        record,
      }));

    const paymentActions = onlyEvents
      .filter((record) => record.status !== "Cancelado" && Number(record.balance || 0) > 0)
      .slice(0, 4)
      .map((record) => ({
        id: `payment-${record.id}`,
        type: "cobranca",
        title: "Cobrança pendente",
        description: `${record.clientName} · saldo ${formatCurrency(record.balance)}`,
        record,
      }));

    return [...agendaActions, ...budgetActions, ...paymentActions].slice(0, 6);
  }, [onlyEvents, activeBudgets, settings.reminderDaysBefore, settings.reminderSameDay, settings.budgetValidityDays]);

  const contractRecords = useMemo(
    () => enrichedRecords.filter((record) => record.clientName || record.eventType || record.packageName),
    [enrichedRecords],
  );

  const receiptRecords = useMemo(
    () => onlyEvents.filter((record) => Number(record.amountPaid || 0) > 0),
    [onlyEvents],
  );

  const selectedContract = useMemo(() => {
    return contractRecords.find((record) => record.id === selectedContractId) || contractRecords[0] || null;
  }, [contractRecords, selectedContractId]);

  const selectedReceipt = useMemo(() => {
    return receiptRecords.find((record) => record.id === selectedReceiptId) || receiptRecords[0] || null;
  }, [receiptRecords, selectedReceiptId]);

  const contractPreview = useMemo(() => {
    if (!selectedContract) return "";
    return buildContractText(selectedContract, settings, services);
  }, [selectedContract, settings, services]);

  const contractPreviewBlocks = useMemo(() => {
    if (!contractPreview) return [];

    let seenFirstBody = false;

    return contractPreview
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        if (index === 0) {
          return { type: "title", text: line };
        }

        if (/^\d+\.\s/.test(line) || line === "ASSINATURAS") {
          return { type: "section", text: line };
        }

        if (line.endsWith(":") && line.length <= 42) {
          return { type: "label", text: line };
        }

        if (!seenFirstBody) {
          seenFirstBody = true;
          return { type: "intro", text: line };
        }

        if (line.length <= 68 && !/[.!?]$/.test(line) && !/[,:;]$/.test(line)) {
          return { type: "bullet", text: line };
        }

        return { type: "body", text: line };
      });
  }, [contractPreview]);

  const metrics = useMemo(() => {
    const [selectedYear, selectedMonthNumber] = selectedMonth.split("-").map(Number);

    const monthEvents = onlyEvents.filter((record) => {
      if (!record.eventDate) return false;
      const date = new Date(`${record.eventDate}T12:00:00`);
      return date.getMonth() === selectedMonthNumber - 1 && date.getFullYear() === selectedYear;
    });

    // Valores do mês escolhido
    const activeMonthEvents = monthEvents.filter((record) => record.status !== "Cancelado");
    const totalRevenue = activeMonthEvents.reduce((sum, record) => sum + Number(record.computedAmount || record.amount || 0), 0);
    // Dinheiro que entrou no mês (pela data de cada pagamento; sem data, conta no mês do trabalho)
    const received = onlyEvents.reduce((sum, record) => sum + historyOf(record)
      .filter((payment) => String(payment.date || record.eventDate || "").slice(0, 7) === selectedMonth)
      .reduce((acc, payment) => acc + Number(payment.amount || 0), 0), 0);
    // Saldo em aberto de todos os trabalhos não cancelados
    const prevDate = new Date(selectedYear, selectedMonthNumber - 2, 1);
    const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    const receivedPrev = onlyEvents.reduce((sum, record) => sum + historyOf(record)
      .filter((payment) => String(payment.date || record.eventDate || "").slice(0, 7) === prevMonth)
      .reduce((acc, payment) => acc + Number(payment.amount || 0), 0), 0);
    const pending = onlyEvents
      .filter((record) => record.status !== "Cancelado")
      .reduce((sum, record) => sum + Math.max(Number(record.computedAmount || record.amount || 0) - Number(record.amountPaid || 0), 0), 0);
    const monthExpenses = expensesForMonth(appState.expenses || [], selectedMonth);
    const expensesTotal = monthExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expensesPaid = monthExpenses
      .filter((item) => item.status === "pago")
      .reduce((sum, item) => sum + Number(item.paidAmount ?? item.amount ?? 0), 0);
    const profit = received - expensesPaid;
    const expectedProfit = totalRevenue - expensesTotal;
    const potentialRevenue = activeBudgets.reduce((sum, record) => sum + Number(record.computedAmount || record.amount || 0), 0);

    // Conversão = trabalhos fechados ÷ (fechados + cancelados + orçamentos em aberto)
    const wonCount = onlyEvents.filter((record) => record.status !== "Cancelado").length;
    const lostCount = canceledBudgets.length + onlyEvents.filter((record) => record.status === "Cancelado").length;
    const conversionBase = wonCount + lostCount + activeBudgets.length;
    const conversionRate = conversionBase > 0 ? Math.round((wonCount / conversionBase) * 100) : 0;

    return {
      totalEvents: onlyEvents.length,
      monthEvents: monthEvents.length,
      confirmedEvents: onlyEvents.filter((record) => ["Confirmado", "Concluído"].includes(record.status)).length,
      totalRevenue,
      received,
      receivedPrev,
      pending,
      expensesTotal,
      expensesPaid,
      profit,
      expectedProfit,
      openBudgets: activeBudgets.filter((record) => ["Pendente", "Em negociação"].includes(record.status)).length,
      potentialRevenue,
      conversionRate,
      totalClients: uniqueClientsFromEvents.length,
      totalServices: services.length,
    };
  }, [activeBudgets, appState.expenses, canceledBudgets.length, onlyEvents, selectedMonth, services.length, uniqueClientsFromEvents.length]);

  function changeSelectedMonth(direction) {
    const baseDate = new Date(`${selectedMonth}-01T12:00:00`);
    baseDate.setMonth(baseDate.getMonth() + direction);
    const year = baseDate.getFullYear();
    const month = String(baseDate.getMonth() + 1).padStart(2, "0");
    const nextMonth = `${year}-${month}`;

    setSelectedMonth(nextMonth);
    setSelectedDate(`${nextMonth}-01`);
  }

  function updateAppState(partial) {
    setAppState((current) => normalizeAppState({ ...current, ...partial }));
  }

  // Cada pedido do formulário vira um cliente cadastrado (uma vez só; não duplica quem já existe)
  const importClientsFromRequests = useCallback((requests = []) => {
    setAppState((current) => {
      const imported = new Set(current.settings?.importedRequestIds || []);
      const pending = requests.filter((request) => request?.id && request.name && !imported.has(request.id) && request.status !== "arquivado");
      if (!pending.length) return current;

      const clientsList = [...(current.clients || [])];
      const leads = { ...(current.crm?.leads || {}) };
      pending.forEach((request) => {
        imported.add(request.id);
        const email = String(request.email || "").trim().toLowerCase();
        const phone = normalizePhoneDigits(request.whatsapp);
        const existingIndex = clientsList.findIndex((client) => {
          const clientEmail = String(client.email || "").trim().toLowerCase();
          const clientPhones = [normalizePhoneDigits(client.phone), normalizePhoneDigits(client.whatsapp)].filter(Boolean);
          return (email && clientEmail === email) || (phone && clientPhones.includes(phone));
        });
        if (existingIndex >= 0) {
          const requestCpf = String(request.cpf || "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
          const found = clientsList[existingIndex];
          const optIn = typeof request.marketing_opt_in === "boolean" ? request.marketing_opt_in : null;
          if ((request.birth_date && !found.birthDate) || (requestCpf && !found.cpf) || (optIn !== null && found.marketingOptIn !== optIn)) {
            clientsList[existingIndex] = { ...found, birthDate: found.birthDate || request.birth_date || "", cpf: found.cpf || requestCpf, marketingOptIn: optIn ?? found.marketingOptIn ?? null };
          }
          return;
        }

        const newClient = normalizeClient({
          name: String(request.name).trim(),
          birthDate: request.birth_date || "",
          marketingOptIn: typeof request.marketing_opt_in === "boolean" ? request.marketing_opt_in : null,
          cpf: String(request.cpf || "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"),
          email,
          phone: request.whatsapp || "",
          whatsapp: request.whatsapp || "",
          city: request.location || "",
          notes: [
            `Cadastrado pelo formulário de pedido em ${String(request.created_at || "").slice(0, 10).split("-").reverse().join("/")}.`,
            request.service ? `Interesse: ${request.service}${request.event_date ? ` (${request.event_date.split("-").reverse().join("/")})` : ""}.` : "",
            request.how_found ? `Conheceu por: ${request.how_found}${request.referred_by ? ` (${request.referred_by})` : ""}.` : "",
          ].filter(Boolean).join(" "),
        });
        clientsList.push(newClient);
        // No CRM: entra como "Novo contato", com a origem que a pessoa marcou (ex.: Site)
        const origem = origemDoPedido(request.how_found);
        if (origem && !leads[newClient.id]) {
          leads[newClient.id] = { stage: "novo", tags: [], source: origem, lostReason: "", updatedAt: new Date().toISOString() };
        }
      });

      return normalizeAppState({
        ...current,
        clients: clientsList,
        crm: { ...(current.crm || {}), leads },
        settings: { ...current.settings, importedRequestIds: Array.from(imported).slice(-500) },
      });
    });
  }, []);

  // Pedido de orçamento corrigido (telefone/e-mail/nome errado): corrige também o cliente cadastrado a partir dele
  const correctClientFromRequest = useCallback((before = {}, after = {}) => {
    const oldPhone = normalizePhoneDigits(before.whatsapp);
    const oldEmail = String(before.email || "").trim().toLowerCase();
    const oldName = String(before.name || "").trim().toLowerCase();
    setAppState((current) => {
      const list = current.clients || [];
      const index = list.findIndex((client) => {
        const phones = [normalizePhoneDigits(client.phone), normalizePhoneDigits(client.whatsapp)].filter(Boolean);
        if (oldPhone && phones.includes(oldPhone)) return true;
        if (oldEmail && String(client.email || "").trim().toLowerCase() === oldEmail) return true;
        return Boolean(oldName) && String(client.name || "").trim().toLowerCase() === oldName && !phones.length;
      });
      if (index < 0) return current;
      const found = list[index];
      const updated = {
        ...found,
        name: after.name || found.name,
        email: after.email ?? found.email,
        whatsapp: normalizePhoneDigits(found.whatsapp) === oldPhone || !found.whatsapp ? after.whatsapp || "" : found.whatsapp,
        phone: normalizePhoneDigits(found.phone) === oldPhone || !found.phone ? after.whatsapp || "" : found.phone,
      };
      const clients = [...list];
      clients[index] = updated;
      return normalizeAppState({ ...current, clients });
    });
  }, []);

  // Reservas da agenda de Natal -> viram agendamento na Agenda + cliente cadastrado (uma vez só)
  // Pagamentos com cartão (Mercado Pago) ligados a um trabalho viram baixa automática no Financeiro
  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    let stopped = false;
    async function syncCardPayments() {
      const { data, error } = await supabase
        .from("payments")
        .select("id, event_id, status, amount, paid_amount, paid_at, installments, description")
        .eq("status", "pago")
        .not("event_id", "is", null)
        .limit(1000);
      if (stopped || error || !data?.length) return;
      setAppState((current) => {
        const events = applyCardPayments(current.events || [], data);
        return events ? normalizeAppState({ ...current, events }) : current;
      });
    }
    syncCardPayments();
    const timer = setInterval(syncCardPayments, 120000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [hasHydratedRemote, isAuthorized]);

  const importBookingsAsEvents = useCallback((bookingList = [], campaign = null) => {
    setAppState((current) => {
      const imported = new Set(current.settings?.importedBookingIds || []);
      const pending = bookingList.filter((booking) => booking?.id && booking.status !== "cancelado" && !imported.has(booking.id));

      // Sincroniza reservas já importadas: sinal recebido / cancelamento
      const byId = new Map(bookingList.map((booking) => [booking.id, booking]));
      let changed = false;
      const syncedEvents = (current.events || []).map((item) => {
        const booking = item.bookingId ? byId.get(item.bookingId) : null;
        if (!booking) return item;
        if (booking.status === "cancelado" && item.status !== "Cancelado") {
          changed = true;
          return { ...item, status: "Cancelado", updatedAt: new Date().toISOString() };
        }
        if (booking.status === "confirmado" && item.status === "Pendente") {
          changed = true;
          return {
            ...item,
            status: "Confirmado",
            amountPaid: Math.max(Number(item.amountPaid || 0), Number(booking.deposit_amount || 0)),
            paymentStatus: Number(booking.deposit_amount || 0) >= bookingTotal(booking) ? "Pago" : "Entrada paga",
            receiptDate: String(booking.paid_at || new Date().toISOString()).slice(0, 10),
            receiptMethod: "Pix",
            receiptReference: `Sinal — ${campaign?.title || "ensaio"}`,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
      if (!pending.length && !changed) return current;

      const clientsList = [...(current.clients || [])];
      const eventsList = [...syncedEvents];
      const slotMinutes = Number(campaign?.slot_minutes || 30);
      const extraPrice = Number(campaign?.extra_photo_price || 0);

      pending.forEach((booking) => {
        imported.add(booking.id);
        const email = String(booking.email || "").trim().toLowerCase();
        const phone = normalizePhoneDigits(booking.whatsapp);
        const bookingCpf = String(booking.cpf || "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
        const bookingBirth = String(booking.birth_date || "").slice(0, 10);
        const clientIndex = clientsList.findIndex((item) => {
          const itemEmail = String(item.email || "").trim().toLowerCase();
          const phones = [normalizePhoneDigits(item.phone), normalizePhoneDigits(item.whatsapp)].filter(Boolean);
          return (email && itemEmail === email) || (phone && phones.includes(phone));
        });
        let client = clientIndex >= 0 ? clientsList[clientIndex] : null;
        const bookingOptIn = typeof booking.marketing_opt_in === "boolean" ? booking.marketing_opt_in : null;
        if (client && ((bookingCpf && !client.cpf) || (bookingBirth && !client.birthDate) || (bookingOptIn !== null && client.marketingOptIn !== bookingOptIn))) {
          client = { ...client, cpf: client.cpf || bookingCpf, birthDate: client.birthDate || bookingBirth, marketingOptIn: bookingOptIn ?? client.marketingOptIn ?? null };
          clientsList[clientIndex] = client;
        }
        if (!client) {
          client = normalizeClient({
            name: String(booking.name || "").trim(),
            cpf: bookingCpf,
            birthDate: bookingBirth,
            marketingOptIn: typeof booking.marketing_opt_in === "boolean" ? booking.marketing_opt_in : null,
            email,
            phone: booking.whatsapp || "",
            whatsapp: booking.whatsapp || "",
            notes: `Cadastrado pela agenda online (${campaign?.title || "ensaio"}).`,
          });
          clientsList.push(client);
        }

        const startTime = localTime(booking.starts_at);
        const sessionMinutes = slotMinutes * (booking.is_double ? 2 : 1);
        const depositPaid = booking.status === "confirmado" ? Number(booking.deposit_amount || 0) : 0;
        eventsList.push(normalizeRecord({
          recordType: "evento",
          status: booking.status === "confirmado" ? "Confirmado" : "Pendente",
          paymentStatus: depositPaid > 0 ? (depositPaid >= bookingTotal(booking) ? "Pago" : "Entrada paga") : "Pendente",
          receiptMethod: depositPaid > 0 ? "Pix" : "",
          receiptReference: depositPaid > 0 ? `Sinal — ${campaign?.title || "ensaio"}` : "",
          bookingId: booking.id,
          clientId: client.id,
          clientName: client.name || booking.name,
          clientCpf: client.cpf || bookingCpf,
          whatsapp: booking.whatsapp || "",
          phone: booking.whatsapp || "",
          email,
          eventType: campaign?.title || "Ensaio temático",
          packageName: `${campaign?.title || "Ensaio"} — ${booking.package_photos || ""} fotos`,
          eventDate: localDateKey(booking.starts_at),
          startTime,
          endTime: addMinutesToTime(startTime, sessionMinutes),
          location: campaign?.location || "",
          amount: bookingTotal(booking),
          amountPaid: depositPaid,
          editedPhotosCount: Number(booking.package_photos || 0),
          budgetDescription: `${campaign?.title || "Ensaio"} (${sessionMinutes} min${booking.is_double ? ", ensaio especial de 1 hora" : ""}) com ${booking.package_photos} fotos tratadas${Number(booking.extra_people) ? ` + ${booking.extra_people} pessoa(s) extra(s) (R$ ${Number(booking.extra_people_amount || 0).toFixed(2).replace(".", ",")})` : ""}.${extraPrice ? ` Fotos extras: R$ ${extraPrice.toFixed(2).replace(".", ",")} cada.` : ""}`,
          notes: [
            booking.notes ? `Observação do cliente: ${booking.notes}` : "",
            booking.status === "aguardando_sinal" ? `Aguardando sinal de R$ ${Number(booking.deposit_amount || 0).toFixed(2).replace(".", ",")} via Pix.` : "",
            "Reservado pela agenda online.",
          ].filter(Boolean).join("\n"),
          createdAt: booking.created_at || new Date().toISOString(),
        }));
      });

      return normalizeAppState({
        ...current,
        clients: clientsList,
        events: eventsList,
        settings: { ...current.settings, importedBookingIds: Array.from(imported).slice(-2000) },
      });
    });
  }, []);

  // Reserva cancelada na aba Natal -> agendamento correspondente fica "Cancelado"
  // Reserva virou ensaio de 1 hora (aba Ensaios) -> atualiza o agendamento correspondente
  const updateBookingEvent = useCallback((booking, campaign, options = {}) => {
    const slotMinutes = Number(campaign?.slot_minutes || 30) * (booking.is_double ? 2 : 1);
    if (options.moved) {
      // Remarcação: muda data e horário do evento na Agenda
      setAppState((current) => normalizeAppState({
        ...current,
        events: (current.events || []).map((item) => {
          if (item.bookingId !== booking.id) return item;
          const startTime = localTime(booking.starts_at);
          return {
            ...item,
            eventDate: localDateKey(booking.starts_at),
            startTime,
            endTime: addMinutesToTime(startTime, slotMinutes),
            notes: [item.notes, `Remarcado para ${localDateKey(booking.starts_at).split("-").reverse().join("/")} às ${startTime}.`].filter(Boolean).join("\n"),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      return;
    }
    setAppState((current) => normalizeAppState({
      ...current,
      events: (current.events || []).map((item) => {
        if (item.bookingId !== booking.id) return item;
        const startTime = item.startTime || localTime(booking.starts_at);
        return {
          ...item,
          endTime: addMinutesToTime(startTime, slotMinutes),
          amount: bookingTotal(booking),
          editedPhotosCount: Number(booking.package_photos || item.editedPhotosCount || 0),
          packageName: `${campaign?.title || "Ensaio"} — ${booking.package_photos || ""} fotos${booking.is_double ? " (1 hora)" : ""}`,
          notes: [item.notes, booking.is_double ? "Transformado em ensaio especial de 1 hora pelo estúdio." : ""].filter(Boolean).join("\n"),
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const markBookingEventCanceled = useCallback((booking) => {
    setAppState((current) => normalizeAppState({
      ...current,
      events: (current.events || []).map((item) =>
        item.bookingId === booking.id ? { ...item, status: "Cancelado", updatedAt: new Date().toISOString() } : item,
      ),
    }));
  }, []);

  // Ao abrir o app: traz reservas novas da agenda de Natal para a Agenda
  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    let active = true;
    resolveCurrentCampaign(supabase).then(() => Promise.all([
      supabase.from("booking_campaigns").select("*").eq("id", getCampaignId()).maybeSingle(),
      fetchAllRows(() => supabase.from("bookings").select("*").eq("campaign_id", getCampaignId()).order("created_at")),
    ])).then(([campaignRes, bookingRes]) => {
      if (active && !campaignRes.error && !bookingRes.error && bookingRes.data) {
        importBookingsAsEvents(bookingRes.data, campaignRes.data);
      }
    });
    return () => {
      active = false;
    };
  }, [hasHydratedRemote, isAuthorized, importBookingsAsEvents]);

  // Sessões mensais marcadas pelo cliente no link /mensal -> entram na Agenda ligadas ao contrato
  const importMonthlyBookings = useCallback((list = []) => {
    setAppState((current) => {
      const imported = new Set(current.settings?.importedMonthlyIds || []);
      const already = new Set((current.events || []).map((item) => item.monthlyBookingId).filter(Boolean));
      const pending = list.filter((row) => row?.id && row.status === "confirmado" && !imported.has(row.id) && !already.has(row.id));
      if (!pending.length) return current;
      const events = [...(current.events || [])];
      pending.forEach((row) => {
        imported.add(row.id);
        const parent = events.find((item) => String(item.id) === String(row.contract_id));
        if (!parent) return;
        const number = events.filter((item) => item.parentEventId === parent.id && item.status !== "Cancelado").length + 1;
        const startTime = localTime(row.starts_at);
        const minutes = Math.max(30, Math.round((new Date(row.ends_at) - new Date(row.starts_at)) / 60000) || 120);
        events.push(normalizeRecord({
          recordType: "evento",
          clientId: parent.clientId || "",
          clientName: parent.clientName || row.client_name || "",
          clientCpf: parent.clientCpf || "",
          clientAddress: parent.clientAddress || "",
          email: parent.email || "",
          phone: parent.phone || "",
          whatsapp: parent.whatsapp || "",
          eventType: `Sessão mensal ${number}`,
          eventDate: localDateKey(row.starts_at),
          startTime,
          endTime: addMinutesToTime(startTime, minutes),
          status: "Confirmado",
          paymentStatus: "Pago",
          parentEventId: parent.id,
          sessionKind: "mensal",
          sessionNumber: number,
          sessionTheme: row.theme || "",
          monthlyBookingId: row.id,
          notes: [
            `Marcada pelo cliente no link de agendamento mensal (${new Date(row.created_at || Date.now()).toLocaleString("pt-BR")}).`,
            row.notes ? `Recado do cliente: ${row.notes}` : "",
            `Incluído no contrato: ${parent.eventType || "acompanhamento"}.`,
          ].filter(Boolean).join("\n"),
          createdAt: row.created_at || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }));
      });
      return normalizeAppState({
        ...current,
        events,
        settings: { ...current.settings, importedMonthlyIds: Array.from(imported).slice(-2000) },
      });
    });
  }, []);

  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    let active = true;
    const pull = () =>
      supabase.from("monthly_bookings").select("*").eq("status", "confirmado").order("created_at").limit(1000).then(({ data, error }) => {
        if (active && !error && data) importMonthlyBookings(data);
      });
    pull();
    const timer = setInterval(pull, 120000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [hasHydratedRemote, isAuthorized, importMonthlyBookings]);

  function openMonthlyLink(record) {
    let token = record.monthlyToken;
    if (!token) {
      token = newMonthlyToken();
      setAppState((current) => normalizeAppState({
        ...current,
        events: (current.events || []).map((item) => (item.id === record.id ? { ...item, monthlyToken: token, updatedAt: new Date().toISOString() } : item)),
      }));
    }
    setMonthlyLink({ id: record.id, token });
  }

  // Respostas do cliente no link do orçamento -> aprova (vira agendamento) ou marca como perdido
  const applyBudgetResponses = useCallback((shares = []) => {
    const map = {};
    shares.forEach((share) => {
      map[share.event_id] = share;
    });
    setBudgetShares(map);
    setAppState((current) => {
      const applied = new Set(current.settings?.appliedShareIds || []);
      const pending = shares.filter((share) => share.status !== "enviado" && share.responded_at && !applied.has(share.id));
      if (!pending.length) return current;
      const byEvent = new Map(pending.map((share) => [String(share.event_id), share]));
      const nowIso = new Date().toISOString();
      const events = (current.events || []).map((item) => {
        const share = byEvent.get(String(item.id));
        if (!share) return item;
        applied.add(share.id);
        const when = new Date(share.responded_at).toLocaleString("pt-BR");
        if (share.status === "aprovado") {
          if (deriveRecordType(item) !== "orcamento") return item;
          const cpf = String(share.approved_cpf || "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
          // Pacote escolhido pelo cliente no link: troca o item do pacote e o valor
          const options = Array.isArray(item.packageOptions) ? item.packageOptions : [];
          const pickedPkg = Number.isInteger(share.chosen_package) ? options[share.chosen_package] : null;
          let pkgPatch = {};
          if (pickedPkg) {
            const items = Array.isArray(item.items) ? item.items : [];
            const at = items.findIndex((row) => row.fromPackage);
            const serviceName = item.eventType || item.packageName || "Serviço";
            const newItem = { id: at >= 0 ? items[at].id : crypto.randomUUID(), type: "Serviço", fromPackage: true, name: `${serviceName} — ${pickedPkg.name}`, description: pickedPkg.items || "", quantity: 1, unitPrice: Number(pickedPkg.price || 0) };
            const nextItems = at >= 0 ? items.map((row, i) => (i === at ? newItem : row)) : [newItem, ...items];
            const delta = Number(pickedPkg.price || 0) - Number(at >= 0 ? items[at].unitPrice || 0 : 0);
            pkgPatch = { chosenPackage: share.chosen_package, items: nextItems, amount: String(Number(item.amount || 0) + delta) };
          }
          // Extras marcados pelo cliente no link (hora extra, álbum...): entram como itens e somam no valor
          const chosenExtras = Array.isArray(share.chosen_extras) ? share.chosen_extras.filter((extra) => extra?.name) : [];
          if (chosenExtras.length) {
            const baseItems = pkgPatch.items || (Array.isArray(item.items) ? item.items : []);
            const baseAmount = Number(pkgPatch.amount ?? item.amount ?? 0);
            const extraItems = chosenExtras.map((extra) => ({ id: crypto.randomUUID(), type: /álbum/i.test(String(extra.name)) ? "Produto" : "Serviço", fromLink: true, name: extra.name, description: "Escolhido pelo cliente no link", quantity: 1, unitPrice: Number(extra.price || 0) }));
            const extraSum = extraItems.reduce((sum, row) => sum + row.unitPrice, 0);
            pkgPatch = { ...pkgPatch, items: [...baseItems, ...extraItems], amount: String(baseAmount + extraSum) };
          }
          return normalizeRecord({
            ...item,
            ...pkgPatch,
            recordType: "evento",
            status: "Confirmado",
            convertedFromBudget: true,
            budgetApprovedAt: share.responded_at,
            approvedOnline: true,
            clientCpf: item.clientCpf || cpf,
            paymentStatus: item.paymentStatus || "Pendente",
            eventDate: item.eventDate || getTodayLocalISO(),
            notes: [item.notes, `Aprovado online por ${share.approved_name || "cliente"} (CPF ${cpf}) em ${when}${pickedPkg ? ` — pacote ${pickedPkg.name}` : ""}${chosenExtras.length ? ` + ${chosenExtras.map((extra) => extra.name).join(", ")}` : ""}.`].filter(Boolean).join("\n"),
            updatedAt: nowIso,
          });
        }
        return normalizeRecord({
          ...item,
          status: "Cancelado",
          lostReason: share.response_note ? `Recusou: ${share.response_note}`.slice(0, 80) : "Recusou pelo link",
          notes: [item.notes, `Recusado pelo link em ${when}${share.response_note ? ` — ${share.response_note}` : ""}.`].filter(Boolean).join("\n"),
          updatedAt: nowIso,
        });
      });
      pending.forEach((share) => applied.add(share.id));
      return {
        ...current,
        events,
        settings: { ...current.settings, appliedShareIds: Array.from(applied).slice(-1000) },
      };
    });
  }, []);

  const loadBudgetShares = useCallback(async () => {
    const { data, error } = await supabase
      .from("budget_shares")
      .select("id, slug, event_id, status, views, last_viewed_at, responded_at, approved_name, approved_cpf, response_note, created_at, expires_at, chosen_package, chosen_extras")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (!error && data) applyBudgetResponses(data);
  }, [applyBudgetResponses]);

  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    const timer = setTimeout(loadBudgetShares, 0);
    return () => clearTimeout(timer);
  }, [hasHydratedRemote, isAuthorized, loadBudgetShares]);

  // Ao abrir o app (depois de carregar os dados do Supabase), cadastra clientes de pedidos novos
  useEffect(() => {
    if (!hasHydratedRemote || !isAuthorized) return undefined;
    let active = true;
    supabase
      .from("budget_requests")
      .select("id, created_at, status, name, whatsapp, email, service, event_date, location, how_found, referred_by, cpf, birth_date, marketing_opt_in")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (active && !error && data) importClientsFromRequests(data);
      });
    return () => {
      active = false;
    };
  }, [hasHydratedRemote, isAuthorized, importClientsFromRequests]);

  const findMatchingClient = useCallback((candidate = {}, ignoreId = "") => {
    const candidateEmail = String(candidate.email || "").trim().toLowerCase();
    const candidatePhone = normalizePhoneDigits(candidate.phone || candidate.whatsapp || "");
    const candidateWhatsapp = normalizePhoneDigits(candidate.whatsapp || candidate.phone || "");
    const candidateName = String(candidate.name || candidate.clientName || "").trim().toLowerCase();

    return clients.find((client) => {
      if (ignoreId && client.id === ignoreId) return false;

      const clientEmail = String(client.email || "").trim().toLowerCase();
      const clientPhone = normalizePhoneDigits(client.phone || "");
      const clientWhatsapp = normalizePhoneDigits(client.whatsapp || "");
      const clientName = String(client.name || "").trim().toLowerCase();

      // Mesmo telefone/e-mail com nome diferente (ex.: o seu próprio número usado em trabalhos de freelancer)
      // não é a mesma pessoa: só junta quando o primeiro nome também bate
      const firstName = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/)[0] || "";
      const namesConflict = Boolean(candidateName && clientName && firstName(candidateName) !== firstName(clientName));
      if (namesConflict) return false;
      if (candidateEmail && clientEmail && candidateEmail === clientEmail) return true;
      if (candidatePhone && (candidatePhone === clientPhone || candidatePhone === clientWhatsapp)) return true;
      if (candidateWhatsapp && (candidateWhatsapp === clientPhone || candidateWhatsapp === clientWhatsapp)) return true;
      if (candidateName && clientName && candidateName === clientName && (candidatePhone || candidateWhatsapp || candidateEmail)) return true;

      return false;
    }) || null;
  }, [clients]);

  const matchedFormClient = (() => {
    if (form.clientId) {
      return clients.find((client) => client.id === form.clientId) || null;
    }

    return findMatchingClient({
      name: form.clientName,
      email: form.email,
      phone: form.phone,
      whatsapp: form.whatsapp,
    });
  })();

  function buildServiceBudgetItem(service) {
    if (!service) return null;

    return {
      id: crypto.randomUUID(),
      serviceId: service.id || "",
      type: "Serviço",
      name: service.name || "",
      description: service.itemDescription || service.workDescription || "",
      itemDescription: service.itemDescription || "",
      workDescription: service.workDescription || "",
      scopeItems: Array.isArray(service.scopeItems) ? service.scopeItems : [],
      quantity: 1,
      unitPrice: Number(service.price || 0),
    };
  }

  function shouldAutofillServiceItem(items = []) {
    if (!Array.isArray(items) || items.length === 0) return true;

    return items.every((item) => {
      const normalized = item && typeof item === "object" ? item : {};
      const quantity = Number(normalized.quantity || 0);
      const unitPrice = Number(normalized.unitPrice || 0);

      return !String(normalized.name || "").trim() &&
        !String(normalized.description || "").trim() &&
        quantity <= 1 &&
        unitPrice === 0;
    });
  }

  function getServiceSuggestedStatus(service, recordType) {
    if (!service) return "";
    return recordType === "orcamento" ? service.defaultBudgetStatus || "Pendente" : service.defaultEventStatus || "Confirmado";
  }

  function getServiceSuggestedNotes(service, recordType) {
    if (!service) return "";
    return recordType === "orcamento"
      ? service.defaultBudgetNotes || service.defaultNotes || ""
      : service.defaultEventNotes || service.defaultNotes || "";
  }

  function shouldApplySuggestedStatus(currentStatus, recordType) {
    const baseline = getDefaultStatus(recordType);
    return !String(currentStatus || "").trim() || currentStatus === baseline;
  }

  function shouldApplySuggestedPaymentStatus(currentPaymentStatus) {
    return !String(currentPaymentStatus || "").trim() || currentPaymentStatus === "Pendente";
  }

  function buildServiceDeliveryTerms(service, currentTerms = "") {
    if (!service) return currentTerms;
    if (String(service.contractDeliveryTerms || "").trim()) return service.contractDeliveryTerms;
    if (Number(service.recommendedDeliveryDays || 0) > 0) {
      return `Entrega em galeria online no prazo de até ${Number(service.recommendedDeliveryDays)} dias.`;
    }
    return currentTerms;
  }

  function resetEventForm() {
    setForm(defaultForm);
  }

  function resetClientForm() {
    setClientForm(emptyClient);
  }

  function resetServiceForm() {
    setServiceForm(defaultServiceForm);
  }

  function openNewEventModal(prefilledDate = "") {
    setForm({
      ...defaultForm,
      recordType: "evento",
      eventDate: prefilledDate || selectedDate || getTodayLocalISO(),
      eventType: "",
      amount: "",
      budgetDescription: "",
      packageName: "",
      serviceDescriptionSnapshot: "",
      serviceItemsSnapshot: "",
      onlinePhotosCount: "",
      editedPhotosCount: "",
      photoSize: "",
      contractPaymentMethod: settings.paymentTerms || "",
      contractDeliveryTerms: "",
      contractNotes: "",
      notes: "",
      budgetValidityDays: "",
      recommendedDeliveryDays: "",
      receiptReference: "",
      receiptMethod: "",
      status: getDefaultStatus("evento"),
      paymentStatus: "Pendente",
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsEventModalOpen(true);
  }

  function openNewBudgetModal(prefill = {}) {
    setForm({
      ...defaultForm,
      recordType: "orcamento",
      eventType: "",
      amount: "",
      budgetDescription: "",
      packageName: "",
      serviceDescriptionSnapshot: "",
      serviceItemsSnapshot: "",
      onlinePhotosCount: "",
      editedPhotosCount: "",
      photoSize: "",
      contractPaymentMethod: settings.paymentTerms || "",
      contractDeliveryTerms: "",
      contractNotes: "",
      notes: "",
      budgetValidityDays: String(settings.budgetValidityDays || 7),
      recommendedDeliveryDays: "",
      receiptReference: "",
      receiptMethod: "",
      status: "Pendente",
      paymentStatus: "Pendente",
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...prefill,
    });
    setIsEventModalOpen(true);
  }

  // Pedido vindo do formulário público -> novo orçamento já preenchido
  function createBudgetFromRequest(request) {
    const requested = String(request.service || "").trim().toLowerCase();
    const matchedService = services.find((service) => String(service.name || "").trim().toLowerCase() === requested)
      || services.find((service) => requested && String(service.name || "").toLowerCase().includes(requested.split(" ")[0]));
    const noteLines = [
      request.details ? `Pedido do cliente: ${request.details}` : "",
      request.event_time ? `Horário desejado: ${normalizeTime(request.event_time) || request.event_time}` : "",
      request.people ? `Pessoas/convidados: ${request.people}` : "",
      request.how_found ? `Conheceu por: ${request.how_found}${request.referred_by ? ` (indicado por ${request.referred_by})` : ""}` : "",
      request.referral_code ? `🎁 Indicação${request.referred_by ? ` de ${request.referred_by}` : ""} (código ${String(request.referral_code).toUpperCase()}): ${REFERRAL_DISCOUNT_PERCENT}% de desconto` : "",
    ].filter(Boolean);

    const linkedClient = findMatchingClient({ name: request.name, email: request.email, whatsapp: request.whatsapp });
    // Texto de venda conforme o que o cliente pediu (ex.: "festa de empresa" -> confraternização)
    const kind = detectEventKind(request.details, request.service);
    const requestTime = normalizeTime(request.event_time);
    openNewBudgetModal({
      ...(kind ? { budgetDescription: kind.about, serviceDescriptionSnapshot: kind.about, serviceItemsSnapshot: kind.included } : {}),
      ...packagePrefill(matchedService),
      clientId: linkedClient?.id || "",
      clientName: linkedClient?.name || request.name || "",
      clientCpf: linkedClient?.cpf || String(request.cpf || "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"),
      whatsapp: request.whatsapp || "",
      phone: request.whatsapp || "",
      email: request.email || "",
      eventType: matchedService?.name || request.service || "",
      packageName: matchedService?.name || request.service || "",
      eventDate: request.event_date || "",
      startTime: requestTime,
      location: request.location || "",
      notes: noteLines.join("\n"),
      budgetRequestId: request.id || "",
      // Indicado por outro cliente: ganha o desconto de indicação (aplicado sozinho ao salvar)
      ...(request.referral_code
        ? { referralCode: String(request.referral_code).toUpperCase(), referredByName: request.referred_by || "", referralDiscountPercent: REFERRAL_DISCOUNT_PERCENT }
        : {}),
    });
  }

  // Agenda o pré-wedding / book de 15 anos / sessão mensal ligado ao contrato
  function openSessionModal(parent, plan) {
    const siblings = appState.events.filter((item) => item.parentEventId === parent.id && item.status !== "Cancelado");
    const number = siblings.length + 1;
    setForm({
      ...defaultForm,
      recordType: "evento",
      clientId: parent.clientId || "",
      clientName: parent.clientName || "",
      clientCpf: parent.clientCpf || "",
      clientAddress: parent.clientAddress || "",
      email: parent.email || "",
      phone: parent.phone || "",
      whatsapp: parent.whatsapp || "",
      eventType: plan.multiple ? `${plan.label} ${number}` : plan.label,
      eventDate: "",
      startTime: "",
      endTime: "",
      location: "",
      amount: "",
      amountPaid: "",
      items: [],
      status: "Confirmado",
      paymentStatus: "Pago",
      parentEventId: parent.id,
      sessionKind: plan.kind,
      sessionNumber: number,
      sessionTheme: "",
      notes: `Incluído no contrato: ${parent.eventType || "trabalho"}${parent.eventDate ? ` (${formatDateBR(parent.eventDate)})` : ""}.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsEventModalOpen(true);
  }

  function editEvent(record) {
    setForm({
      ...defaultForm,
      ...record,
      amount: String(record.computedAmount || record.amount || ""),
      amountPaid: String(record.amountPaid || ""),
      onlinePhotosCount: String(record.onlinePhotosCount || ""),
      editedPhotosCount: String(record.editedPhotosCount || ""),
      photoSize: record.photoSize || "",
      contractNotes: record.contractNotes || "",
      digitalPhotosCount: String(record.digitalPhotosCount || ""),
      printedPhotosCount: String(record.printedPhotosCount || ""),
      items: normalizeItems(record.items || []),
    });
    setIsEventModalOpen(true);
  }

  function saveEvent() {
    if (!form.clientName || !form.eventType) {
      alert("Preencha pelo menos cliente e tipo de trabalho.");
      return;
    }

    if (form.recordType === "evento" && !form.eventDate) {
      alert("Informe a data do agendamento.");
      return;
    }

    const items = applySpecialDiscount(applyReferralDiscount(normalizeItems(form.items || []).filter((item) => !isSpecialDiscountItem(item)), form), form);
    const totalFromItems = getItemsTotal(items);
    const recordType = deriveRecordType(form);
    const statusOptions = getStatusOptions(recordType);
    const matchedClient = findMatchingClient({
      name: form.clientName,
      email: form.email,
      phone: form.phone,
      whatsapp: form.whatsapp,
    });

    // o que foi digitado no formulário vale; o cadastro do cliente só completa o que ficou em branco
    const previous = form.id ? appState.events.find((item) => item.id === form.id) : null;
    const typed = (value) => String(value || "").trim();
    const payload = normalizeRecord({
      ...form,
      id: form.id || crypto.randomUUID(),
      clientId: matchedClient?.id || form.clientId || "",
      clientName: matchedClient?.name || form.clientName,
      clientCpf: typed(form.clientCpf) || matchedClient?.cpf || "",
      clientAddress: typed(form.clientAddress) || matchedClient?.address || "",
      email: typed(form.email) || matchedClient?.email || "",
      phone: typed(form.phone) || matchedClient?.phone || "",
      whatsapp: typed(form.whatsapp) || matchedClient?.whatsapp || "",
      recordType,
      amount: Number(totalFromItems > 0 ? totalFromItems : form.amount || 0),
      amountPaid: Number(form.amountPaid || 0),
      serviceDescriptionSnapshot: form.serviceDescriptionSnapshot || form.budgetDescription || "",
      serviceItemsSnapshot: form.serviceItemsSnapshot || "",
      onlinePhotosCount: Number(form.onlinePhotosCount || 0),
      editedPhotosCount: Number(form.editedPhotosCount || 0),
      photoSize: form.photoSize || "",
      budgetValidityDays: Number(form.budgetValidityDays || 0),
      recommendedDeliveryDays: Number(form.recommendedDeliveryDays || 0),
      digitalPhotosCount: Number(form.digitalPhotosCount || 0),
      printedPhotosCount: Number(form.printedPhotosCount || 0),
      items,
      status: statusOptions.includes(form.status) ? form.status : getDefaultStatus(recordType),
      eventDate: recordType === "orcamento" ? form.eventDate || "" : form.eventDate,
      createdAt: form.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // telefone/e-mail corrigido no trabalho: corrige também o cadastro do cliente que tinha o dado antigo
    let nextClients = null;
    if (matchedClient && previous) {
      const changed = {};
      const sameDigits = (a, b) => normalizePhoneDigits(a) && normalizePhoneDigits(a) === normalizePhoneDigits(b);
      if (typed(form.whatsapp) && !sameDigits(form.whatsapp, previous.whatsapp) && (!matchedClient.whatsapp || sameDigits(matchedClient.whatsapp, previous.whatsapp))) changed.whatsapp = typed(form.whatsapp);
      if (typed(form.phone) && !sameDigits(form.phone, previous.phone) && (!matchedClient.phone || sameDigits(matchedClient.phone, previous.phone))) changed.phone = typed(form.phone);
      if (typed(form.email) && typed(form.email).toLowerCase() !== typed(previous.email).toLowerCase() && (!matchedClient.email || typed(matchedClient.email).toLowerCase() === typed(previous.email).toLowerCase())) changed.email = typed(form.email);
      if (Object.keys(changed).length) nextClients = clients.map((client) => (client.id === matchedClient.id ? { ...client, ...changed } : client));
    }

    updateAppState({
      events: appState.events.some((item) => item.id === payload.id)
        ? appState.events.map((item) => (item.id === payload.id ? payload : item))
        : [...appState.events, payload],
      ...(nextClients ? { clients: nextClients } : {}),
    });

    // Orçamento criado a partir de um pedido: só agora o pedido sai da lista (como "convertido")
    if (!previous && form.budgetRequestId) {
      supabase
        .from("budget_requests")
        .update({ status: "convertido" })
        .eq("id", form.budgetRequestId)
        .then(() => setBudgetRequestsVersion((value) => value + 1));
    }

    setIsEventModalOpen(false);
    resetEventForm();
  }

  // E-mail/CPF completados na tela de link de pagamento: grava no trabalho e no cadastro do cliente (se estiver vazio lá)
  function saveContactFromPaymentLink(record, changes) {
    const event = appState.events.find((item) => item.id === record.id);
    if (!event) return;
    const client = event.clientId ? clients.find((item) => item.id === event.clientId) : null;
    const clientChanges = {};
    if (client && changes.email && !String(client.email || "").trim()) clientChanges.email = changes.email;
    if (client && changes.clientCpf && !String(client.cpf || "").trim()) clientChanges.cpf = changes.clientCpf;
    updateAppState({
      events: appState.events.map((item) => (item.id === record.id ? { ...item, ...changes, updatedAt: new Date().toISOString() } : item)),
      ...(Object.keys(clientChanges).length ? { clients: clients.map((item) => (item.id === client.id ? { ...item, ...clientChanges } : item)) } : {}),
    });
  }

  function getRecordForBudgetPDF(record) {
    const service = services.find((item) => item.name === record.eventType || item.name === record.packageName);
    const enrichedItems = Array.isArray(record.items)
      ? record.items.map((budgetItem) => {
          const matchedService = services.find((item) =>
            (budgetItem.serviceId && item.id === budgetItem.serviceId) ||
            item.name === budgetItem.name ||
            item.name === budgetItem.serviceName ||
            item.name === budgetItem.eventType ||
            item.name === budgetItem.packageName,
          );

          return {
            ...budgetItem,
            serviceId: budgetItem.serviceId || matchedService?.id || "",
            description: budgetItem.description || matchedService?.itemDescription || matchedService?.workDescription || "",
            itemDescription: budgetItem.itemDescription || matchedService?.itemDescription || "",
            workDescription: budgetItem.workDescription || matchedService?.workDescription || "",
            scopeItems: Array.isArray(budgetItem.scopeItems) && budgetItem.scopeItems.length
              ? budgetItem.scopeItems
              : Array.isArray(matchedService?.scopeItems)
                ? matchedService.scopeItems
                : [],
          };
        })
      : record.items;

    return {
      ...record,
      items: enrichedItems,
      serviceCatalog: services,
      onlinePhotosCount: record.onlinePhotosCount || service?.onlinePhotosCount || 0,
      editedPhotosCount: record.editedPhotosCount || service?.editedPhotosCount || 0,
      photoSize: record.photoSize || service?.photoSize || "",
      budgetValidityDays: record.budgetValidityDays || service?.defaultBudgetValidityDays || settings.budgetValidityDays || 7,
      budgetDescription: record.budgetDescription || service?.workDescription || "",
      serviceItemsSnapshot: record.serviceItemsSnapshot || service?.itemDescription || "",
      contractPaymentMethod: record.contractPaymentMethod || service?.contractPaymentMethod || settings.paymentTerms || "",
      contractDeliveryTerms: record.contractDeliveryTerms || service?.contractDeliveryTerms || "",
      receiptMethod: record.receiptMethod || service?.defaultReceiptMethod || "",
      recommendedDeliveryDays: record.recommendedDeliveryDays || service?.recommendedDeliveryDays || 0,
      previewPhotosCount: record.previewPhotosCount || service?.previewPhotosCount || 0,
      previewHours: record.previewHours || service?.previewHours || 0,
      serviceBudgetNotes: service?.defaultBudgetNotes || "",
      serviceCommercialNotes: service?.defaultNotes || "",
      // botão "Quero este pacote" do PDF de casamento abre o link de aprovação, se já existir
      approvalLink: budgetShares[record.id]?.slug && budgetShares[record.id]?.status === "enviado" ? `${BUDGET_PUBLIC_BASE}${budgetShares[record.id].slug}` : "",
    };
  }

  function getRecordForEventPDF(record) {
    const service = services.find((item) => item.name === record.eventType || item.name === record.packageName);

    return {
      ...record,
      contractPaymentMethod: record.contractPaymentMethod || service?.contractPaymentMethod || settings.paymentTerms || "",
      contractDeliveryTerms: record.contractDeliveryTerms || service?.contractDeliveryTerms || "",
      onlinePhotosCount: record.onlinePhotosCount || service?.onlinePhotosCount || 0,
      editedPhotosCount: record.editedPhotosCount || service?.editedPhotosCount || 0,
      photoSize: record.photoSize || service?.photoSize || "",
      recommendedDeliveryDays: record.recommendedDeliveryDays || service?.recommendedDeliveryDays || 0,
      previewPhotosCount: record.previewPhotosCount || service?.previewPhotosCount || 0,
      previewHours: record.previewHours || service?.previewHours || 0,
      receiptMethod: record.receiptMethod || service?.defaultReceiptMethod || "",
      serviceDescriptionSnapshot: record.serviceDescriptionSnapshot || service?.workDescription || record.budgetDescription || "",
    };
  }

  function removeEvent(id) {
    updateAppState({
      events: appState.events.filter((item) => item.id !== id),
    });
  }

  function markCommunicationSent(record, kind) {
    if (!record?.id) return;
    if (kind === "proposta") {
      if (!record.budgetSentAt) {
        updateRecordFields(record.id, { budgetSentAt: new Date().toISOString() });
      }
      return;
    }
    if (kind !== "lembrete" && kind !== "lembrete_hoje") return;

    updateRecordFields(record.id, kind === "lembrete_hoje" ? { sameDayReminderSent: true } : { reminderSent: true });
  }

  function approveBudget(record) {
    updateAppState({
      events: appState.events.map((item) => {
        if (item.id !== record.id) return item;

        return normalizeRecord({
          ...item,
          recordType: "evento",
          status: "Confirmado",
          convertedFromBudget: true,
          budgetApprovedAt: new Date().toISOString(),
          paymentStatus: item.paymentStatus || "Pendente",
          eventDate: item.eventDate || getTodayLocalISO(),
          updatedAt: new Date().toISOString(),
        });
      }),
    });

    setActiveTab("agenda");
  }

  function cancelBudget(record) {
    if (!window.confirm("Tem certeza que quer cancelar este orçamento? Ele continuará no sistema na aba Cancelados.")) {
      return;
    }

    const reason = window.prompt(
      "Por que esse orçamento não fechou? (opcional — ajuda no relatório)\nEx.: preço, data indisponível, fechou com outro, desistiu, sem resposta",
      record.lostReason || "",
    );
    updateRecordFields(record.id, { status: "Cancelado", lostReason: reason ? reason.trim().slice(0, 80) : record.lostReason || "" });
    setActiveTab("cancelados");
  }

  function reactivateBudget(record) {
    if (!window.confirm(`Reativar o orçamento de ${record.clientName || "cliente sem nome"}? Ele voltará para a aba Orçamentos.`)) {
      return;
    }

    updateRecordFields(record.id, { status: "Pendente" });
    setActiveTab("orcamentos");
  }

  function deleteBudgetPermanently(record) {
    const clientName = record.clientName || "cliente sem nome";
    if (!window.confirm(`Tem certeza que deseja excluir definitivamente o orçamento de ${clientName}?`)) {
      return;
    }

    if (!window.confirm("Confirme novamente: esta ação é permanente e não pode ser desfeita.")) {
      return;
    }

    removeEvent(record.id);
  }

  function markAsPaid(record) {
    updateAppState({
      events: appState.events.map((item) =>
        item.id === record.id
          ? {
              ...item,
              amountPaid: Number(record.computedAmount || record.amount || 0),
              paymentStatus: "Pago",
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    });
  }

  function updateRecordFields(recordId, fields) {
    updateAppState({
      events: appState.events.map((item) =>
        item.id === recordId
          ? normalizeRecord({
              ...item,
              ...fields,
              updatedAt: new Date().toISOString(),
            })
          : item,
      ),
    });
  }

  function openNewClientModal() {
    setClientForm(emptyClient);
    setIsClientModalOpen(true);
  }

  function editClient(client) {
    setClientForm(normalizeClient(client));
    setIsClientModalOpen(true);
  }

  function saveClient() {
    if (!clientForm.name) {
      alert("Informe pelo menos o nome do cliente.");
      return;
    }

    const matchedClient = findMatchingClient(clientForm, clientForm.id || "");
    const payload = normalizeClient({
      ...matchedClient,
      ...clientForm,
      id: clientForm.id || matchedClient?.id || crypto.randomUUID(),
    });

    updateAppState({
      clients: appState.clients.some((item) => item.id === payload.id)
        ? appState.clients.map((item) => (item.id === payload.id ? payload : item))
        : [...appState.clients, payload],
    });

    setIsClientModalOpen(false);
    resetClientForm();
  }

  function removeClient(id) {
    updateAppState({
      clients: appState.clients.filter((item) => item.id !== id),
    });
  }

  function openNewServiceModal() {
    setServiceForm(defaultServiceForm);
    setIsServiceModalOpen(true);
  }

  function editService(service) {
    setServiceForm({ ...normalizeService(service), price: String(service.price || "") });
    setIsServiceModalOpen(true);
  }

  // Variação: copia tudo do serviço (textos, prazos, pagamento) para criar outra versão, ex.: "Estúdio" e "Externo"
  function duplicateService(service) {
    setServiceForm({ ...normalizeService(service), id: "", name: `${service.name} (variação)`, price: String(service.price || "") });
    setIsServiceModalOpen(true);
  }

  function saveService() {
    if (!serviceForm.name) {
      alert("Informe o nome do trabalho.");
      return;
    }

    const payload = normalizeService({
      ...serviceForm,
      id: serviceForm.id || crypto.randomUUID(),
      price: Number(serviceForm.price || 0),
      onlinePhotosCount: Number(serviceForm.onlinePhotosCount || 0),
      editedPhotosCount: Number(serviceForm.editedPhotosCount || 0),
      photoSize: serviceForm.photoSize || "",
      contractPaymentMethod: serviceForm.contractPaymentMethod || "",
      contractDeliveryTerms: serviceForm.contractDeliveryTerms || "",
      defaultNotes: serviceForm.defaultNotes || "",
      defaultReceiptReference: serviceForm.defaultReceiptReference || "",
      defaultEventStatus: serviceForm.defaultEventStatus || "Confirmado",
      defaultBudgetStatus: serviceForm.defaultBudgetStatus || "Pendente",
      defaultPaymentStatus: serviceForm.defaultPaymentStatus || "Pendente",
      defaultEventNotes: serviceForm.defaultEventNotes || "",
      defaultBudgetNotes: serviceForm.defaultBudgetNotes || "",
      defaultContractNotes: serviceForm.defaultContractNotes || "",
      defaultBudgetValidityDays: Number(serviceForm.defaultBudgetValidityDays || 0),
      defaultReceiptMethod: serviceForm.defaultReceiptMethod || "",
      recommendedDeliveryDays: Number(serviceForm.recommendedDeliveryDays || 0),
      previewPhotosCount: Number(serviceForm.previewPhotosCount || 0),
      previewHours: Number(serviceForm.previewHours || 0),
      packages: normalizePackages(serviceForm.packages),
    });

    updateAppState({
      services: appState.services.some((item) => item.id === payload.id)
        ? appState.services.map((item) => (item.id === payload.id ? payload : item))
        : [...appState.services, payload],
    });

    setIsServiceModalOpen(false);
    resetServiceForm();
  }

  function removeService(id) {
    updateAppState({
      services: appState.services.filter((item) => item.id !== id),
    });
  }

  function applyClientToEvent(clientId) {
    const client = clients.find((item) => item.id === clientId);

    setForm((current) => ({
      ...current,
      clientId,
      clientName: client?.name || current.clientName,
      clientCpf: client?.cpf || current.clientCpf,
      clientAddress: client?.address || current.clientAddress,
      email: client?.email || current.email,
      phone: client?.phone || current.phone,
      whatsapp: client?.whatsapp || current.whatsapp,
      notes: current.notes || client?.notes || "",
    }));
  }

  // Item do orçamento para o pacote escolhido (Essencial / Completo / Premium)
  function buildPackageItem(serviceName, pkg) {
    return {
      id: crypto.randomUUID(),
      type: "Serviço",
      fromPackage: true,
      name: `${serviceName || "Serviço"} — ${pkg.name}`,
      description: pkg.items || "",
      quantity: 1,
      unitPrice: Number(pkg.price || 0),
    };
  }

  function packagePrefill(service) {
    if (!service || !hasPackages(service.packages)) return {};
    const options = normalizePackages(service.packages);
    const chosen = Math.max(0, options.findIndex((item) => item.highlight));
    return {
      packageOptions: options,
      chosenPackage: chosen,
      items: [buildPackageItem(service.name, options[chosen])],
      amount: String(options[chosen].price),
    };
  }

  // Troca o pacote escolhido no orçamento: atualiza o item e o valor
  function choosePackage(index) {
    setForm((current) => {
      const pkg = (current.packageOptions || [])[index];
      if (!pkg) return current;
      const serviceName = current.eventType || current.packageName;
      const items = Array.isArray(current.items) ? current.items : [];
      const at = items.findIndex((item) => item.fromPackage);
      const nextItems = at >= 0
        ? items.map((item, i) => (i === at ? { ...buildPackageItem(serviceName, pkg), id: item.id } : item))
        : [buildPackageItem(serviceName, pkg), ...items.filter((item) => item.type !== "Serviço")];
      return { ...current, chosenPackage: index, items: nextItems, amount: String(pkg.price) };
    });
  }

  function updatePackageOption(index, patch) {
    setForm((current) => {
      const options = (current.packageOptions || []).map((item, i) => (i === index ? { ...item, ...patch } : item));
      return { ...current, packageOptions: options };
    });
    if (form.chosenPackage === index) setTimeout(() => choosePackage(index), 0);
  }

  function applyServiceToEvent(serviceName) {
    const service = services.find((item) => item.name === serviceName);
    const nextItem = buildServiceBudgetItem(service);
    const pack = packagePrefill(service);

    setForm((current) => ({
      ...current,
      eventType: serviceName,
      packageName: service?.name || current.packageName,
      amount: service ? String(service.price) : current.amount,
      budgetDescription: service?.workDescription || current.budgetDescription,
      serviceDescriptionSnapshot: service?.workDescription || current.serviceDescriptionSnapshot,
      serviceItemsSnapshot: service?.itemDescription || current.serviceItemsSnapshot,
      onlinePhotosCount: service ? String(service.onlinePhotosCount || "") : current.onlinePhotosCount,
      editedPhotosCount: service ? String(service.editedPhotosCount || "") : current.editedPhotosCount,
      photoSize: service?.photoSize || current.photoSize,
      contractPaymentMethod: service?.contractPaymentMethod || current.contractPaymentMethod,
      contractDeliveryTerms: buildServiceDeliveryTerms(service, current.contractDeliveryTerms),
      contractNotes: current.contractNotes || service?.defaultContractNotes || "",
      notes: current.notes || getServiceSuggestedNotes(service, current.recordType) || "",
      budgetValidityDays: current.budgetValidityDays || (current.recordType === "orcamento" && service?.defaultBudgetValidityDays ? String(service.defaultBudgetValidityDays) : current.budgetValidityDays),
      recommendedDeliveryDays: current.recommendedDeliveryDays || (service?.recommendedDeliveryDays ? String(service.recommendedDeliveryDays) : ""),
      previewPhotosCount: service?.previewPhotosCount ? String(service.previewPhotosCount) : current.previewPhotosCount || "",
      previewHours: service?.previewHours ? String(service.previewHours) : current.previewHours || "",
      receiptReference: current.receiptReference || service?.defaultReceiptReference || "",
      receiptMethod: current.receiptMethod || service?.defaultReceiptMethod || "",
      status: shouldApplySuggestedStatus(current.status, current.recordType)
        ? getServiceSuggestedStatus(service, current.recordType)
        : current.status,
      paymentStatus: shouldApplySuggestedPaymentStatus(current.paymentStatus)
        ? service?.defaultPaymentStatus || current.paymentStatus
        : current.paymentStatus,
      items: nextItem && shouldAutofillServiceItem(current.items) ? [nextItem] : current.items,
      packageOptions: [],
      chosenPackage: "",
      ...(pack.packageOptions && (shouldAutofillServiceItem(current.items) || (current.items || []).every((item) => item.fromPackage)) ? pack : pack.packageOptions ? { packageOptions: pack.packageOptions } : {}),
    }));
  }

  function addEmptyItem(type = "Serviço") {
    setForm((current) => ({
      ...current,
      items: [
        ...(current.items || []),
        {
          id: crypto.randomUUID(),
          type,
          name: "",
          description: "",
          quantity: 1,
          unitPrice: 0,
        },
      ],
    }));
  }

  function addServiceItem(serviceId) {
    const service = services.find((item) => item.id === serviceId);
    if (!service) return;

    setForm((current) => ({
      ...current,
      items: [
        ...(current.items || []),
        {
          id: crypto.randomUUID(),
          serviceId: service.id || "",
          type: "Serviço",
          name: service.name,
          description: service.itemDescription || "",
          itemDescription: service.itemDescription || "",
          workDescription: service.workDescription || "",
          scopeItems: Array.isArray(service.scopeItems) ? service.scopeItems : [],
          quantity: 1,
          unitPrice: Number(service.price || 0),
        },
      ],
    }));
  }

  function updateItem(itemId, field, value) {
    setForm((current) => ({
      ...current,
      items: (current.items || []).map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: field === "quantity" || field === "unitPrice" ? Number(value || 0) : value,
            }
          : item,
      ),
    }));
  }

  function removeItem(itemId) {
    setForm((current) => ({
      ...current,
      items: (current.items || []).filter((item) => item.id !== itemId),
    }));
  }

  function duplicateItem(itemId) {
    const original = (form.items || []).find((item) => item.id === itemId);
    if (!original) return;

    setForm((current) => ({
      ...current,
      items: [
        ...(current.items || []),
        {
          ...original,
          id: crypto.randomUUID(),
          name: original.name ? `${original.name} (cópia)` : "",
        },
      ],
    }));
  }

  function sendWhatsApp(record, kind = "confirmacao") {
    const phone = (record.whatsapp || record.phone || "").replace(/\D/g, "");
    if (!phone) {
      alert("Este cliente não possui telefone ou WhatsApp cadastrado.");
      return;
    }

    openExternal(buildWhatsAppLink(phone, buildCommunicationMessage(record, settings, kind)));
    markCommunicationSent(record, kind);
  }

  // ---------- Aprovação de orçamento pelo link ----------
  // O link é criado no servidor e depois abre um painel com o botão do WhatsApp:
  // no celular o WhatsApp só abre com um toque direto (abrir sozinho depois de esperar o servidor é bloqueado).
  async function sendApprovalLink(record) {
    const phone = record.whatsapp || record.phone || "";
    const validityDays = Number(record.budgetValidityDays || settings.budgetValidityDays || 7);
    const expires = new Date();
    expires.setDate(expires.getDate() + validityDays);
    const expiresISO = expires.toISOString().slice(0, 10);
    const snapshot = buildBudgetSnapshot(record, settings, buildContractText(record, settings, services), expiresISO);
    const existing = budgetShares[record.id];
    if (existing && existing.status !== "enviado") {
      alert(existing.status === "aprovado" ? "Este orçamento já foi aprovado pelo link." : "O cliente recusou este orçamento pelo link. Para reenviar, reative e duplique o orçamento.");
      return;
    }
    const slug = existing?.slug || makeDeliverySlug(record.clientName || "orcamento");
    setApprovalLinkPanel({ loading: true, name: record.clientName || "" });
    const { error } = await Promise.race([
      supabase
        .from("budget_shares")
        .upsert({ event_id: String(record.id), slug, snapshot, expires_at: expiresISO, updated_at: new Date().toISOString() }, { onConflict: "event_id" }),
      new Promise((resolve) => setTimeout(() => resolve({ error: { message: "o servidor demorou para responder. Feche e abra o app e tente de novo." } }), 20000)),
    ]);
    if (error) {
      setApprovalLinkPanel(null);
      alert(`Não foi possível criar o link: ${error.message}`);
      return;
    }
    const link = `${BUDGET_PUBLIC_BASE}${slug}`;
    const first = String(record.clientName || "").trim().split(/\s+/)[0] || "";
    const text = [
      `Olá${first ? `, ${first}` : ""}! 📸`,
      "",
      `Preparei sua proposta de *${record.eventType || "ensaio"}*${record.eventDate ? ` para ${formatDateBR(record.eventDate)}` : ""}.`,
      "",
      "Você pode ver todos os detalhes, ler o contrato e aprovar por aqui:",
      link,
      "",
      `A proposta vale até ${formatDateBR(expiresISO)}. Qualquer dúvida, é só me chamar! 💛`,
      settings.studioName || "Emerson Honorato Retratos",
    ].join("\n");
    setApprovalLinkPanel({ name: record.clientName || "", link, text, url: phone ? buildWhatsAppLink(phone, text) : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}` });
    if (!record.budgetSentAt) updateRecordFields(record.id, { budgetSentAt: new Date().toISOString() });
    loadBudgetShares();
  }

  function sendEmail(record, kind = "confirmacao") {
    if (!record.email) {
      alert("Este cliente não possui e-mail cadastrado.");
      return;
    }

    const subject = encodeURIComponent(buildCommunicationSubject(record, settings, kind));
    const body = encodeURIComponent(buildCommunicationMessage(record, settings, kind));
    openExternal(`mailto:${record.email}?subject=${subject}&body=${body}`);
    markCommunicationSent(record, kind);
  }

  function handleLogoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      updateAppState({
        settings: { ...settings, logoDataUrl: String(reader.result || "") },
      });
    };
    reader.readAsDataURL(file);
  }

  function handleSignatureUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      updateAppState({
        settings: { ...settings, signatureDataUrl: String(reader.result || "") },
      });
    };
    reader.readAsDataURL(file);
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `backup-agenda-master-${getTodayLocalISO()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const parsed = JSON.parse(String(loadEvent.target?.result || "{}"));
        setAppState(normalizeAppState(parsed));
        alert("Backup importado com sucesso.");
      } catch {
        alert("Arquivo inválido.");
      }
    };
    reader.readAsText(file);
  }

  async function handleManualSync() {
    setSyncStatus("Sincronizando...");
    setSyncMessage("Enviando dados atuais para o Supabase.");
    const result = await saveAppState(appState, remoteVersionRef.current);
    if (result.conflict) {
      setSyncConflict(true);
      setSyncStatus("Atenção: conflito");
      setSyncMessage(result.message);
      return;
    }
    if (result.version) {
      remoteVersionRef.current = result.version;
      dirtyRef.current = false;
    }
    setSyncStatus(result.source === "supabase" ? "Sincronizado com Supabase" : "Usando armazenamento local");
    setSyncMessage(result.message);
  }

  const currentStatusOptions = getStatusOptions(form.recordType);
  const formItemsTotal = getItemsTotal(form.items || []);
  const displayFormTotal = formItemsTotal > 0 ? formItemsTotal : Number(form.amount || 0);

  function getAgendaMessageType(record) {
    if (record.daysLeft === 0) return "lembrete_hoje";
    if (Number(settings.reminderDaysBefore || 0) > 0 && record.daysLeft === Number(settings.reminderDaysBefore || 0)) return "lembrete";
    if (Number(record.balance || 0) > 0) return "cobranca";
    return "confirmacao";
  }

  function getAgendaMessageLabel(record) {
    const type = getAgendaMessageType(record);
    if (type === "lembrete_hoje") return "Lembrete hoje";
    if (type === "lembrete") return "Lembrete";
    if (type === "cobranca") return "Cobrar saldo";
    return "WhatsApp";
  }

  async function handleLogin(event) {
    event.preventDefault();
    setAuthError("");
    setIsSubmittingLogin(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginForm.email.trim(),
      password: loginForm.password,
    });

    if (error) {
      setAuthError(/invalid login credentials/i.test(error.message || "") ? "E-mail ou senha incorretos." : /email not confirmed/i.test(error.message || "") ? "Confirme seu e-mail pelo link que chegou na sua caixa de entrada." : error.message || "Não foi possível entrar.");
      setIsSubmittingLogin(false);
      return;
    }

    const nextEmail = data.user?.email?.toLowerCase() || "";
    if (!isTeamEmail(nextEmail)) {
      await supabase.auth.signOut();
      setAuthError("Este e-mail não faz parte da equipe do estúdio.");
      setIsSubmittingLogin(false);
      return;
    }

    setIsSubmittingLogin(false);
  }

  async function handleForgotPassword() {
    const email = loginForm.email.trim().toLowerCase();
    setAuthError("");
    setResetMessage("");
    if (!email) {
      setAuthError("Digite seu e-mail acima e clique de novo em “Esqueci minha senha”.");
      return;
    }
    if (!isTeamEmail(email)) {
      setAuthError("Este e-mail não faz parte da equipe do estúdio.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) {
      setAuthError(error.message || "Não consegui enviar o e-mail agora. Tente de novo em instantes.");
      return;
    }
    setResetMessage("Enviei um link para o seu e-mail. Abra o e-mail e clique no link para criar uma senha nova.");
  }

  async function handleSetPassword(event) {
    event.preventDefault();
    setPasswordMessage("");
    if (passwordForm.password.length < 8) return setPasswordMessage("A senha precisa ter pelo menos 8 caracteres.");
    if (passwordForm.password !== passwordForm.confirm) return setPasswordMessage("As duas senhas não são iguais.");
    setIsSubmittingLogin(true);
    const { error } = await supabase.auth.updateUser({ password: passwordForm.password });
    setIsSubmittingLogin(false);
    if (error) return setPasswordMessage(error.message || "Não consegui salvar a senha. Tente de novo.");
    setPasswordForm({ password: "", confirm: "" });
    setNeedsPassword(false);
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      /* ignora */
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setHasHydratedRemote(false);
    setSyncStatus("Sessão encerrada");
    setSyncMessage("Faça login novamente para acessar o sistema.");
  }

  function renderSessionsBlock(record) {
    const plan = getSessionPlan(record);
    if (!plan) return null;
    const sessions = appState.events
      .filter((item) => item.parentEventId === record.id && item.status !== "Cancelado")
      .sort((a, b) => String(a.eventDate || "9999").localeCompare(String(b.eventDate || "9999")));
    const canAdd = plan.multiple || sessions.length === 0;
    return (
      <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Camera className="h-4 w-4 text-stone-500" />
          <p className="text-sm font-semibold text-stone-900">
            {plan.kind === "mensal" ? `Sessões mensais${sessions.length ? ` (${sessions.length})` : ""}` : plan.label}
          </p>
          <div className="flex-1" />
          {plan.kind === "mensal" ? (
            <button type="button" onClick={() => openMonthlyLink(record)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 hover:bg-stone-50">
              <CalendarClock className="h-4 w-4" />
              Link para o cliente agendar
            </button>
          ) : null}
          {canAdd ? (
            <button type="button" onClick={() => openSessionModal(record, plan)} className="studio-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-white">
              <Plus className="h-4 w-4" />
              {plan.action}
            </button>
          ) : null}
        </div>
        {sessions.length ? (
          <ul className="mt-3 divide-y divide-stone-100">
            {sessions.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="w-24 shrink-0 tabular-nums text-stone-900">{item.eventDate ? formatDateBR(item.eventDate) : "Sem data"}</span>
                <span className="text-stone-500">{item.startTime || ""}</span>
                <span className="min-w-0 flex-1 truncate text-stone-700">
                  {item.eventType}
                  {item.sessionTheme ? <span className="text-stone-500"> — {item.sessionTheme}</span> : null}
                </span>
                <button type="button" onClick={() => editEvent(item)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100">
                  <Pencil className="h-3.5 w-3.5" />Editar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-stone-500">
            {plan.kind === "mensal" ? "Nenhuma sessão agendada ainda. Agende a do mês e escolha o tema." : `Ainda sem data. Agende o ${plan.label.toLowerCase()} incluído no contrato.`}
          </p>
        )}
      </div>
    );
  }

  function renderEventCard(record) {
    return (
      <div key={record.id} className="overflow-hidden rounded-[30px] border border-rose-100/80 bg-gradient-to-r from-white via-[#fffafb] to-[#fff7f8] p-5 shadow-[0_16px_38px_rgba(99,32,67,0.08)]">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full border border-rose-100 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                {record.eventDate ? formatDateBR(record.eventDate) : "Sem data"}
              </span>
              <StatusBadge value={record.status} />
              <StatusBadge value={record.paymentStatus} />
              {record.photographer ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-1 text-xs font-medium text-white">
                  <Camera className="h-3 w-3" />{photographerLabel(record.photographer)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-stone-300 px-2.5 py-1 text-xs text-stone-500">Fotógrafo a definir</span>
              )}
            </div>
            <h3 className="mt-3 text-xl font-semibold text-slate-900">{record.clientName}</h3>
            <p className="mt-1 text-sm text-slate-500">
              {record.eventType}
              {record.sessionTheme ? <span className="text-stone-700"> — tema: {record.sessionTheme}</span> : null}
            </p>
            {record.parentEventId ? (() => {
              const parent = appState.events.find((item) => item.id === record.parentEventId);
              return (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600">
                  <Camera className="h-3.5 w-3.5" />
                  {SESSION_KIND_LABEL[record.sessionKind] || "Sessão"} do contrato {parent ? `${parent.eventType}${parent.eventDate ? ` • ${formatDateBR(parent.eventDate)}` : ""}` : "(contrato removido)"}
                </p>
              );
            })() : null}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Horário</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{record.startTime || "Sem horário"}</p>
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Local</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{record.location || "Local a combinar"}</p>
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Valor</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{formatCurrency(record.computedAmount)}</p>
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Pago</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{formatCurrency(record.amountPaid || 0)}</p>
              </div>
            </div>
            {renderSessionsBlock(record)}
          </div>

          <div className="flex flex-wrap gap-2 xl:max-w-[280px] xl:justify-end">
            <Button variant="outline" className="rounded-2xl" onClick={() => { setSelectedContractId(record.id); setActiveTab("contratos"); }}><FileText className="mr-2 h-4 w-4" />Contrato</Button>
            {Number(record.amountPaid || 0) > 0 ? (
              <Button variant="outline" className="rounded-2xl" onClick={() => { setSelectedReceiptId(record.id); setActiveTab("recibos"); }}><Wallet className="mr-2 h-4 w-4" />Recibo</Button>
            ) : null}
            <Button variant="outline" className="rounded-2xl" onClick={() => generateBudgetPDF(getRecordForBudgetPDF(record), pdfSettings)}><FileText className="mr-2 h-4 w-4" />PDF orçamento</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => sendEmail(record, getAgendaMessageType(record))}><Mail className="mr-2 h-4 w-4" />E-mail</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => sendWhatsApp(record, getAgendaMessageType(record))}><Bell className="mr-2 h-4 w-4" />{getAgendaMessageLabel(record)}</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => markAsPaid(record)}><Wallet className="mr-2 h-4 w-4" />Quitar</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => editEvent(record)}><Pencil className="mr-2 h-4 w-4" />Editar</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => generateEventPDF(getRecordForEventPDF(record), pdfSettings)}><FileText className="mr-2 h-4 w-4" />PDF agenda</Button>
            <Button
              variant="destructive"
              className="rounded-2xl"
              onClick={() => {
                if (window.confirm(`Excluir o trabalho de ${record.clientName || "cliente sem nome"}?`)) {
                  removeEvent(record.id);
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Excluir
            </Button>
          </div>
        </div>
      </div>
    );
  }

  function renderBudgetCard(record) {
    const isCanceled = record.status === "Cancelado";
    const validity = getBudgetValidityInfo(record, settings.budgetValidityDays);
    let validityBadge = null;
    if (!isCanceled && validity.daysLeft !== null) {
      if (validity.daysLeft < 0) {
        const n = Math.abs(validity.daysLeft);
        validityBadge = { text: `Vencido há ${n} ${n === 1 ? "dia" : "dias"}`, className: "border-red-200 bg-red-50 text-red-700" };
      } else if (validity.daysLeft === 0) {
        validityBadge = { text: "Vence hoje", className: "border-amber-200 bg-amber-50 text-amber-800" };
      } else if (validity.daysLeft <= 2) {
        validityBadge = { text: `Vence em ${validity.daysLeft} ${validity.daysLeft === 1 ? "dia" : "dias"}`, className: "border-amber-200 bg-amber-50 text-amber-800" };
      }
    }

    return (
      <div
        key={record.id}
        className={`overflow-hidden rounded-[30px] border p-5 shadow-[0_16px_38px_rgba(99,32,67,0.08)] ${
          isCanceled
            ? "border-amber-100/80 bg-gradient-to-r from-white via-[#fffaf0] to-[#fff7e6]"
            : "border-rose-100/80 bg-gradient-to-r from-white via-[#fffafb] to-[#fff7f8]"
        }`}
      >
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full border border-rose-100 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                {record.eventDate ? formatDateBR(record.eventDate) : "Sem data prevista"}
              </span>
              <StatusBadge value={record.status} />
              {validityBadge ? (
                <span className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${validityBadge.className}`}>
                  {validityBadge.text}
                </span>
              ) : null}
              {isCanceled && record.updatedAt ? (
                <span className="inline-flex rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">
                  Atualizado em {formatDateBR(String(record.updatedAt).slice(0, 10))}
                </span>
              ) : null}
            </div>
            <h3 className="mt-3 text-xl font-semibold text-slate-900">{record.clientName}</h3>
            <p className="mt-1 text-sm text-slate-500">{record.eventType || "Orçamento"}</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Valor</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{formatCurrency(record.computedAmount)}</p>
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Local</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{record.location || "Local a combinar"}</p>
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Validade</p>
                <p className="mt-2 text-sm font-medium text-slate-800">
                  {validity.expiresISO ? `Até ${formatDateBR(validity.expiresISO)}` : `${validity.days} dias`}
                </p>
                {validity.baseISO ? (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {validity.days} dias · {validity.isSent ? "enviado" : "criado"} em {formatDateBR(validity.baseISO)}
                  </p>
                ) : null}
              </div>
              <div className="rounded-[22px] border border-rose-100/80 bg-white/90 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Pago</p>
                <p className="mt-2 text-sm font-medium text-slate-800">{formatCurrency(record.amountPaid || 0)}</p>
              </div>
            </div>

            {record.budgetDescription ? (
              <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-500">
                {record.budgetDescription}
              </p>
            ) : null}
            {(() => {
              const discountItem = (record.items || []).find((item) => item.id === "desconto-especial");
              if (!discountItem) return null;
              const savings = Math.abs(Number(discountItem.unitPrice || 0) * Number(discountItem.quantity || 1));
              return (
                <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  🏷️ <b>Desconto especial de {formatCurrency(savings)}</b> (de {formatCurrency(Number(record.computedAmount || record.amount || 0) + savings)} por {formatCurrency(record.computedAmount || record.amount || 0)})
                  {record.specialDiscount?.reason ? <> • <span className="italic">motivo: {record.specialDiscount.reason}</span></> : null}
                </p>
              );
            })()}
            {budgetShares[record.id] ? (
              <p className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${budgetShares[record.id].status === "recusado" ? "bg-slate-100 text-slate-600" : budgetShares[record.id].views > 0 ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"}`}>
                {budgetShares[record.id].status === "recusado"
                  ? "Cliente recusou pelo link"
                  : budgetShares[record.id].views > 0
                    ? `Link de aprovação aberto ${budgetShares[record.id].views}x • última vez ${new Date(budgetShares[record.id].last_viewed_at).toLocaleDateString("pt-BR")}`
                    : "Link de aprovação enviado • ainda não abriu"}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 xl:max-w-[300px] xl:justify-end">
            <Button variant="outline" className="rounded-2xl" onClick={() => { setSelectedContractId(record.id); setActiveTab("contratos"); }}><FileText className="mr-2 h-4 w-4" />Contrato</Button>
            {!isCanceled ? (
              <Button className="rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => sendApprovalLink(record)}><Send className="mr-2 h-4 w-4" />Link p/ aprovar</Button>
            ) : null}
            <Button variant="outline" className="rounded-2xl" onClick={() => sendWhatsApp(record, "proposta")}><Bell className="mr-2 h-4 w-4" />Proposta</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => sendEmail(record, "proposta")}><Mail className="mr-2 h-4 w-4" />E-mail</Button>
            {!isCanceled ? (
              <Button className="rounded-2xl" onClick={() => approveBudget(record)}><CheckCircle2 className="mr-2 h-4 w-4" />Aprovar</Button>
            ) : null}
            <Button variant="outline" className="rounded-2xl" onClick={() => { generateBudgetPDF(getRecordForBudgetPDF(record), pdfSettings); markCommunicationSent(record, "proposta"); }}><FileText className="mr-2 h-4 w-4" />PDF</Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => editEvent(record)}><Pencil className="mr-2 h-4 w-4" />Editar</Button>
            {isCanceled ? (
              <Button
                variant="outline"
                className="rounded-2xl border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900"
                onClick={() => reactivateBudget(record)}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Reativar
              </Button>
            ) : (
              <Button
                variant="outline"
                className="rounded-2xl border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900"
                onClick={() => cancelBudget(record)}
              >
                <Ban className="mr-2 h-4 w-4" />
                Cancelar
              </Button>
            )}
            <Button
              variant="destructive"
              className="rounded-2xl"
              onClick={() => {
                if (isCanceled) {
                  deleteBudgetPermanently(record);
                  return;
                }

                if (window.confirm(`Excluir o orçamento de ${record.clientName || "cliente sem nome"}?`)) {
                  removeEvent(record.id);
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Excluir
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (AUTH_ENABLED && authLoading) {
    return (
      <div className="studio-shell min-h-screen text-slate-900" data-theme-color={settings.themeColor || "classico"}>
        <div className="mx-auto flex min-h-screen w-full max-w-[1480px] items-center justify-center p-6">
          <Card className="studio-panel w-full max-w-md rounded-[32px] border-0 shadow-xl">
            <CardContent className="p-8 text-center">
              <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Verificando acesso</p>
              <h1 className="mt-4 text-3xl font-bold text-slate-900">Entrando no sistema</h1>
              <p className="mt-3 text-slate-600">Aguarde enquanto validamos sua sessão.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (AUTH_ENABLED && !session?.user) {
    return (
      <div className="studio-shell min-h-screen text-stone-900" data-theme-color={settings.themeColor || "classico"}>
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-sm">
            <div className="mb-8 text-center">
              <img src="/icons/icon-192.png" alt="" className="mx-auto h-14 w-14 rounded-2xl" />
              <h1 className="mt-4 text-[1.9rem] font-semibold leading-tight" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                Emerson Honorato Retratos
              </h1>
              <p className="mt-1 text-sm text-stone-500">Entre para abrir o estúdio</p>
            </div>
            <form className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6" onSubmit={handleLogin}>
              <div className="space-y-1.5">
                <Label htmlFor="login-email">E-mail</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={loginForm.email}
                  onChange={(event) => setLoginForm((current) => ({ ...current, email: event.target.value }))}
                  className="h-11 rounded-xl"
                  placeholder="seu@email.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password">Senha</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={loginForm.password}
                  onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
                  className="h-11 rounded-xl"
                  placeholder="Sua senha"
                />
              </div>
              {authError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {authError}
                </div>
              ) : null}
              <button type="submit" className="studio-primary h-11 w-full rounded-xl text-sm font-medium text-white disabled:opacity-60" disabled={isSubmittingLogin}>
                {isSubmittingLogin ? "Entrando…" : "Entrar"}
              </button>
              {resetMessage ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{resetMessage}</p> : null}
              <button type="button" onClick={handleForgotPassword} className="block w-full text-center text-sm text-stone-500 hover:text-stone-800 hover:underline">
                Esqueci minha senha
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (AUTH_ENABLED && session?.user && needsPassword) {
    return (
      <div className="studio-shell min-h-screen text-stone-900" data-theme-color={settings.themeColor || "classico"}>
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-sm">
            <div className="mb-8 text-center">
              <img src="/icons/icon-192.png" alt="" className="mx-auto h-14 w-14 rounded-2xl" />
              <h1 className="mt-4 text-[1.7rem] font-semibold leading-tight" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                {userFirstName ? `Olá, ${userFirstName}!` : "Crie sua senha"}
              </h1>
              <p className="mt-1 text-sm text-stone-500">Escolha a senha que você vai usar para entrar no app do estúdio.</p>
            </div>
            <form className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6" onSubmit={handleSetPassword}>
              <p className="text-sm text-stone-600">E-mail: <strong>{session.user.email}</strong></p>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">Nova senha</Label>
                <Input id="new-password" type="password" autoComplete="new-password" className="h-11 rounded-xl" value={passwordForm.password} onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))} placeholder="Pelo menos 8 caracteres" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Repita a senha</Label>
                <Input id="confirm-password" type="password" autoComplete="new-password" className="h-11 rounded-xl" value={passwordForm.confirm} onChange={(event) => setPasswordForm((current) => ({ ...current, confirm: event.target.value }))} />
              </div>
              {passwordMessage ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{passwordMessage}</div> : null}
              <button type="submit" className="studio-primary h-11 w-full rounded-xl text-sm font-medium text-white disabled:opacity-60" disabled={isSubmittingLogin}>
                {isSubmittingLogin ? "Salvando…" : "Salvar senha e entrar"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (AUTH_ENABLED && !isAuthorized) {
    return (
      <div className="studio-shell min-h-screen text-slate-900" data-theme-color={settings.themeColor || "classico"}>
        <div className="mx-auto flex min-h-screen w-full max-w-[1480px] items-center justify-center p-6">
          <Card className="studio-panel w-full max-w-lg rounded-[32px] border-0 shadow-xl">
            <CardContent className="space-y-4 p-8">
              <h1 className="text-3xl font-bold text-slate-900">Acesso negado</h1>
              <p className="text-slate-600">
                Este e-mail ({userEmail}) não faz parte da equipe do estúdio. Entre com o e-mail do Emerson ou da Isabel.
              </p>
              <Button onClick={handleLogout} className="rounded-2xl">Sair</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell min-h-screen text-slate-900 md:flex" data-theme-color={settings.themeColor || "classico"}>
      {approvalLinkPanel ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => !approvalLinkPanel.loading && setApprovalLinkPanel(null)}>
          <div className="w-full max-w-md rounded-3xl bg-white p-5 text-center shadow-xl" onClick={(event) => event.stopPropagation()}>
            {approvalLinkPanel.loading ? (
              <p className="py-6 text-sm text-slate-600">Criando o link de aprovação{approvalLinkPanel.name ? ` de ${approvalLinkPanel.name}` : ""}…</p>
            ) : (
              <>
                <p className="text-lg font-semibold text-slate-900">✅ Link de aprovação pronto</p>
                <p className="mt-1 text-sm text-slate-500">{approvalLinkPanel.name}</p>
                <div className="mt-4 grid gap-2">
                  <Button className="h-12 rounded-2xl bg-emerald-600 text-base text-white hover:bg-emerald-700" onClick={() => { openExternal(approvalLinkPanel.url); setApprovalLinkPanel(null); }}>
                    <Send className="mr-2 h-5 w-5" />Enviar pelo WhatsApp
                  </Button>
                  <Button variant="outline" className="rounded-2xl" onClick={() => navigator.clipboard?.writeText(approvalLinkPanel.text).then(() => alert("Mensagem com o link copiada."))}>
                    <Copy className="mr-2 h-4 w-4" />Copiar mensagem com o link
                  </Button>
                  <button type="button" className="text-sm text-slate-500 underline" onClick={() => setApprovalLinkPanel(null)}>Fechar</button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
      <SideNav
        active={activeTab}
        onChange={(value) => {
          setActiveTab(value);
          window.scrollTo({ top: 0 });
        }}
        badges={navBadges}
        collapsed={navCollapsed}
        onToggleCollapsed={toggleNavCollapsed}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />
      <div className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 p-4 md:p-8 2xl:px-10">
        <div className="-mx-4 -mt-4 mb-4 flex items-center gap-3 bg-[#171b26] px-4 py-3 text-white md:hidden print:hidden">
          <button type="button" onClick={() => setMobileNavOpen(true)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold">{NAV_LABELS[activeTab] || "Estúdio"}</span>
          {Object.keys(navBadges).length ? <span className="ml-auto h-2 w-2 rounded-full bg-[#e2556b]" aria-hidden="true" /> : null}
        </div>
        {syncConflict ? (
          <div className="mb-6 rounded-[28px] border border-red-200 bg-red-50 p-5 shadow-sm">
            <p className="font-semibold text-red-900">⚠️ Os dados foram alterados em outro aparelho</p>
            <p className="mt-1 text-sm text-red-800">
              Para não perder nada, pausei o salvamento automático. Escolha qual versão vale:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button className="rounded-2xl bg-red-700 text-white hover:bg-red-800" onClick={() => applyRemoteState("Carregados os dados mais recentes da nuvem.")}>
                Carregar os dados mais recentes (recomendado)
              </Button>
              <Button variant="outline" className="rounded-2xl border-red-200 bg-white text-red-800 hover:bg-red-100" onClick={() => { if (window.confirm("Isso substitui o que foi salvo no outro aparelho pelos dados desta tela. Continuar?")) keepThisDevice(); }}>
                Manter os dados desta tela
              </Button>
            </div>
          </div>
        ) : null}
        <SafeSection name="Avisos">
        <NewActivityAlert
          enabled={hasHydratedRemote && isAuthorized}
          onOpenRequests={() => setActiveTab("orcamentos")}
          onOpenBookings={() => setActiveTab("natal")}
          onRequestsData={importClientsFromRequests}
          onBookingsData={importBookingsAsEvents}
          onSharesData={applyBudgetResponses}
        />
        </SafeSection>
        <StudioHeader
          syncStatus={syncStatus}
          syncMessage={syncMessage}
          onNewEvent={() => openNewEventModal()}
          onNewBudget={() => openNewBudgetModal()}
          onBackup={exportBackup}
          onSync={handleManualSync}
          onImport={importBackup}
          onLogout={AUTH_ENABLED ? handleLogout : null}
          userName={userFirstName}
        />


        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
          {SEARCH_TABS.includes(activeTab) ? (
          <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex h-11 flex-1 items-center gap-3 rounded-xl border border-stone-200 bg-white px-4">
              <Search className="h-4 w-4 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar cliente, serviço, local ou observações"
                className="border-0 p-0 shadow-none focus-visible:ring-0"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-11 w-[180px] rounded-xl border-stone-200 bg-white">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Todos">Todos os status</SelectItem>
                  {EVENT_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={photographerFilter} onValueChange={setPhotographerFilter}>
                <SelectTrigger className="h-11 w-[170px] rounded-xl border-stone-200 bg-white">
                  <SelectValue placeholder="Fotógrafo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os fotógrafos</SelectItem>
                  {PHOTOGRAPHER_OPTIONS.filter((option) => option.value !== "ambos").map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                  <SelectItem value="sem">A definir</SelectItem>
                </SelectContent>
              </Select>

              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-11 w-[220px] rounded-xl border-stone-200 bg-white">
                  <SelectValue placeholder="Serviço" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Todos">Todos os serviços</SelectItem>
                  {eventTypes.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>

              {activeTab === "agenda" ? (
                <Button
                  type="button"
                  variant={showPastEvents ? "default" : "outline"}
                  onClick={() => setShowPastEvents((current) => !current)}
                  className={`h-11 rounded-xl ${
                    showPastEvents
                      ? "bg-[#7f274f] text-white hover:bg-[#692040]"
                      : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  {showPastEvents ? "Ocultar realizados" : "Mostrar realizados"}
                </Button>
              ) : null}
            </div>
          </div>
          ) : null}

          <TabsContent value="dashboard" className="mt-6">
            <div className="space-y-6">
          <SafeSection name="Início">
            <HomeHeader
              nome={userFirstName}
              ensaiosSemana={homeData.ensaiosSemana}
              onNewBudget={() => openNewBudgetModal()}
              onNewEvent={() => openNewEventModal()}
              onCobrancas={() => setActiveTab("cobrancas")}
            />
          </SafeSection>
          <SafeSection name="Hoje">
            <TodayStrip
              ensaiosHoje={homeData.ensaiosHoje}
              propostas={followUps.budgets.length}
              restante={followUps.events.reduce((sum, record) => sum + Number(record.balance || 0), 0)}
              pedidosNovos={requestStats.novos}
              onAgenda={() => setActiveTab("agenda")}
              onPedidos={() => setActiveTab("orcamentos")}
              onParaFazer={() => document.getElementById("para-fazer")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            />
          </SafeSection>
          <section>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <button type="button" aria-label="Mês anterior" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50" onClick={() => changeSelectedMonth(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[10rem] text-center text-lg font-semibold text-stone-900 first-letter:uppercase">{monthLabel}</h2>
              <button type="button" aria-label="Próximo mês" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50" onClick={() => changeSelectedMonth(1)}>
                <ChevronRight className="h-4 w-4" />
              </button>
              <input
                type="month"
                aria-label="Escolher mês"
                value={selectedMonth}
                onChange={(event) => {
                  setSelectedMonth(event.target.value);
                  setSelectedDate(`${event.target.value}-01`);
                }}
                className="ml-auto hidden h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-600 sm:block"
              />
            </div>
            <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:grid-cols-4 [&>*]:border-stone-100">
              <MetricCard title="Faturamento do mês" value={formatCurrency(metrics.totalRevenue)} subtitle={`${metrics.monthEvents} trabalhos • ${metrics.openBudgets} orçamentos abertos`} icon={Wallet} />
              <MetricCard
                title="Entrou no mês"
                value={formatCurrency(metrics.received)}
                subtitle={metrics.receivedPrev > 0 ? `${metrics.received >= metrics.receivedPrev ? "▲" : "▼"} ${Math.abs(Math.round(((metrics.received - metrics.receivedPrev) / metrics.receivedPrev) * 100))}% vs mês anterior` : "pagamentos recebidos"}
                icon={CheckCircle2}
              />
              <MetricCard title="Lucro do mês" value={formatCurrency(metrics.profit)} subtitle={`contas ${formatCurrency(metrics.expensesTotal)} • previsto ${formatCurrency(metrics.expectedProfit)}`} icon={TrendingUp} tone={metrics.profit < 0 ? "negative" : "positive"} />
              <MetricCard title="A receber" value={formatCurrency(metrics.pending)} subtitle="saldo em aberto (todos os meses)" icon={AlertTriangle} tone="pending" />
            </div>
            <MonthGoalBar
              monthLabel={monthLabel}
              goal={Number(settings.monthlyGoal || 0)}
              value={metrics.totalRevenue}
              onSave={(monthlyGoal) => updateAppState({ settings: { ...settings, monthlyGoal } })}
            />
          </section>
          <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
            <SafeSection name="Próximos 7 dias">
              <WeekAgenda events={onlyEvents} onOpen={editEvent} onWhatsApp={(record, dayIndex) => sendWhatsApp(record, dayIndex === 0 ? "lembrete_hoje" : "lembrete")} />
            </SafeSection>
            <div id="para-fazer" className="scroll-mt-6 space-y-6">
              {tarefasParaHoje(appState.crm).length ? (
                <SafeSection name="Tarefas de hoje">
                  <section className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-stone-900">Tarefas de hoje</h2>
                      <button type="button" className="text-xs text-[#7f274f] hover:underline" onClick={() => setActiveTab("crm")}>abrir CRM</button>
                    </div>
                    <TarefasLista crm={appState.crm} clients={appState.clients || []} onChangeCrm={(crm) => updateAppState({ crm })} onAbrirCliente={() => setActiveTab("crm")} ateHoje />
                  </section>
                </SafeSection>
              ) : null}
              <SafeSection name="Para fazer hoje">
                <FollowUpsPanel budgets={followUps.budgets} events={followUps.events} onOpen={editEvent} onPaymentLink={setPaymentLinkFor} />
              </SafeSection>
              <SafeSection name="Cobranças e aniversários">
                <DuesAndBirthdays events={onlyEvents} clients={appState.clients || []} onOpen={editEvent} onCharge={(record) => sendWhatsApp(record, "cobranca")} onPaymentLink={setPaymentLinkFor} />
              </SafeSection>
            </div>
          </div>
          <div className="grid gap-6 xl:grid-cols-[1.4fr,1fr] xl:items-start">
            <SafeSection name="Faturamento">
              <RevenueChart records={enrichedRecords} />
            </SafeSection>
            <SafeSection name="Funil de orçamentos">
              <SalesFunnel monthLabel={monthLabel} pedidos={homeData.pedidosMes} orcamentos={homeData.orcamentosMes} fechados={homeData.fechadosMes} />
            </SafeSection>
          </div>
          <SafeSection name="Clientes para chamar de novo">
            <RecontactPanel
              clients={uniqueClientsFromEvents}
              events={onlyEvents}
              contactLog={settings.recontactLog || {}}
              onContacted={(client) => updateAppState({ settings: { ...settings, recontactLog: { ...(settings.recontactLog || {}), [client.id]: new Date().toISOString().slice(0, 10) } } })}
            />
          </SafeSection>
          <SafeSection name="Painel do Natal">
            <ChristmasDashboard onOpenBookings={() => setActiveTab("natal")} />
          </SafeSection>
              <div className="grid gap-6 xl:grid-cols-[1.15fr,0.85fr]">
                <div className="overflow-hidden rounded-[34px] border border-rose-200/70 bg-gradient-to-br from-[#fff8fa] via-white to-[#fff4f7] p-6 shadow-[0_28px_70px_rgba(99,32,67,0.14)]">

                  {nextUpcomingEvent ? (
                    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr,280px]">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">Próximo compromisso</p>
                        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                          {nextUpcomingEvent.clientName}
                        </h2>
                        <p className="mt-2 text-base text-slate-500">{nextUpcomingEvent.eventType}</p>

                        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          <div className="rounded-[24px] border border-rose-100/80 bg-white/90 px-4 py-4 shadow-[0_12px_26px_rgba(99,32,67,0.05)]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Data</p>
                            <p className="mt-2 text-sm font-medium text-slate-800">
                              {nextUpcomingEvent.eventDate ? formatDateBR(nextUpcomingEvent.eventDate) : "A combinar"}
                            </p>
                          </div>
                          <div className="rounded-[24px] border border-rose-100/80 bg-white/90 px-4 py-4 shadow-[0_12px_26px_rgba(99,32,67,0.05)]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Horário</p>
                            <p className="mt-2 text-sm font-medium text-slate-800">{nextUpcomingEvent.startTime || "Sem horário"}</p>
                          </div>
                          <div className="rounded-[24px] border border-rose-100/80 bg-white/90 px-4 py-4 shadow-[0_12px_26px_rgba(99,32,67,0.05)]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">Valor</p>
                            <p className="mt-2 text-sm font-medium text-slate-800">{formatCurrency(nextUpcomingEvent.computedAmount)}</p>
                          </div>
                        </div>

                        <div className="mt-4 rounded-[24px] border border-rose-100/80 bg-white/85 px-4 py-4 shadow-[0_12px_26px_rgba(99,32,67,0.05)]">
                          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                            <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-rose-500" />{nextUpcomingEvent.location || "Local a combinar"}</span>
                            <span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4 text-rose-500" />Pago {formatCurrency(nextUpcomingEvent.amountPaid || 0)}</span>
                          </div>
                        </div>

                        <div className="mt-5 flex flex-wrap gap-3">
                          <Button onClick={() => editEvent(nextUpcomingEvent)} className="rounded-2xl bg-[#7f274f] text-white hover:bg-[#692040]">
                            <Pencil className="mr-2 h-4 w-4" />
                            Revisar agendamento
                          </Button>
                          <Button variant="outline" className="rounded-2xl" onClick={() => generateEventPDF(getRecordForEventPDF(nextUpcomingEvent), pdfSettings)}>
                            <FileText className="mr-2 h-4 w-4" />
                            PDF agenda
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-[28px] border border-[#7f274f] bg-gradient-to-br from-[#6b2746] via-[#7c3153] to-[#9a4565] p-5 text-white shadow-[0_20px_44px_rgba(107,39,70,0.28)]">
                        <p className="text-[11px] uppercase tracking-[0.24em] text-rose-100/85">Dia selecionado</p>
                        <p className="mt-3 text-2xl font-semibold">{selectedDate ? formatDateBR(selectedDate) : "Hoje"}</p>
                        <div className="mt-5 space-y-3">
                          <div className="rounded-[22px] bg-white/10 px-4 py-3 backdrop-blur">
                            <p className="text-[10px] uppercase tracking-[0.18em] text-rose-100/80">Compromissos</p>
                            <p className="mt-2 text-2xl font-semibold">{selectedDayEvents.length}</p>
                          </div>
                          <div className="rounded-[22px] bg-white/10 px-4 py-3 backdrop-blur">
                            <p className="text-[10px] uppercase tracking-[0.18em] text-rose-100/80">Receita do dia</p>
                            <p className="mt-2 text-2xl font-semibold">{formatCurrency(selectedDayRevenue)}</p>
                          </div>
                          <div className="rounded-[22px] bg-white/10 px-4 py-3 backdrop-blur">
                            <p className="text-[10px] uppercase tracking-[0.18em] text-rose-100/80">Conversão</p>
                            <p className="mt-2 text-2xl font-semibold">{metrics.conversionRate}%</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 rounded-[28px] border border-dashed border-rose-200 bg-white/70 p-8 text-center text-slate-500">
                      <p className="font-medium text-slate-700">Nenhum compromisso futuro agendado</p>
                      <p className="mt-2 text-sm">Agende uma nova data para visualizar o próximo compromisso do estúdio.</p>
                      <Button onClick={() => openNewEventModal(selectedDate)} className="mt-4 rounded-2xl bg-[#7f274f] text-white hover:bg-[#692040]">
                        <Plus className="mr-2 h-4 w-4" />
                        Novo agendamento
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid gap-6">
                  <CalendarMini events={onlyEvents} selectedDate={selectedDate} onSelectDate={setSelectedDate} />

                  <Card className="studio-panel rounded-[30px] border-0 bg-white/90 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <CalendarDays className="h-5 w-5" />
                        Compromissos do dia
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {selectedDayEvents.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
                          <p className="font-medium text-slate-700">Nenhum evento neste dia</p>
                          <p className="mt-2 text-sm">Escolha outro dia no calendário ou crie um novo agendamento.</p>
                        </div>
                      ) : (
                        selectedDayEvents.slice(0, 3).map((record) => (
                          <div key={record.id} className="rounded-[24px] border border-rose-100/80 bg-gradient-to-r from-white to-[#fff9fb] px-4 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{record.clientName}</p>
                                <p className="mt-1 text-xs text-slate-500">{record.eventType}</p>
                              </div>
                              <StatusBadge value={record.status} />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{record.startTime || "Sem horário"}</span>
                              <span className="inline-flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />{formatCurrency(record.computedAmount)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <Card className="studio-panel rounded-[30px] border-0 bg-white/90 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg">Pipeline de orçamentos</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-[22px] border border-amber-200/60 bg-gradient-to-r from-amber-50 to-white p-4">
                      <span className="text-sm font-medium text-amber-800">Pendentes</span>
                      <strong className="text-2xl text-amber-900">{budgetPipeline.pending}</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-[22px] border border-sky-200/60 bg-gradient-to-r from-sky-50 to-white p-4">
                      <span className="text-sm font-medium text-sky-800">Fechados (na agenda)</span>
                      <strong className="text-2xl text-sky-900">{metrics.confirmedEvents}</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-[22px] border border-rose-200/60 bg-gradient-to-r from-rose-50 to-white p-4">
                      <span className="text-sm font-medium text-rose-800">Cancelados</span>
                      <strong className="text-2xl text-rose-900">{budgetPipeline.canceled}</strong>
                    </div>
                  </CardContent>
                </Card>

                <Card className="studio-panel rounded-[30px] border-0 bg-white/90 shadow-sm md:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-lg">Resumo financeiro</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-3">
                    <div className="rounded-[24px] border border-rose-100/70 bg-gradient-to-br from-white to-[#fff8fa] p-5 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                      <p className="text-sm text-slate-500">Receita potencial</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(metrics.potentialRevenue)}</p>
                    </div>
                    <div className="rounded-[24px] border border-rose-100/70 bg-gradient-to-br from-white to-[#fff8fa] p-5 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                      <p className="text-sm text-slate-500">Taxa de conversão</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{metrics.conversionRate}%</p>
                      <p className="mt-1 text-xs text-slate-400">Fechados ÷ todos os orçamentos, incluindo cancelados</p>
                    </div>
                    <div className="rounded-[24px] border border-rose-100/70 bg-gradient-to-br from-white to-[#fff8fa] p-5 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                      <p className="text-sm text-slate-500">Confirmados e concluídos</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{metrics.confirmedEvents}</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="studio-panel rounded-[30px] border-0 bg-white/90 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Ações comerciais</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {commercialActions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
                      <p className="font-medium text-slate-700">Nenhuma ação pendente agora</p>
                      <p className="mt-2 text-sm">Quando houver lembretes, follow-ups de proposta ou cobranças, eles aparecem aqui.</p>
                    </div>
                  ) : (
                    commercialActions.map((action) => (
                      <div key={action.id} className="flex flex-col gap-3 rounded-[24px] border border-rose-100/80 bg-gradient-to-r from-white to-[#fff9fb] px-4 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.05)] lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{action.title}</p>
                          <p className="mt-1 break-words text-sm text-slate-500">{action.description}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" className="rounded-2xl" onClick={() => sendWhatsApp(action.record, action.type)}>
                            <Bell className="mr-2 h-4 w-4" />
                            WhatsApp
                          </Button>
                          <Button variant="outline" className="rounded-2xl" onClick={() => sendEmail(action.record, action.type)}>
                            <Mail className="mr-2 h-4 w-4" />
                            E-mail
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
              <SafeSection name="Próximo ensaio">
                <FollowUpPanel
                  events={onlyEvents}
                  settings={settings}
                  onUpdateSettings={(fields) => setAppState((current) => normalizeAppState({ ...current, settings: { ...current.settings, ...fields } }))}
                />
              </SafeSection>

              <div>
                <h2 className="mb-4 text-2xl font-semibold text-slate-900">Relatório de vendas</h2>
                <SafeSection name="Relatório de vendas">
                  <SalesReport events={onlyEvents} budgets={onlyBudgets} />
                </SafeSection>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="agenda" className="mt-6">
            <div className="space-y-6">
              <SafeSection name="Calendário do mês">
                <MonthAgendaCalendar events={onlyEvents} settings={pdfSettings} onOpenEvent={editEvent} />
              </SafeSection>
              <div className="overflow-hidden rounded-[32px] border border-rose-200/70 bg-gradient-to-r from-[#fff7f8] via-white to-[#fff3f6] p-5 shadow-[0_22px_60px_rgba(99,32,67,0.10)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Todos os agendamentos</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      Contrato, recibo, contato e PDF de confirmação de cada agendamento.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => openNewEventModal()} className="rounded-2xl bg-[#7f274f] text-white hover:bg-[#692040]">
                      <Plus className="mr-2 h-4 w-4" />
                      Novo agendamento
                    </Button>
                  </div>
                </div>
              </div>

              <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    {showPastEvents && pastEventsCount > 0 ? (
                      <div className="rounded-2xl border border-rose-100 bg-rose-50/70 px-4 py-2 text-xs font-medium text-slate-500">
                        Mostrando {pastEventsCount} trabalhos realizados
                      </div>
                    ) : null}
                    {filteredEvents.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                        <p className="font-medium text-slate-700">Nenhum agendamento encontrado</p>
                        <p className="mt-2 text-sm">Cadastre seu primeiro evento para começar a organizar a agenda.</p>
                        <Button onClick={() => openNewEventModal()} className="mt-4 rounded-2xl">
                          <Plus className="mr-2 h-4 w-4" />
                          Criar agendamento
                        </Button>
                      </div>
                    ) : (
                      filteredEvents.map((record) => renderEventCard(record))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="whatsapp" className="mt-6">
            <WhatsAppAgendaTab
              events={onlyEvents}
              settings={settings}
              onUpdateSettings={(fields) => updateAppState({ settings: { ...settings, ...fields } })}
              onUpdateRecord={updateRecordFields}
            />
          </TabsContent>

          <TabsContent value="natal" className="mt-6">
            <ChristmasBookingAdmin
              onBookingsLoaded={hasHydratedRemote ? importBookingsAsEvents : undefined}
              onBookingCanceled={markBookingEventCanceled}
              onBookingUpdated={updateBookingEvent}
            />
          </TabsContent>

          <TabsContent value="selecao" className="mt-6">
            <SafeSection name="Seleção de fotos">
              <PhotoSelectionAdmin records={records} onOpenDeliveries={() => setActiveTab("entregas")} />
            </SafeSection>
          </TabsContent>

          <TabsContent value="hds" className="mt-6">
            <SafeSection name="HDs">
              <HdControlPanel events={onlyEvents} />
            </SafeSection>
          </TabsContent>

          <TabsContent value="mensal" className="mt-6">
            <SafeSection name="Mês a mês">
              <MonthlyPanel
                events={appState.events || []}
                onOpenLink={openMonthlyLink}
                onSchedule={(record) => openSessionModal(record, getSessionPlan(record))}
                onEdit={editEvent}
                onCancel={(item) => {
                  const when = new Date().toLocaleDateString("pt-BR");
                  updateRecordFields(item.id, {
                    status: "Cancelado",
                    notes: [item.notes, `Data cancelada em ${when} (aba Mês a mês).`].filter(Boolean).join("\n"),
                  });
                }}
              />
            </SafeSection>
          </TabsContent>

          <TabsContent value="crm" className="mt-6">
            <SafeSection name="CRM">
              <Suspense fallback={<p className="py-10 text-center text-sm text-stone-500">Abrindo o CRM…</p>}>
                <CrmPanel
                  clients={appState.clients || []}
                  records={enrichedRecords}
                  crm={appState.crm}
                  onChangeCrm={(crm) => updateAppState({ crm })}
                  onOpenRecord={editEvent}
                  onNewBudget={(client) => openNewBudgetModal({ clientId: client.id, clientName: client.name, whatsapp: client.whatsapp || "", phone: client.phone || "", email: client.email || "" })}
                />
              </Suspense>
            </SafeSection>
          </TabsContent>

          <TabsContent value="albuns" className="mt-6">
            <SafeSection name="Álbuns">
              <Suspense fallback={<p className="py-10 text-center text-sm text-stone-500">Abrindo os álbuns…</p>}>
                <AlbumsPanel clients={appState.clients || []} />
              </Suspense>
            </SafeSection>
          </TabsContent>

          <TabsContent value="site" className="mt-6">
            <SafeSection name="Site">
              <Suspense fallback={<p className="py-10 text-center text-sm text-stone-500">Abrindo o site…</p>}>
                {activeTab === "site" ? <SiteEditor clients={appState.clients || []} records={enrichedRecords} crm={appState.crm} /> : null}
              </Suspense>
            </SafeSection>
          </TabsContent>

          <TabsContent value="carrossel" className="mt-6">
            <SafeSection name="Carrossel Álbum">
              <Suspense fallback={<p className="py-10 text-center text-sm text-stone-500">Abrindo o Carrossel Álbum…</p>}>
                <CarrosselAlbumPanel />
              </Suspense>
            </SafeSection>
          </TabsContent>

          <TabsContent value="am" className="mt-6">
            <SafeSection name="Planilhas AM">
              <AmReportsPanel events={onlyEvents} />
            </SafeSection>
          </TabsContent>

          <TabsContent value="tratamento" className="mt-6">
            <SafeSection name="Fila de tratamento">
              <Suspense fallback={<p className="py-10 text-center text-sm text-stone-500">Abrindo a fila…</p>}>
                {activeTab === "tratamento" ? <TreatmentQueue records={records} onUpdateRecord={updateRecordFields} /> : null}
              </Suspense>
            </SafeSection>
          </TabsContent>

          <TabsContent value="entregas" className="mt-6">
            <SafeSection name="Entregas">
              <PhotoDeliveryAdmin records={records} />
              <div className="mt-6">
                <ReferralsPanel settings={settings} clients={appState.clients || []} onUpdateSettings={(fields) => setAppState((current) => normalizeAppState({ ...current, settings: { ...current.settings, ...fields } }))} />
              </div>
            </SafeSection>
          </TabsContent>

          <TabsContent value="contas" className="mt-6">
            <SafeSection name="Contas a pagar">
              <ExpensesAdmin expenses={appState.expenses || []} records={enrichedRecords} onChange={(expenses) => updateAppState({ expenses })} />
            </SafeSection>
          </TabsContent>

          <TabsContent value="financeiro" className="mt-6">
            <SafeSection name="Financeiro">
              <FinanceAdmin records={enrichedRecords} onUpdate={updateRecordFields} onEdit={editEvent} />
            </SafeSection>
          </TabsContent>

          <TabsContent value="cobrancas" className="mt-6">
            <div className="space-y-6">
              <SafeSection name="Quem está devendo">
                <DuesAndBirthdays events={onlyEvents} clients={appState.clients || []} onOpen={editEvent} onCharge={(record) => sendWhatsApp(record, "cobranca")} onPaymentLink={setPaymentLinkFor} startExpanded />
              </SafeSection>
              <SafeSection name="Links de pagamento">
                <PaymentsAdmin records={records} />
              </SafeSection>
            </div>
          </TabsContent>

          <TabsContent value="realizados" className="mt-6">
            <div className="space-y-6">
              <div className="overflow-hidden rounded-[32px] border border-rose-200/70 bg-gradient-to-r from-[#fff7f8] via-white to-[#fff3f6] p-5 shadow-[0_22px_60px_rgba(99,32,67,0.10)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Trabalhos realizados</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      Consulte compromissos com data passada, mantendo acesso rápido aos documentos, edição e histórico financeiro.
                    </p>
                  </div>
                  <div className="rounded-[24px] border border-rose-100 bg-white/85 px-4 py-3 text-sm font-medium text-slate-600 shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                    {filteredRealizedEvents.length} de {realizedEvents.length} trabalhos
                  </div>
                </div>
              </div>

              <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                <CardContent className="space-y-5 pt-6">
                  <div className="grid gap-3 lg:grid-cols-[1.2fr,0.9fr,0.8fr,0.9fr]">
                    <div className="flex items-center gap-3 rounded-[24px] border border-rose-100 bg-white px-4 py-3 shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                      <Search className="h-4 w-4 text-slate-500" />
                      <Input
                        value={realizedSearch}
                        onChange={(event) => setRealizedSearch(event.target.value)}
                        placeholder="Buscar cliente..."
                        className="border-0 p-0 shadow-none focus-visible:ring-0"
                      />
                    </div>

                    <Select value={realizedMonthFilter} onValueChange={setRealizedMonthFilter}>
                      <SelectTrigger className="rounded-[24px] border-rose-100 bg-white shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                        <SelectValue placeholder="Mês" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os meses</SelectItem>
                        {realizedMonthOptions.map((item) => (
                          <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={realizedStatusFilter} onValueChange={setRealizedStatusFilter}>
                      <SelectTrigger className="rounded-[24px] border-rose-100 bg-white shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os status</SelectItem>
                        {realizedStatusOptions.map((item) => (
                          <SelectItem key={item} value={item}>{item}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={realizedValueRange} onValueChange={setRealizedValueRange}>
                      <SelectTrigger className="rounded-[24px] border-rose-100 bg-white shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                        <SelectValue placeholder="Valor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os valores</SelectItem>
                        <SelectItem value="below500">Até R$ 500</SelectItem>
                        <SelectItem value="500to1500">R$ 500 - R$ 1.500</SelectItem>
                        <SelectItem value="1500to3000">R$ 1.500 - R$ 3.000</SelectItem>
                        <SelectItem value="above3000">Acima de R$ 3.000</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-4">
                    {filteredRealizedEvents.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                        <p className="text-lg font-medium text-slate-700">Nenhum trabalho realizado encontrado</p>
                        <p className="mt-2 text-sm">Ajuste os filtros ou aguarde novos trabalhos concluídos.</p>
                      </div>
                    ) : (
                      filteredRealizedEvents.map((record) => renderEventCard(record))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="orcamentos" className="mt-6">
            <div className="space-y-6">
              <div className="overflow-hidden rounded-[32px] border border-rose-200/70 bg-gradient-to-r from-[#fff7f8] via-white to-[#fff3f6] p-5 shadow-[0_22px_60px_rgba(99,32,67,0.10)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Central de orçamentos</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      Acompanhe a negociação, destaque valores e transforme propostas em eventos confirmados com mais clareza visual.
                    </p>
                  </div>
                  <Button onClick={() => openNewBudgetModal()} className="rounded-2xl bg-[#7f274f] text-white hover:bg-[#692040]">
                    <Plus className="mr-2 h-4 w-4" />
                    Novo orçamento
                  </Button>
                </div>
              </div>

              <BudgetRequestsPanel
                settings={settings}
                onCreateBudget={createBudgetFromRequest}
                onRequestsLoaded={hasHydratedRemote ? importClientsFromRequests : undefined}
                onRequestCorrected={correctClientFromRequest}
                refreshKey={budgetRequestsVersion}
              />

              <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                <CardContent className="pt-6">
                  <div className="mb-6 grid gap-4 md:grid-cols-4">
                    <div className="rounded-[24px] border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-700">Pendente</p>
                      <p className="mt-3 text-3xl font-extrabold text-amber-900">{budgetPipeline.pending}</p>
                    </div>
                    <div className="rounded-[24px] border border-sky-200/80 bg-gradient-to-br from-sky-50 to-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700">Vencidos</p>
                      <p className="mt-3 text-3xl font-extrabold text-sky-900">{budgetPipeline.expired}</p>
                    </div>
                    <div className="rounded-[24px] border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Aprovados</p>
                      <p className="mt-3 text-3xl font-extrabold text-emerald-900">{budgetPipeline.approved}</p>
                    </div>
                    <div className="rounded-[24px] border border-red-200/80 bg-gradient-to-br from-red-50 to-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-red-700">Cancelado</p>
                      <p className="mt-3 text-3xl font-extrabold text-red-900">{budgetPipeline.canceled}</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {activeBudgets.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                        <p className="font-medium text-slate-700">Nenhum orçamento ativo encontrado</p>
                        <p className="mt-2 text-sm">Crie um orçamento para gerar PDF e organizar suas propostas comerciais.</p>
                        <Button onClick={() => openNewBudgetModal()} className="mt-4 rounded-2xl">
                          <Plus className="mr-2 h-4 w-4" />
                          Criar orçamento
                        </Button>
                      </div>
                    ) : (
                      activeBudgets.map((record) => renderBudgetCard(record))
                    )}
                  </div>
              </CardContent>
            </Card>
            </div>
          </TabsContent>

          <TabsContent value="cancelados" className="mt-6">
            <div className="space-y-6">
              <div className="overflow-hidden rounded-[32px] border border-amber-200/70 bg-gradient-to-r from-[#fffbeb] via-white to-[#fff7ed] p-5 shadow-[0_22px_60px_rgba(99,32,67,0.10)]">
                <div className="mb-5 flex items-center gap-2">
                  <span className="inline-flex rounded-full border border-amber-200 bg-white/90 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-700">
                    Cancelados
                  </span>
                  <span className="inline-flex rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                    Histórico de orçamentos
                  </span>
                </div>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Orçamentos cancelados</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      Consulte propostas retiradas do funil ativo sem perder PDFs, contratos, contatos e a possibilidade de reativar.
                    </p>
                  </div>
                  <div className="rounded-[24px] border border-amber-100 bg-white/85 px-4 py-3 text-sm font-medium text-slate-600 shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                    {filteredCanceledBudgets.length} de {canceledBudgets.length} cancelados
                  </div>
                </div>
              </div>

              <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                <CardContent className="space-y-5 pt-6">
                  <div className="grid gap-3 lg:grid-cols-[1.2fr,0.9fr,0.9fr]">
                    <div className="flex items-center gap-3 rounded-[24px] border border-amber-100 bg-white px-4 py-3 shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                      <Search className="h-4 w-4 text-slate-500" />
                      <Input
                        value={canceledSearch}
                        onChange={(event) => setCanceledSearch(event.target.value)}
                        placeholder="Buscar cliente..."
                        className="border-0 p-0 shadow-none focus-visible:ring-0"
                      />
                    </div>

                    <Select value={canceledMonthFilter} onValueChange={setCanceledMonthFilter}>
                      <SelectTrigger className="rounded-[24px] border-amber-100 bg-white shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                        <SelectValue placeholder="Mês" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os meses</SelectItem>
                        {canceledMonthOptions.map((item) => (
                          <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={canceledValueRange} onValueChange={setCanceledValueRange}>
                      <SelectTrigger className="rounded-[24px] border-amber-100 bg-white shadow-[0_12px_28px_rgba(99,32,67,0.06)]">
                        <SelectValue placeholder="Valor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os valores</SelectItem>
                        <SelectItem value="below500">Até R$ 500</SelectItem>
                        <SelectItem value="500to1500">R$ 500 - R$ 1.500</SelectItem>
                        <SelectItem value="1500to3000">R$ 1.500 - R$ 3.000</SelectItem>
                        <SelectItem value="above3000">Acima de R$ 3.000</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-4">
                    {filteredCanceledBudgets.length === 0 ? (
                      <div className="text-center py-12 text-gray-500">
                        <p className="text-lg mb-2">Nenhum orçamento cancelado</p>
                        <p className="text-sm">Quando você cancelar orçamentos, eles aparecerão aqui</p>
                      </div>
                    ) : (
                      filteredCanceledBudgets.map((record) => renderBudgetCard(record))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="clientes" className="mt-6">
            <Card className="studio-panel rounded-3xl border-0 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Clientes</CardTitle>
                <div className="flex flex-wrap justify-end gap-2">
                  <CampaignQueue clients={clients} events={events} settings={settings} onUpdateSettings={(fields) => setAppState((current) => normalizeAppState({ ...current, settings: { ...current.settings, ...fields } }))} />
                  <Button onClick={openNewClientModal} className="rounded-2xl"><Plus className="mr-2 h-4 w-4" />Novo cliente</Button>
                </div>
              </CardHeader>
              <CardContent>
                {duplicateGroups.length ? (
                  <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="flex-1 text-sm text-amber-900">
                        <strong>{duplicateGroups.length} possíve{duplicateGroups.length === 1 ? "l cliente duplicado" : "is clientes duplicados"}</strong>
                        {" "}— cadastros com o mesmo telefone, e-mail, CPF ou nome.
                      </p>
                      <button type="button" className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-sm font-medium text-amber-900 hover:bg-amber-100" onClick={() => setShowDuplicates((value) => !value)}>
                        {showDuplicates ? "Esconder" : "Revisar"}
                      </button>
                    </div>
                    {showDuplicates ? (
                      <div className="mt-3 space-y-3">
                        {duplicateGroups.map((group) => {
                          const keepId = duplicateKeep[group.id] || (group.clients.find((client) => client.isRegistered) || group.clients[0]).id;
                          return (
                            <div key={group.id} className="rounded-xl border border-stone-200 bg-white p-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {group.reasons.map((reason) => (
                                  <span key={reason} className={`rounded-full px-2 py-0.5 text-xs font-medium ${reason === "nome parecido" ? "bg-stone-100 text-stone-600" : "bg-amber-100 text-amber-900"}`}>{reason}</span>
                                ))}
                                {!group.strong ? <span className="text-xs text-stone-500">confira antes de juntar</span> : null}
                              </div>
                              <ul className="mt-2 divide-y divide-stone-100">
                                {group.clients.map((client) => {
                                  const info = clientJobs.get(client.id) || { count: 0, services: [] };
                                  return (
                                    <li key={client.id}>
                                      <label className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-sm">
                                        <input type="radio" name={`keep-${group.id}`} checked={keepId === client.id} onChange={() => setDuplicateKeep((current) => ({ ...current, [group.id]: client.id }))} />
                                        <span className="font-medium text-stone-900">{client.name || "Sem nome"}</span>
                                        <span className="text-stone-500">{client.phone || client.whatsapp || "sem telefone"}</span>
                                        <span className="text-stone-500">{client.email || "sem e-mail"}</span>
                                        {client.cpf ? <span className="text-stone-500">CPF {client.cpf}</span> : null}
                                        <span className="text-xs text-stone-400">{info.count} trabalho{info.count === 1 ? "" : "s"}{client.isRegistered ? "" : " • vindo dos eventos"}</span>
                                      </label>
                                    </li>
                                  );
                                })}
                              </ul>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-stone-500">Marque o cadastro que fica. Os dados que faltarem nele são completados pelos outros.</span>
                                <div className="flex-1" />
                                <button type="button" className="h-9 rounded-lg px-3 text-sm text-stone-600 hover:bg-stone-100" onClick={() => ignoreDuplicateGroup(group)}>Não é a mesma pessoa</button>
                                <button type="button" className="studio-primary h-9 rounded-lg px-3 text-sm font-medium text-white" onClick={() => mergeDuplicateGroup(group)}>Juntar cadastros</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {uniqueClientsFromEvents.length ? (
                  <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center">
                    <div className="flex h-11 flex-1 items-center gap-3 rounded-xl border border-stone-200 bg-white px-4">
                      <Search className="h-4 w-4 text-stone-400" />
                      <Input
                        value={clientSearch}
                        onChange={(event) => setClientSearch(event.target.value)}
                        placeholder="Buscar por nome, telefone, e-mail ou cidade"
                        className="border-0 p-0 shadow-none focus-visible:ring-0"
                      />
                      {clientSearch ? (
                        <button type="button" aria-label="Limpar busca" className="rounded-full p-1 text-stone-400 hover:bg-stone-100" onClick={() => setClientSearch("")}><X className="h-4 w-4" /></button>
                      ) : null}
                    </div>
                    <Select value={clientService} onValueChange={setClientService}>
                      <SelectTrigger className="h-11 w-full rounded-xl border-stone-200 bg-white md:w-[240px]">
                        <SelectValue placeholder="Serviço" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Todos">Todos os serviços</SelectItem>
                        {clientServiceOptions.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={clientSort} onValueChange={setClientSort}>
                      <SelectTrigger className="h-11 w-full rounded-xl border-stone-200 bg-white md:w-[190px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="az">Nome de A a Z</SelectItem>
                        <SelectItem value="za">Nome de Z a A</SelectItem>
                        <SelectItem value="recentes">Trabalho mais recente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                {uniqueClientsFromEvents.length ? (
                  <div className="mb-3 flex flex-wrap gap-1">
                    {["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter) => {
                      const tem = !letter || uniqueClientsFromEvents.some((client) => String(client.name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().charAt(0).toUpperCase() === letter);
                      return (
                        <button
                          key={letter || "todas"}
                          type="button"
                          disabled={!tem}
                          onClick={() => setClientLetter(letter)}
                          className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition ${
                            clientLetter === letter ? "bg-[#7f274f] text-white" : tem ? "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50" : "text-stone-300"
                          }`}
                        >
                          {letter || "Todas"}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {uniqueClientsFromEvents.length ? (
                  <p className="mb-3 text-sm text-stone-500">
                    {filteredClients.length === uniqueClientsFromEvents.length
                      ? `${filteredClients.length} cliente${filteredClients.length === 1 ? "" : "s"}`
                      : `${filteredClients.length} de ${uniqueClientsFromEvents.length} clientes`}
                  </p>
                ) : null}
                {uniqueClientsFromEvents.length > 0 && filteredClients.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
                    Nenhum cliente encontrado com esse filtro.{" "}
                    <button type="button" className="font-medium text-stone-800 underline" onClick={() => { setClientSearch(""); setClientService("Todos"); }}>Limpar filtros</button>
                  </div>
                ) : null}
                {uniqueClientsFromEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                    <p className="font-medium text-slate-700">Nenhum cliente cadastrado</p>
                    <p className="mt-2 text-sm">Cadastre clientes para preencher agendamentos mais rápido.</p>
                    <Button onClick={openNewClientModal} className="mt-4 rounded-2xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Cadastrar cliente
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredClients.map((client) => {
                      const isRegistered = Boolean(client.isRegistered);
                      const jobInfo = clientJobs.get(client.id) || { services: [], lastDate: "", count: 0 };

                      return (
                        <div key={client.id} className="rounded-3xl border border-slate-200 p-4">
                          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-semibold text-slate-900">{client.name || "Sem nome"}</h3>
                                {isRegistered ? null : (
                                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                                    Vindo dos eventos
                                  </span>
                                )}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
                                <span className="inline-flex items-center gap-2"><Mail className="h-4 w-4" />{client.email || "Sem e-mail"}</span>
                                <span className="inline-flex items-center gap-2"><Phone className="h-4 w-4" />{client.phone || client.whatsapp || "Sem telefone"}</span>
                                <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" />{client.city || "Cidade não informada"}</span>
                              </div>
                              {jobInfo.services.length ? (
                                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                  {jobInfo.services.map((name) => (
                                    <button
                                      key={name}
                                      type="button"
                                      title="Filtrar por este serviço"
                                      onClick={() => setClientService(name)}
                                      className={`rounded-full px-2.5 py-0.5 text-xs ${clientService === name ? "studio-primary text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}
                                    >
                                      {name}
                                    </button>
                                  ))}
                                  {jobInfo.lastDate ? <span className="ml-1 text-xs text-stone-400">último em {formatDateBR(jobInfo.lastDate)}</span> : null}
                                </div>
                              ) : null}
                              {client.notes ? <p className="mt-3 text-sm text-slate-500">{client.notes}</p> : null}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <Button variant="outline" className="rounded-2xl" onClick={() => editClient(client)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                {isRegistered ? "Editar" : "Cadastrar cliente"}
                              </Button>
                              <Button variant="outline" className="rounded-2xl border-emerald-300 text-emerald-800 hover:bg-emerald-50" title="Link para o cliente indicar amigos: eles ganham 10% e ele ganha 5 fotos extras" onClick={() => setReferralLinkFor(client)}>
                                <Gift className="mr-2 h-4 w-4" />
                                Link de indicação
                              </Button>
                              {isRegistered ? (
                                <Button variant="destructive" className="rounded-2xl" onClick={() => removeClient(client.id)}>
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Excluir
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="servicos" className="mt-6">
            <Card className="studio-panel rounded-3xl border-0 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Serviços</CardTitle>
                <Button onClick={openNewServiceModal} className="rounded-2xl"><Plus className="mr-2 h-4 w-4" />Novo serviço</Button>
              </CardHeader>
              <CardContent>
                {services.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                    <p className="font-medium text-slate-700">Nenhum serviço cadastrado</p>
                    <p className="mt-2 text-sm">Cadastre serviços para reutilizar valores, textos e entregas no orçamento.</p>
                    <Button onClick={openNewServiceModal} className="mt-4 rounded-2xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Novo serviço
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2 md:flex-row md:items-center">
                      <div className="flex h-11 flex-1 items-center gap-3 rounded-xl border border-stone-200 bg-white px-4">
                        <Search className="h-4 w-4 text-stone-400" />
                        <Input
                          value={serviceSearch}
                          onChange={(event) => setServiceSearch(event.target.value)}
                          placeholder="Buscar serviço pelo nome ou descrição"
                          className="border-0 p-0 shadow-none focus-visible:ring-0"
                        />
                        {serviceSearch ? (
                          <button type="button" aria-label="Limpar busca" className="rounded-full p-1 text-stone-400 hover:bg-stone-100" onClick={() => setServiceSearch("")}><X className="h-4 w-4" /></button>
                        ) : null}
                      </div>
                      {serviceCategoryOptions.length ? (
                        <Select value={serviceCategory} onValueChange={setServiceCategory}>
                          <SelectTrigger className="h-11 w-full rounded-xl border-stone-200 bg-white md:w-[220px]">
                            <SelectValue placeholder="Categoria" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Todas">Todas as categorias</SelectItem>
                            {serviceCategoryOptions.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : null}
                      <Select value={serviceSort} onValueChange={setServiceSort}>
                        <SelectTrigger className="h-11 w-full rounded-xl border-stone-200 bg-white md:w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="az">Nome de A a Z</SelectItem>
                          <SelectItem value="preco-menor">Menor preço</SelectItem>
                          <SelectItem value="preco-maior">Maior preço</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-sm text-stone-500">
                      {filteredServices.length === services.length
                        ? `${services.length} serviço${services.length === 1 ? "" : "s"}`
                        : `${filteredServices.length} de ${services.length} serviços`}
                    </p>
                    {filteredServices.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
                        Nenhum serviço encontrado.{" "}
                        <button type="button" className="font-medium text-stone-800 underline" onClick={() => { setServiceSearch(""); setServiceCategory("Todas"); }}>Limpar filtros</button>
                      </div>
                    ) : null}
                    {filteredServices.map((service) => (
                      <div key={service.id} className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0 flex-1">
                            <h3 className="break-words font-semibold text-slate-900">{service.name}</h3>
                            <p className="break-words text-sm text-slate-500">{service.category || "Sem categoria"}</p>
                            <p className="mt-2 break-words text-sm text-slate-600">{service.itemDescription || service.workDescription || "Sem descrição."}</p>
                            {(service.contractPaymentMethod || service.contractDeliveryTerms || service.defaultNotes || service.defaultReceiptReference || service.defaultEventNotes || service.defaultBudgetNotes || service.defaultContractNotes || service.defaultBudgetValidityDays || service.defaultReceiptMethod || service.recommendedDeliveryDays) ? (
                              <div className="mt-3 grid gap-2 md:grid-cols-2">
                                <div className="rounded-2xl bg-slate-50 px-3 py-2">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Status sugerido</p>
                                  <p className="mt-1 break-words text-xs leading-5 text-slate-600">
                                    Agenda: {service.defaultEventStatus || "Confirmado"} · Orçamento: {service.defaultBudgetStatus || "Pendente"} · Pagamento: {service.defaultPaymentStatus || "Pendente"}
                                  </p>
                                </div>
                                <div className="rounded-2xl bg-slate-50 px-3 py-2">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Validade e prazo</p>
                                  <p className="mt-1 break-words text-xs leading-5 text-slate-600">
                                    Orçamento: {service.defaultBudgetValidityDays || settings.budgetValidityDays || 7} dias · Entrega sugerida: {service.recommendedDeliveryDays || "-"} dias
                                  </p>
                                </div>
                                <div className="rounded-2xl bg-slate-50 px-3 py-2">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Pagamento padrão</p>
                                  <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.contractPaymentMethod || "A combinar"}</p>
                                </div>
                                <div className="rounded-2xl bg-slate-50 px-3 py-2">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Entrega padrão</p>
                                  <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.contractDeliveryTerms || "A combinar"}</p>
                                </div>
                                {service.defaultNotes ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Observação comercial automática</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultNotes}</p>
                                  </div>
                                ) : null}
                                {service.defaultEventNotes ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Observação padrão da agenda</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultEventNotes}</p>
                                  </div>
                                ) : null}
                                {service.defaultBudgetNotes ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Observação padrão do orçamento</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultBudgetNotes}</p>
                                  </div>
                                ) : null}
                                {service.defaultContractNotes ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Observação padrão do contrato</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultContractNotes}</p>
                                  </div>
                                ) : null}
                                {service.defaultReceiptReference ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Referência padrão de recibo</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultReceiptReference}</p>
                                  </div>
                                ) : null}
                                {service.defaultReceiptMethod ? (
                                  <div className="rounded-2xl bg-slate-50 px-3 py-2 md:col-span-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Método padrão de recebimento</p>
                                    <p className="mt-1 break-words text-xs leading-5 text-slate-600">{service.defaultReceiptMethod}</p>
                                  </div>
                                ) : null}
                              </div>
                            ) : null}
                            <p className="mt-3 text-sm font-semibold text-slate-900">{formatCurrency(service.price)}</p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2 lg:w-auto lg:flex-col">
                            <Button variant="outline" className="rounded-2xl" onClick={() => editService(service)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </Button>
                            <Button variant="outline" className="rounded-2xl" title="Copia este serviço para criar outra versão (ex.: Estúdio e Externo)" onClick={() => duplicateService(service)}>
                              <Copy className="mr-2 h-4 w-4" />
                              Criar variação
                            </Button>
                            <Button variant="destructive" className="rounded-2xl" onClick={() => removeService(service.id)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contratos" className="mt-6">
            <div className="space-y-6">
              <div className="overflow-hidden rounded-[32px] border border-rose-200/70 bg-gradient-to-r from-[#fff7f8] via-white to-[#fff3f6] p-5 shadow-[0_22px_60px_rgba(99,32,67,0.10)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Central de contratos</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      Selecione o evento, ajuste as condições e acompanhe a redação final em um painel pensado para fechamento comercial e revisão do documento.
                    </p>
                  </div>
                  {selectedContract ? (
                    <Button
                      className="rounded-2xl bg-[#7f274f] text-white hover:bg-[#692040]"
                      onClick={() => generateContractPDF(selectedContract, pdfSettings, contractPreview)}
                    >
                      <FileText className="mr-2 h-4 w-4" />
                      Baixar contrato em PDF
                    </Button>
                  ) : null}
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <div className="rounded-[24px] border border-rose-100 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.06)]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">Cliente</p>
                    <p className="mt-2 text-base font-semibold text-slate-900">{selectedContract?.clientName || "Nenhum selecionado"}</p>
                    <p className="mt-1 text-sm text-slate-500">{selectedContract?.clientCpf || "CPF ainda não definido"}</p>
                  </div>
                  <div className="rounded-[24px] border border-rose-100 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.06)]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">Serviço</p>
                    <p className="mt-2 text-base font-semibold text-slate-900">
                      {selectedContract?.eventType || selectedContract?.packageName || "Selecione um evento"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {selectedContract?.eventDate ? formatDateBR(selectedContract.eventDate) : "Data não definida"}
                    </p>
                  </div>
                  <div className="rounded-[24px] border border-[#7f274f] bg-gradient-to-br from-[#6b2746] to-[#9a4565] px-4 py-4 text-white shadow-[0_16px_36px_rgba(107,39,70,0.28)]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-100/85">Status do rascunho</p>
                    <p className="mt-2 text-base font-semibold">Pronto para revisão</p>
                    <p className="mt-1 text-sm text-rose-100/80">
                      {selectedContract ? "Condições e prévia centralizadas neste painel." : "Escolha um evento para começar."}
                    </p>
                  </div>
                </div>
              </div>

              {selectedContract ? (
                <SafeSection name="Assinatura online">
                  <ContractSignPanel record={selectedContract} settings={settings} contractText={contractPreview} onSigned={updateRecordFields} />
                </SafeSection>
              ) : null}

              <div className="grid gap-6 xl:grid-cols-[400px,1fr]">
                <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                  <CardHeader className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">Registro vinculado</p>
                      <CardTitle className="mt-2 text-lg">Dados do contrato</CardTitle>
                    </div>
                    <p className="text-sm leading-6 text-slate-500">
                      Use este painel para escolher o evento correto e definir as cláusulas comerciais específicas.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {contractRecords.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                        Nenhum evento disponível para contrato.
                      </div>
                    ) : (
                      <>
                        <div>
                          <Label>Selecionar evento</Label>
                          <Select value={selectedContract?.id || ""} onValueChange={setSelectedContractId}>
                            <SelectTrigger className="mt-2 rounded-2xl border-rose-100 bg-white">
                              <SelectValue placeholder="Escolha um registro" />
                            </SelectTrigger>
                            <SelectContent>
                              {contractRecords.map((record) => (
                                <SelectItem key={record.id} value={record.id}>
                                  {record.clientName || "Sem cliente"} - {record.eventType || record.packageName || "Sem serviço"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="rounded-[30px] border border-rose-100/80 bg-gradient-to-br from-[#fff9fb] via-white to-[#fff6f8] p-6 shadow-[0_20px_45px_rgba(99,32,67,0.08)]">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">Registro selecionado</p>
                              <p className="mt-2 text-xl font-semibold text-slate-900">{selectedContract?.clientName || "-"}</p>
                              <p className="mt-1 text-sm text-slate-500">
                                {selectedContract?.eventType || selectedContract?.packageName || "Serviço não informado"}
                              </p>
                            </div>
                            <div className="rounded-[24px] border border-[#7f274f] bg-gradient-to-br from-[#6b2746] via-[#7c3153] to-[#9a4565] px-5 py-3 text-right text-white shadow-[0_16px_36px_rgba(107,39,70,0.24)]">
                              <p className="text-[11px] uppercase tracking-[0.22em] text-rose-100/85">Valor do contrato</p>
                              <p className="mt-1 text-lg font-semibold">
                                {formatCurrency(selectedContract?.computedAmount || selectedContract?.amount || 0)}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            {[
                              ["CPF", selectedContract?.clientCpf || "-"],
                              ["Data", selectedContract?.eventDate ? formatDateBR(selectedContract.eventDate) : "-"],
                              ["Local", selectedContract?.location || "-"],
                              ["Endereço", selectedContract?.clientAddress || "-"],
                              ["Valor pago", formatCurrency(selectedContract?.amountPaid || 0)],
                              ["Saldo", formatCurrency(selectedContract?.balance || 0)],
                            ].map(([label, value]) => (
                              <div key={label} className="rounded-[22px] border border-rose-100/80 bg-white/95 px-4 py-3 shadow-[0_10px_24px_rgba(99,32,67,0.04)]">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-rose-400">{label}</p>
                                <p className="mt-2 text-sm font-medium leading-6 text-slate-800">{value}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <Label>Cidade do contrato</Label>
                            <Input
                              value={settings.contractCity}
                              onChange={(event) => updateAppState({ settings: { ...settings, contractCity: event.target.value } })}
                              className="mt-2 rounded-2xl border-rose-100"
                            />
                          </div>
                          <div>
                            <Label>Foro</Label>
                            <Input
                              value={settings.contractForum}
                              onChange={(event) => updateAppState({ settings: { ...settings, contractForum: event.target.value } })}
                              className="mt-2 rounded-2xl border-rose-100"
                            />
                          </div>
                        </div>

                        <div className="space-y-5 rounded-[30px] border border-rose-100/80 bg-gradient-to-br from-[#fff8fa] via-white to-[#fffdfd] p-5 shadow-[0_16px_36px_rgba(99,32,67,0.05)]">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">Cláusulas comerciais</p>
                              <p className="mt-2 text-lg font-semibold text-slate-900">Condições do contrato</p>
                              <p className="mt-1 text-sm text-slate-500">Defina a forma de pagamento e a entrega do material.</p>
                            </div>
                            <div className="rounded-full border border-rose-100 bg-white px-3 py-1 text-xs font-medium text-rose-600 shadow-sm">
                              Ajuste fino
                            </div>
                          </div>
                          <div className="grid gap-4 lg:grid-cols-2">
                            <div className="rounded-[24px] border border-rose-100/80 bg-white/95 p-4 shadow-[0_10px_24px_rgba(99,32,67,0.04)]">
                              <Label>Forma de pagamento</Label>
                              <Textarea
                                rows={4}
                                value={selectedContract?.contractPaymentMethod || ""}
                                onChange={(event) => updateRecordFields(selectedContract.id, { contractPaymentMethod: event.target.value })}
                                className="mt-3 min-h-[120px] rounded-[20px] border-rose-100 bg-[#fffdfd]"
                                placeholder="Ex.: 50% via PIX na assinatura e 50% na data do evento."
                              />
                            </div>
                            <div className="rounded-[24px] border border-rose-100/80 bg-white/95 p-4 shadow-[0_10px_24px_rgba(99,32,67,0.04)]">
                              <Label>Entrega do material</Label>
                              <Textarea
                                rows={4}
                                value={selectedContract?.contractDeliveryTerms || ""}
                                onChange={(event) => updateRecordFields(selectedContract.id, { contractDeliveryTerms: event.target.value })}
                                className="mt-3 min-h-[120px] rounded-[20px] border-rose-100 bg-[#fffdfd]"
                                placeholder="Ex.: Galeria online em até 15 dias úteis."
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                <div className="grid gap-6">
                  <Card className="studio-panel rounded-3xl border-0 bg-white/90 shadow-sm">
                    <CardHeader className="space-y-3">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">Redação base</p>
                          <CardTitle className="mt-2 text-lg">Modelo do contrato</CardTitle>
                        </div>
                        <div className="rounded-2xl border border-rose-100 bg-[#fff8fa] px-4 py-3 text-sm text-slate-600">
                          O texto pode usar variáveis automáticas do evento e do cliente.
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="grid gap-6 xl:grid-cols-[1.05fr,0.95fr]">
                      <div>
                        <Label>Texto base</Label>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-2xl border-rose-100"
                            onClick={() => updateAppState({ settings: { ...settings, contractTemplate: robustContractTemplate } })}
                          >
                            Restaurar modelo robusto
                          </Button>
                          {selectedContract ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="rounded-2xl border-rose-100"
                              onClick={() =>
                                updateAppState({
                                  settings: {
                                    ...settings,
                                    contractTemplate: getSuggestedContractTemplate(
                                      selectedContract.eventType || selectedContract.packageName,
                                    ),
                                  },
                                })
                              }
                            >
                              Reaplicar modelo do sistema
                            </Button>
                          ) : null}
                        </div>
                        <Textarea
                          rows={16}
                          value={settings.contractTemplate}
                          onChange={(event) => updateAppState({ settings: { ...settings, contractTemplate: event.target.value } })}
                          className="mt-2 min-h-[380px] rounded-[28px] border-rose-100 bg-white font-mono text-sm leading-6 shadow-inner"
                        />
                      </div>

                      <div className="space-y-4">
                        <div className="rounded-[24px] border border-rose-100/80 bg-white/95 p-4 shadow-[0_10px_24px_rgba(99,32,67,0.04)]">
                          <Label>Autorização de imagem</Label>
                          <Textarea
                            rows={5}
                            value={settings.contractImageAuthorization || ""}
                            onChange={(event) =>
                              updateAppState({ settings: { ...settings, contractImageAuthorization: event.target.value } })
                            }
                            className="mt-3 min-h-[120px] rounded-[20px] border-rose-100 bg-[#fffdfd]"
                            placeholder="Ex.: O contratante autoriza o uso das imagens para portfólio, redes sociais e materiais promocionais."
                          />
                        </div>

                        <details className="rounded-[24px] border border-rose-100 bg-[#fff8fa] px-4 py-3">
                          <summary className="cursor-pointer list-none text-sm font-medium text-rose-700">
                            Ver variáveis
                          </summary>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {[
                              "{{studioName}}",
                              "{{studioDocument}}",
                              "{{studioPhone}}",
                              "{{studioEmail}}",
                              "{{studioCity}}",
                              "{{clientName}}",
                              "{{clientCpf}}",
                              "{{clientEmail}}",
                              "{{clientPhone}}",
                              "{{clientAddress}}",
                              "{{eventType}}",
                              "{{eventDate}}",
                              "{{startTime}}",
                              "{{endTime}}",
                              "{{location}}",
                              "{{amount}}",
                              "{{amountPaid}}",
                              "{{balance}}",
                              "{{paymentTerms}}",
                              "{{contractPaymentMethod}}",
                              "{FORMA_PAGAMENTO_CONTRATO}",
                              "{{contractDeliveryTerms}}",
                              "{AUTORIZACAO_IMAGEM}",
                              "{DESCRICAO_SERVICO}",
                              "{ITENS_SERVICO_CONTRATADO}",
                              "{{notes}}",
                              "{{currentDate}}",
                              "{{contractCity}}",
                              "{{contractForum}}",
                              "{{packageName}}",
                            ].map((variable) => (
                              <span
                                key={variable}
                                className="rounded-full border border-rose-100 bg-white px-3 py-1 text-xs font-medium text-slate-600"
                              >
                                {variable}
                              </span>
                            ))}
                          </div>
                        </details>

                        <div className="rounded-[24px] border border-rose-100/80 bg-white/95 px-4 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.04)]">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">Assinatura da empresa</p>
                          <div className="mt-3 rounded-[20px] border border-dashed border-rose-200 bg-[#fffafb] px-4 py-5 text-center">
                            {settings.signatureDataUrl ? (
                              <img src={settings.signatureDataUrl} alt="Assinatura da empresa" className="mx-auto max-h-16 object-contain" />
                            ) : (
                              <p className="text-sm text-slate-500">Carregue uma assinatura PNG nas configurações para visualizar aqui.</p>
                            )}
                          </div>
                        </div>

                        <div>
                          <Label>Pré-visualização</Label>
                          <div className="mt-2 rounded-[30px] border border-rose-100 bg-gradient-to-b from-[#fff8fa] via-white to-[#fffafb] p-5 shadow-inner">
                            <div className="rounded-[26px] border border-rose-100/90 bg-white p-7 shadow-[0_24px_48px_rgba(99,32,67,0.10)]">
                              <div className="flex items-start justify-between gap-4 border-b border-rose-100 pb-5">
                                <div>
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">Prévia do documento</p>
                                  <p className="mt-2 text-2xl font-semibold text-slate-900">Contrato de prestação de serviços</p>
                                  <p className="mt-1 text-sm text-slate-500">
                                    Documento gerado com base no evento selecionado e nas cláusulas comerciais definidas ao lado.
                                  </p>
                                </div>
                                <div className="rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700">
                                  Rascunho
                                </div>
                              </div>

                              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                                <div className="rounded-[24px] border border-rose-100/80 bg-gradient-to-br from-[#fff9fb] to-white px-5 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-rose-400">Contratante</p>
                                  <p className="mt-3 text-base font-semibold text-slate-900">{selectedContract?.clientName || "Cliente não definido"}</p>
                                  <p className="mt-1 text-sm leading-6 text-slate-500">{selectedContract?.clientCpf || "CPF não informado"}</p>
                                </div>
                                <div className="rounded-[24px] border border-rose-100/80 bg-gradient-to-br from-[#fff9fb] to-white px-5 py-4 shadow-[0_10px_24px_rgba(99,32,67,0.05)]">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-rose-400">Serviço contratado</p>
                                  <p className="mt-3 text-base font-semibold text-slate-900">
                                    {selectedContract?.eventType || selectedContract?.packageName || "Serviço não definido"}
                                  </p>
                                  <p className="mt-1 text-sm leading-6 text-slate-500">
                                    {selectedContract?.eventDate ? formatDateBR(selectedContract.eventDate) : "Data não definida"}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-6 max-h-[460px] overflow-y-auto rounded-[24px] border border-rose-100/70 bg-[linear-gradient(180deg,#fffefe_0%,#fff9fb_100%)] px-8 py-8 shadow-inner">
                                {contractPreviewBlocks.length > 0 ? (
                                  <div className="mx-auto max-w-[620px] space-y-5">
                                    {contractPreviewBlocks.map((block, index) => {
                                      if (block.type === "title") {
                                        return (
                                          <div key={`${block.type}-${index}`} className="pb-2 text-center">
                                            <p className="font-serif text-[17px] font-medium uppercase tracking-[0.02em] text-slate-800">
                                              {block.text}
                                            </p>
                                          </div>
                                        );
                                      }

                                      if (block.type === "section") {
                                        return (
                                          <div key={`${block.type}-${index}`} className="pt-3">
                                            <p className="text-[15px] font-semibold uppercase tracking-[0.04em] text-slate-800">
                                              {block.text}
                                            </p>
                                          </div>
                                        );
                                      }

                                      if (block.type === "label") {
                                        return (
                                          <p key={`${block.type}-${index}`} className="pt-2 text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">
                                            {block.text}
                                          </p>
                                        );
                                      }

                                      if (block.type === "intro") {
                                        return (
                                          <p
                                            key={`${block.type}-${index}`}
                                            className="break-words font-serif text-[15px] font-normal leading-[2] text-slate-700"
                                          >
                                            {block.text}
                                          </p>
                                        );
                                      }

                                      if (block.type === "bullet") {
                                        return (
                                          <div key={`${block.type}-${index}`} className="flex gap-3 pl-1">
                                            <span className="pt-[10px] text-rose-300">•</span>
                                            <p className="font-serif text-[14px] font-normal leading-[1.95] text-slate-600">
                                              {block.text}
                                            </p>
                                          </div>
                                        );
                                      }

                                      return (
                                        <p
                                          key={`${block.type}-${index}`}
                                          className="break-words font-serif text-[14px] font-normal leading-[2.05] text-slate-600"
                                        >
                                          {block.text}
                                        </p>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="mx-auto max-w-[640px] font-serif text-[14px] leading-[2.05] text-slate-500">
                                    Defina um texto base de contrato nas configurações para visualizar aqui.
                                  </p>
                                )}
                              </div>

                              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                                <div className="rounded-[24px] border border-dashed border-rose-200 bg-[#fffafb] px-5 py-6 text-center">
                                  <div className="mx-auto h-px w-full max-w-[180px] bg-rose-200" />
                                  <p className="mt-3 text-sm font-medium text-slate-700">Assinatura do contratante</p>
                                </div>
                                <div className="rounded-[24px] border border-dashed border-rose-200 bg-[#fffafb] px-5 py-6 text-center">
                                  {settings.signatureDataUrl ? (
                                    <img src={settings.signatureDataUrl} alt="Assinatura do contratado" className="mx-auto mb-3 max-h-14 object-contain" />
                                  ) : null}
                                  <div className="mx-auto h-px w-full max-w-[180px] bg-rose-200" />
                                  <p className="mt-3 text-sm font-medium text-slate-700">Assinatura do contratado</p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="recibos" className="mt-6">
            <div className="grid gap-6 xl:grid-cols-[380px,1fr]">
              <Card className="studio-panel rounded-3xl border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Dados do recibo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {receiptRecords.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                      Nenhum pagamento lançado.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label>Selecionar pagamento</Label>
                        <Select value={selectedReceipt?.id || ""} onValueChange={setSelectedReceiptId}>
                          <SelectTrigger className="rounded-2xl"><SelectValue placeholder="Escolha um pagamento" /></SelectTrigger>
                          <SelectContent>
                            {receiptRecords.map((record) => (
                              <SelectItem key={record.id} value={record.id}>
                                {record.clientName || "Sem cliente"} - {formatCurrency(record.amountPaid || 0)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                        <p className="font-semibold text-slate-900">{selectedReceipt?.clientName || "-"}</p>
                        <div className="mt-3 space-y-2">
                          <p>Serviço: {selectedReceipt?.eventType || "-"}</p>
                          <p>Data do evento: {selectedReceipt?.eventDate ? formatDateBR(selectedReceipt.eventDate) : "-"}</p>
                          <p>Valor recebido: {formatCurrency(selectedReceipt?.amountPaid || 0)}</p>
                          <p>Saldo restante: {formatCurrency(selectedReceipt?.balance || 0)}</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Data do recebimento</Label>
                        <Input
                          type="date"
                          value={selectedReceipt?.receiptDate || ""}
                          onChange={(event) => updateRecordFields(selectedReceipt.id, { receiptDate: event.target.value })}
                          className="rounded-2xl"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Forma de pagamento</Label>
                        <Input
                          value={selectedReceipt?.receiptMethod || ""}
                          onChange={(event) => updateRecordFields(selectedReceipt.id, { receiptMethod: event.target.value })}
                          className="rounded-2xl"
                          placeholder="Ex.: PIX, dinheiro, cartão"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Referência / observação</Label>
                        <Textarea
                          rows={4}
                          value={selectedReceipt?.receiptReference || ""}
                          onChange={(event) => updateRecordFields(selectedReceipt.id, { receiptReference: event.target.value })}
                          className="rounded-2xl"
                          placeholder="Ex.: Entrada referente ao ensaio gestante."
                        />
                      </div>
                      <Button
                        className="rounded-2xl"
                        onClick={() => generateReceiptPDF(selectedReceipt, pdfSettings)}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Baixar recibo em PDF
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card className="studio-panel rounded-3xl border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Prévia do recibo</CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedReceipt ? (
                    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm leading-7 text-slate-700">
                      <p className="text-lg font-semibold text-slate-900">Recibo de pagamento</p>
                      <p className="mt-4">
                        Recebi de <strong>{selectedReceipt.clientName || "-"}</strong>, CPF <strong>{selectedReceipt.clientCpf || "-"}</strong>, o valor de <strong>{formatCurrency(selectedReceipt.amountPaid || 0)}</strong>, referente ao serviço <strong>{selectedReceipt.eventType || "-"}</strong>{selectedReceipt.eventDate ? ` previsto/realizado em ${formatDateBR(selectedReceipt.eventDate)}` : ""}.
                      </p>
                      <p className="mt-4">Data do recebimento: <strong>{selectedReceipt.receiptDate ? formatDateBR(selectedReceipt.receiptDate) : formatDateBR(getTodayLocalISO())}</strong></p>
                      <p>Forma de pagamento: <strong>{selectedReceipt.receiptMethod || "-"}</strong></p>
                      <p>Referência: <strong>{selectedReceipt.receiptReference || "-"}</strong></p>
                      <p className="mt-8">{settings.studioName}</p>
                      <p>CNPJ: {settings.studioDocument || "-"}</p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                      Assim que houver um pagamento registrado, a prévia aparecerá aqui.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="ajuda" className="mt-6">
            <HelpGuide />
          </TabsContent>

          <TabsContent value="configuracoes" className="mt-6">
            <Card className="studio-panel rounded-3xl border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Camera className="h-5 w-5" />
                  Configurações do estúdio
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Nome do estúdio</Label>
                    <Input value={settings.studioName} onChange={(event) => updateAppState({ settings: { ...settings, studioName: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>CNPJ</Label>
                    <Input value={settings.studioDocument} onChange={(event) => updateAppState({ settings: { ...settings, studioDocument: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone</Label>
                    <Input value={settings.studioPhone} onChange={(event) => updateAppState({ settings: { ...settings, studioPhone: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>E-mail</Label>
                    <Input value={settings.studioEmail} onChange={(event) => updateAppState({ settings: { ...settings, studioEmail: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Instagram</Label>
                    <Input value={settings.studioInstagram} onChange={(event) => updateAppState({ settings: { ...settings, studioInstagram: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Cidade</Label>
                    <Input value={settings.studioCity} onChange={(event) => updateAppState({ settings: { ...settings, studioCity: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
                    <Label>Chave Pix (para o sinal no link de aprovação)</Label>
                    <Input value={settings.pixKey || ""} onChange={(event) => updateAppState({ settings: { ...settings, pixKey: event.target.value } })} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" className="rounded-2xl bg-white" />
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={settings.pixName || ""} onChange={(event) => updateAppState({ settings: { ...settings, pixName: event.target.value } })} placeholder="Nome no Pix" className="rounded-2xl bg-white" />
                      <Input value={settings.pixCity || ""} onChange={(event) => updateAppState({ settings: { ...settings, pixCity: event.target.value } })} placeholder="Cidade no Pix" className="rounded-2xl bg-white" />
                    </div>
                    <p className="text-xs text-slate-500">Depois que o cliente aprova pelo link, aparece o Pix do sinal já com o valor. Vale para os links criados ou reenviados depois de preencher.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Logo</Label>
                    <label className="mt-2 flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      {settings.logoDataUrl ? (
                        <img src={settings.logoDataUrl} alt="Logo" className="max-h-24 object-contain" />
                      ) : (
                        <>
                          <ImageIcon className="mb-3 h-6 w-6" />
                          Clique para carregar sua logo
                        </>
                      )}
                      <input type="file" accept="image/png,image/jpeg,image/jpg,image/*" className="hidden" onChange={handleLogoUpload} />
                    </label>
                  </div>
                  <div className="space-y-2">
                    <Label>Assinatura da empresa</Label>
                    <label className="mt-2 flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      {settings.signatureDataUrl ? (
                        <img src={settings.signatureDataUrl} alt="Assinatura da empresa" className="max-h-24 object-contain" />
                      ) : (
                        <>
                          <ImageIcon className="mb-3 h-6 w-6" />
                          Carregue sua assinatura PNG sem fundo
                        </>
                      )}
                      <input type="file" accept="image/png,image/*" className="hidden" onChange={handleSignatureUpload} />
                    </label>
                    <p className="text-xs text-slate-500">
                      Use preferencialmente um arquivo PNG transparente para a assinatura ficar elegante no PDF.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Cor do sistema</Label>
                    <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {[
                        { value: "classico", label: "Clássico", swatch: "linear-gradient(135deg, #351523, #944563)" },
                        { value: "vinho", label: "Vinho", swatch: "linear-gradient(135deg, #361726, #9a4565)" },
                        { value: "terracota", label: "Terracota", swatch: "linear-gradient(135deg, #4d241d, #c76948)" },
                        { value: "esmeralda", label: "Esmeralda", swatch: "linear-gradient(135deg, #0f2f2c, #2f867f)" },
                        { value: "oceano", label: "Oceano", swatch: "linear-gradient(135deg, #152b3f, #3e88b4)" },
                        { value: "areia", label: "Areia", swatch: "linear-gradient(135deg, #5b4333, #c9a27f)" },
                      ].map((theme) => (
                        <button
                          key={theme.value}
                          type="button"
                          onClick={() => updateAppState({ settings: { ...settings, themeColor: theme.value } })}
                          className={`rounded-3xl border p-3 text-left transition hover:-translate-y-0.5 ${
                            (settings.themeColor || "classico") === theme.value
                              ? "border-slate-900 bg-slate-50 shadow-sm"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <span className="block h-12 rounded-2xl border border-white/30 shadow-inner" style={{ background: theme.swatch }} />
                          <span className="mt-3 block text-sm font-semibold text-slate-900">{theme.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Condição de pagamento</Label>
                    <Textarea rows={4} value={settings.paymentTerms} onChange={(event) => updateAppState({ settings: { ...settings, paymentTerms: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Assinatura / texto de contato</Label>
                    <Textarea rows={4} value={settings.emailSignature} onChange={(event) => updateAppState({ settings: { ...settings, emailSignature: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Rodapé do PDF</Label>
                    <Textarea rows={4} value={settings.pdfFooter} onChange={(event) => updateAppState({ settings: { ...settings, pdfFooter: event.target.value } })} className="rounded-2xl" />
                  </div>
                  <div className="space-y-2">
                    <Label>Validade do orçamento (dias)</Label>
                    <Input type="number" min="1" value={settings.budgetValidityDays} onChange={(event) => updateAppState({ settings: { ...settings, budgetValidityDays: Number(event.target.value || 7) } })} className="rounded-2xl" />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Cidade do contrato</Label>
                      <Input value={settings.contractCity} onChange={(event) => updateAppState({ settings: { ...settings, contractCity: event.target.value } })} className="rounded-2xl" />
                    </div>
                    <div className="space-y-2">
                      <Label>Foro</Label>
                      <Input value={settings.contractForum} onChange={(event) => updateAppState({ settings: { ...settings, contractForum: event.target.value } })} className="rounded-2xl" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <Label>Texto base do contrato</Label>
                        <p className="mt-1 text-sm text-slate-500">
                          Esse texto alimenta a aba `Contratos` e o PDF final com substituição automática das variáveis.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-2xl"
                        onClick={() => updateAppState({ settings: { ...settings, contractTemplate: defaultSettings.contractTemplate } })}
                      >
                        Restaurar modelo
                      </Button>
                    </div>
                    <Textarea
                      rows={12}
                      value={settings.contractTemplate}
                      onChange={(event) => updateAppState({ settings: { ...settings, contractTemplate: event.target.value } })}
                      className="rounded-2xl font-mono text-sm leading-6"
                    />
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-900">Prévia da assinatura</p>
                    <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                      {buildEmailTemplate(
                        {
                          clientName: "Cliente Exemplo",
                          eventType: services[0]?.name || "Ensaio",
                          eventDate: getTodayLocalISO(),
                          startTime: "15:00",
                          location: "Estúdio",
                        },
                        settings,
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Dias antes para lembrete</Label>
                    <Input type="number" min="0" value={settings.reminderDaysBefore} onChange={(event) => updateAppState({ settings: { ...settings, reminderDaysBefore: Number(event.target.value || 0) } })} className="rounded-2xl" />
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border p-4">
                    <Checkbox checked={settings.reminderSameDay} onCheckedChange={(checked) => updateAppState({ settings: { ...settings, reminderSameDay: Boolean(checked) } })} />
                    <Label>Enviar lembrete também no dia do evento</Label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {referralLinkFor ? <ReferralLinkDialog client={referralLinkFor} onClose={() => setReferralLinkFor(null)} /> : null}
      {paymentLinkFor ? <PaymentLinkDialog record={paymentLinkFor} onClose={() => setPaymentLinkFor(null)} onSaveContact={saveContactFromPaymentLink} /> : null}

      {monthlyLink ? (
        <MonthlyLinkDialog
          record={appState.events.find((item) => item.id === monthlyLink.id) || { id: monthlyLink.id }}
          token={monthlyLink.token}
          onClose={() => setMonthlyLink(null)}
        />
      ) : null}

      <EventModal
        allEvents={onlyEvents}
        open={isEventModalOpen}
        onOpenChange={setIsEventModalOpen}
        form={form}
        setForm={setForm}
        clients={clients}
        matchedClient={matchedFormClient}
        services={services}
        currentStatusOptions={currentStatusOptions}
        paymentOptions={PAYMENT_OPTIONS}
        formItemsTotal={formItemsTotal}
        displayFormTotal={displayFormTotal}
        onApplyClient={applyClientToEvent}
        onApplyService={applyServiceToEvent}
        onChoosePackage={choosePackage}
        onUpdatePackage={updatePackageOption}
        onAddEmptyItem={addEmptyItem}
        onAddServiceItem={addServiceItem}
        onUpdateItem={updateItem}
        onRemoveItem={removeItem}
        onDuplicateItem={duplicateItem}
        onSave={saveEvent}
        onCancel={() => {
          setIsEventModalOpen(false);
          resetEventForm();
        }}
      />

      <ClientModal
        open={isClientModalOpen}
        onOpenChange={setIsClientModalOpen}
        clientForm={clientForm}
        setClientForm={setClientForm}
        onSave={saveClient}
        onCancel={() => {
          setIsClientModalOpen(false);
          resetClientForm();
        }}
      />

      <ServiceModal
        open={isServiceModalOpen}
        onOpenChange={setIsServiceModalOpen}
        serviceForm={serviceForm}
        setServiceForm={setServiceForm}
        onSave={saveService}
        onCancel={() => {
          setIsServiceModalOpen(false);
          resetServiceForm();
        }}
      />
    </div>
  );
}
