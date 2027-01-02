import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Building2,
  MapPin,
  Search,
  Grid2X2,
  Landmark,
  PaintRoller,
  Shirt,
  CakeSlice,
  Sun,
  Moon,
  Plus,
  Minus,
  RotateCcw,
  RotateCw,
  LocateFixed,
  ChevronsRight,
  ExternalLink,
  X,
  Map,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  ChevronRight,
  MessageCircle,
  Compass,
  Play,
  Pause,
  Check,
  Info,
  Plane,
  TrainFront,
  Car,
  Globe2,
  Droplets,
  Hospital,
  CarTaxiFront,
  Share2,
  Ambulance,
  Shield,
  Flame,
  Phone,
} from "lucide-react";
import {
  companies,
  commercialCompanies,
  publicServices,
  taxis,
  config,
  sectors,
  contact,
  vacantPlots,
  logoUrl,
  companyContact,
  taxiContact,
  type Plot,
  type Sector,
  type Company,
  type Taxi,
} from "./data";
import { isPublicService } from "./city-config";
import {
  emergencyVehicles,
  emergencyPhoneHref,
  emergencyContactsFor,
  PUBLIC_SECTOR,
  isEmergencyVehicle,
  type EmergencyVehicle,
} from "./emergency";
import type { CityAPI, CityDiagnostics } from "./city";
import {
  track,
  initAnalytics,
  getConsent,
  analyticsAvailable,
  setConsent,
} from "./analytics";
import { entityPath, entityUrl, sharedEntity } from "./seo-policy";
import { Privacy } from "./privacy";
import { TourGuide } from "./tour-guide";
import { tourGuideKey, shouldShowTourGuide } from "./tour-guide-policy";
import { LotOffer } from "./lot-offer";
import { HealthPanel } from "./health-panel";
import { EmergencyCall, EmergencyContacts } from "./emergency-contacts";
import {
  isNightAt,
  NAVIGATION_IDLE_MS,
  toggleSector,
  sectorIncludes,
  showCompactPin,
  allowMobileNames,
  mapMarkerTransform,
} from "./experience-policy";
import "./style.css";
const icons: Record<string, typeof Landmark> = {
  contabilidade: Landmark,
  construcao: PaintRoller,
  vestuario: Shirt,
  alimentacao: CakeSlice,
  "utilidade-publica": Landmark,
  taxis: CarTaxiFront,
};
const iconFor = (s: string) => icons[s] || Building2;
const establishmentIcon = (c: Company) =>
  c.model === "hospital"
    ? Hospital
    : c.model === "waterworks"
      ? Droplets
      : c.model === "cityhall"
        ? Landmark
        : iconFor(c.sector);
// The dedicated public-services directory is not duplicated in the commercial filters.
const orderedSectors = sectors.filter(
  (s) =>
    s.id !== "utilidade-publica" &&
    commercialCompanies.some((c) => c.sector === s.id),
);
const emergencyIcon = (e: EmergencyVehicle) =>
  e.kind === "ambulance" ? Ambulance : e.kind === "police" ? Shield : Flame;
const taxiSector = { id: "taxis", name: "Táxis", color: "#e3ba59" };
const directorySectors = [
  ...orderedSectors,
  ...(taxis.length ? [taxiSector] : []),
];
const expressPreview =
  __EXPRESS_LOCAL__ &&
  import.meta.env.DEV &&
  ["127.0.0.1", "localhost", "[::1]"].includes(window.location.hostname);
const NetworkMap = React.lazy(() => import("./dev/city-network-map"));
const diagnosticMode = new URLSearchParams(window.location.search).has(
  "diagnostico",
);
const initialEntity = sharedEntity(new URL(window.location.href), companies);
const initialEntrySource = "shared_link";
const mobileQuery = "(max-width: 760px)";
initAnalytics();
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
function App() {
  const [sector, setSector] = useState<Sector | "all">("all"),
    [query, setQuery] = useState(""),
    [night, setNight] = useState(() => isNightAt(new Date())),
    [selected, setSelected] = useState<Company | null>(initialEntity),
    [selectedPlot, setSelectedPlot] = useState<Plot | null>(null),
    [selectedTaxi, setSelectedTaxi] = useState<Taxi | null>(null),
    [selectedEmergency, setSelectedEmergency] =
      useState<EmergencyVehicle | null>(null),
    [closed, setClosed] = useState(false),
    [fallback, setFallback] = useState(false),
    [loading, setLoading] = useState(true),
    [privacyOpen, setPrivacyOpen] = useState(false),
    [privacyChoice, setPrivacyChoice] = useState(getConsent),
    [tourGuideSeen, setTourGuideSeen] = useState(() => {
      try {
        return localStorage.getItem(tourGuideKey) === "seen";
      } catch {
        return false;
      }
    }),
    [diagnostics, setDiagnostics] = useState<CityDiagnostics | null>(null),
    [visited, setVisited] = useState<string[]>(() => {
      try {
        return (
          JSON.parse(localStorage.getItem("md-visited") || "[]") as string[]
        ).filter((id) => commercialCompanies.some((c) => c.id === id));
      } catch {
        return [];
      }
    }),
    [tour, setTour] = useState(false),
    [flying, setFlying] = useState(false),
    [expressRunning, setExpressRunning] = useState(false),
    [networkOpen, setNetworkOpen] = useState(false),
    [networkOpening, setNetworkOpening] = useState(false),
    [mobileMenu, setMobileMenu] = useState(false),
    [showLots, setShowLots] = useState(false),
    [sectorsOpen, setSectorsOpen] = useState(false),
    [controlsVisible, setControlsVisible] = useState(true),
    [isMobileViewport, setIsMobileViewport] = useState(
      () => matchMedia(mobileQuery).matches,
    ),
    [shareStatus, setShareStatus] = useState("");
  const publicOpen = sector === PUBLIC_SECTOR;
  const sharedEntryTracked = useRef(false);
  const sidebarMenuButton = useRef<HTMLButtonElement>(null);
  const catalogCloseButton = useRef<HTMLButtonElement>(null);
  const tourButton = useRef<HTMLButtonElement>(null);
  const networkTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      if (networkTimer.current !== undefined)
        window.clearTimeout(networkTimer.current);
    },
    [],
  );
  function dismissTourGuide() {
    setTourGuideSeen(true);
    try {
      localStorage.setItem(tourGuideKey, "seen");
    } catch {}
  }
  const tourGuideVisible = shouldShowTourGuide({
    seen: tourGuideSeen,
    ready: !loading && !fallback && commercialCompanies.length > 0,
    pendingPrivacy:
      privacyOpen || (analyticsAvailable && privacyChoice === "unset"),
    busy: !!(
      initialEntity ||
      selected ||
      selectedPlot ||
      selectedTaxi ||
      selectedEmergency ||
      mobileMenu ||
      networkOpen ||
      networkOpening ||
      tour
    ),
  });
  function choosePrivacy(value: "granted" | "denied") {
    setConsent(value);
    setPrivacyChoice(value);
    if (value === "granted") measureSharedEntry();
    setPrivacyOpen(false);
  }
  useEffect(() => {
    const media = matchMedia(mobileQuery);
    const onChange = () => setIsMobileViewport(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    if (mobileMenu && isMobileViewport) catalogCloseButton.current?.focus();
  }, [mobileMenu, isMobileViewport]);
  useEffect(() => setShareStatus(""), [selected?.id]);
  const catalogHidden = isMobileViewport ? !mobileMenu : closed;
  function measureSharedEntry() {
    if (
      !initialEntity ||
      selected?.id !== initialEntity.id ||
      sharedEntryTracked.current ||
      getConsent() !== "granted"
    )
      return;
    sharedEntryTracked.current = true;
    if (isPublicService(initialEntity))
      track("public_service_view", {
        service_id: initialEntity.id,
        selection_source: initialEntrySource,
      });
    else
      track("company_view", {
        company_id: initialEntity.id,
        sector_id: initialEntity.sector,
        selection_source: initialEntrySource,
      });
  }
  useEffect(() => {
    if (initialEntity && !isPublicService(initialEntity))
      setVisited((v) =>
        v.includes(initialEntity.id) ? v : [...v, initialEntity.id],
      );
    measureSharedEntry();
  }, []);
  function catalogHref(company: Company) {
    return import.meta.env.DEV
      ? "./?empresa=" + encodeURIComponent(company.id)
      : entityPath(company);
  }
  async function shareEntity(company: Company) {
    const url = entityUrl(company);
    try {
      if (navigator.share) {
        await navigator.share({
          title: company.name + " | Marcelândia Digital",
          text:
            "Conheça " + company.name + " na cidade virtual de Marcelândia.",
          url,
        });
        setShareStatus("Link compartilhado.");
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("Link copiado!");
    } catch {
      // A selectable URL keeps sharing possible when clipboard access is blocked.
      setShareStatus(url);
    }
  }
  const stage = useRef<HTMLDivElement>(null),
    navigation = useRef<HTMLDivElement>(null),
    api = useRef<CityAPI | null>(null),
    labels = useRef<Record<string, HTMLButtonElement | null>>({}),
    pins = useRef<Record<string, HTMLButtonElement | null>>({}),
    pickRef = useRef<(id: string) => void>(() => {});
  const tourIndex = useRef(0);
  const manualTheme = useRef(false);
  const navigationVisible = useRef(true);
  const lastNavigationActivity = useRef(performance.now());
  function setNavigationVisible(value: boolean) {
    if (navigationVisible.current === value) return;
    navigationVisible.current = value;
    setControlsVisible(value);
  }
  function wakeNavigation() {
    lastNavigationActivity.current = performance.now();
    setNavigationVisible(true);
  }
  function toggleNavigation() {
    lastNavigationActivity.current = performance.now();
    setNavigationVisible(!navigationVisible.current);
  }
  useEffect(() => {
    if (loading || fallback || !controlsVisible) return;
    lastNavigationActivity.current = performance.now();
    let timeout = 0;
    const check = () => {
      const remaining =
        NAVIGATION_IDLE_MS -
        (performance.now() - lastNavigationActivity.current);
      const nav = navigation.current;
      const engaged =
        nav?.querySelector(":focus-visible") ||
        (matchMedia("(hover: hover) and (pointer: fine)").matches &&
          nav?.matches(":hover"));
      if (remaining > 0 || engaged) {
        timeout = window.setTimeout(check, Math.max(300, remaining));
        return;
      }
      setNavigationVisible(false);
    };
    timeout = window.setTimeout(check, NAVIGATION_IDLE_MS);
    return () => window.clearTimeout(timeout);
  }, [loading, fallback, controlsVisible]);
  const latest = useRef({
    night,
    sector,
    filteredIds: [...companies, ...taxis, ...emergencyVehicles].map(
      (c) => c.id,
    ),
    selectedId: null as string | null,
  });
  const startTime = useRef(performance.now());
  const normalizedQuery = normalize(query);
  const matchesQuery = (c: Company) =>
    normalize(c.name + " " + c.subtitle).includes(normalizedQuery);
  const filteredCommercial = commercialCompanies.filter(
      (c) => sectorIncludes(sector, c.sector) && matchesQuery(c),
    ),
    matchingPublic = publicServices.filter(matchesQuery),
    filteredPublic = matchingPublic.filter((c) =>
      sectorIncludes(sector, c.sector, true),
    ),
    filtered = [...filteredCommercial, ...filteredPublic];
  const filteredTaxis = taxis.filter(
    (t) =>
      sectorIncludes(sector, "taxis") &&
      normalize(
        [t.name, "táxi transporte", t.subtitle, t.description]
          .filter(Boolean)
          .join(" "),
      ).includes(normalizedQuery),
  );
  const matchingEmergency = emergencyVehicles.filter((e) =>
    normalize([e.name, e.subtitle, e.description, e.phone].join(" ")).includes(
      normalizedQuery,
    ),
  );
  const filteredEmergency = matchingEmergency.filter(() =>
    sectorIncludes(sector, PUBLIC_SECTOR, true),
  );
  const filteredIds = [...filtered, ...filteredTaxis, ...filteredEmergency].map(
    (c) => c.id,
  );
  latest.current = {
    night,
    sector,
    filteredIds,
    selectedId:
      selected?.id ||
      selectedPlot?.id ||
      selectedTaxi?.id ||
      selectedEmergency?.id ||
      null,
  };
  function pick(id: string, source: "map" | "catalog" | "tour" = "map") {
    if (id === "network-exit-dev") {
      openNetwork();
      return;
    }
    const c = companies.find((c) => c.id === id),
      p = vacantPlots.find((p) => p.id === id),
      t = taxis.find((t) => t.id === id),
      e = emergencyVehicles.find((e) => e.id === id);
    if (!c && !p && !t && !e) return;
    if (p && latest.current.sector === PUBLIC_SECTOR) return;
    if (
      source === "map" &&
      ((p && latest.current.sector === PUBLIC_SECTOR) ||
        (!p && !latest.current.filteredIds.includes(id)))
    )
      return;
    setSelected(c || null);
    setSelectedPlot(p || null);
    setSelectedTaxi(t || null);
    setSelectedEmergency(e || null);
    if (e) setTour(false);
    api.current?.select(id);
    api.current?.focus(id);
    if (c) {
      if (isPublicService(c)) {
        setTour(false);
        track("public_service_view", {
          service_id: c.id,
          selection_source: source,
        });
      } else {
        setVisited((v) => (v.includes(id) ? v : [...v, id]));
        track("company_view", {
          company_id: c.id,
          sector_id: c.sector,
          selection_source: source,
        });
      }
    }
    if (t) {
      setTour(false);
      track("taxi_view", { taxi_id: t.id, selection_source: source });
    }
    if (p) {
      setTour(false);
      track("lot_view", {
        lot_code: p.code,
        lot_tier: p.tier,
        selection_source: source,
      });
    }
    setMobileMenu(false);
  }
  pickRef.current = pick;
  useEffect(() => {
    let cancelled = false;
    let interval: number | undefined;
    const node = stage.current;
    if (!node) return;
    // React shell and catalog render first; defer the 3D module to a separate request/chunk.
    const launch = () =>
      Promise.all([
        import("./city"),
        __EXPRESS_LOCAL__ && import.meta.env.DEV && expressPreview
          ? import("./dev/express-train")
          : Promise.resolve(null),
        import("./dev/city-network-sign"),
      ])
        .then(([{ mountCity }, expressModule, networkModule]) => {
          if (cancelled) return;
          api.current = mountCity(
            node,
            (id) => pickRef.current(id),
            (positions) => {
              const compactMobile =
                node.clientWidth < 760 ||
                matchMedia("(pointer: coarse)").matches;
              const entries = Object.entries(positions);
              const visibleBuildings = entries.filter(([id, p]) => {
                const label = labels.current[id];
                return (
                  !id.startsWith("plot-") &&
                  !id.startsWith("taxi-") &&
                  !isEmergencyVehicle(id) &&
                  id !== "network-exit-dev" &&
                  p.visible &&
                  label &&
                  !label.disabled
                );
              }).length;
              const allowNames = allowMobileNames(
                compactMobile,
                visibleBuildings,
              );
              // Projected anchors are stable: no collision offsets or menu-driven reflow.
              for (const [id, p] of entries) {
                const label = labels.current[id],
                  pin = pins.current[id];
                const showName =
                  p.visible &&
                  p.showName &&
                  !!label &&
                  !label.disabled &&
                  (id.startsWith("plot-") ||
                    id.startsWith("taxi-") ||
                    id === "network-exit-dev" ||
                    allowNames);
                const showPin =
                  !showName &&
                  p.visible &&
                  p.showPin &&
                  !!pin &&
                  !pin.disabled &&
                  (id === "network-exit-dev" ||
                    showCompactPin(
                      id,
                      latest.current.sector,
                      !pin.disabled,
                      compactMobile,
                    ));
                for (const [button, visible] of [
                  [label, showName],
                  [pin, showPin],
                ] as const) {
                  if (!button) continue;
                  if (visible) button.style.transform = mapMarkerTransform(p);
                  button.style.visibility = visible ? "visible" : "hidden";
                }
              }
            },
            setFlying,
            expressModule?.createExpressRailway,
            setExpressRunning,
            networkModule?.createNetworkSign,
          );
          api.current.setNight(latest.current.night);
          api.current.filter(latest.current.filteredIds);
          if (latest.current.selectedId) {
            api.current.select(latest.current.selectedId);
            api.current.focus(latest.current.selectedId);
          }
          setLoading(false);
          const engine = api.current.diagnostics().renderer;
          track("city_ready", {
            renderer: engine,
            load_ms: performance.now() - startTime.current,
          });
          if (diagnosticMode) {
            setDiagnostics(api.current.diagnostics());
            interval = window.setInterval(() => {
              if (api.current) setDiagnostics(api.current.diagnostics());
            }, 1000);
          }
        })
        .catch((e) => {
          if (!cancelled) {
            console.error(e);
            setLoading(false);
            setFallback(true);
          }
        });
    let task: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      task = window.setTimeout(launch, 0);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (task !== undefined) window.clearTimeout(task);
      if (interval !== undefined) clearInterval(interval);
      api.current?.dispose();
      api.current = null;
    };
  }, []);
  useEffect(() => {
    api.current?.setNight(night);
  }, [night]);
  useEffect(() => {
    const sync = () => {
      if (!manualTheme.current) setNight(isNightAt(new Date()));
    };
    sync();
    const interval = window.setInterval(sync, 60000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  function chooseNight(value: boolean) {
    manualTheme.current = true;
    setNight(value);
  }
  useEffect(() => {
    api.current?.filter(filteredIds);
    if (selected && !filteredIds.includes(selected.id)) {
      setSelected(null);
      api.current?.select(null);
    }
    if (selectedTaxi && !filteredIds.includes(selectedTaxi.id)) {
      setSelectedTaxi(null);
      api.current?.select(null);
    }
    if (selectedEmergency && !filteredIds.includes(selectedEmergency.id)) {
      setSelectedEmergency(null);
      api.current?.select(null);
    }
  }, [sector, query]);
  useEffect(() => {
    api.current?.refreshLabels();
  }, [
    controlsVisible,
    sector,
    query,
    selected,
    selectedPlot,
    selectedTaxi,
    selectedEmergency,
    privacyOpen,
    flying,
    expressRunning,
    closed,
    mobileMenu,
    loading,
    fallback,
  ]);
  useEffect(() => {
    try {
      localStorage.setItem("md-visited", JSON.stringify(visited));
    } catch {}
  }, [visited]);
  useEffect(() => {
    if (!tour || !commercialCompanies.length) return;
    const go = () => {
      setSector("all");
      setQuery("");
      pick(
        commercialCompanies[tourIndex.current % commercialCompanies.length].id,
        "tour",
      );
      tourIndex.current++;
    };
    go();
    const t = setInterval(go, 4700);
    return () => clearInterval(t);
  }, [tour]);
  function reset() {
    if (sharedEntity(new URL(window.location.href), companies)) {
      const root = new URL("./", document.baseURI);
      const current = new URL(window.location.href);
      for (const [key, value] of current.searchParams)
        if (key.startsWith("utm_")) root.searchParams.set(key, value);
      window.history.replaceState(null, "", root);
      document.title =
        "Marcelândia Digital | Empresas e serviços de Marcelândia, MT";
    }
    setTour(false);
    setSelected(null);
    setSelectedPlot(null);
    setSelectedTaxi(null);
    setSelectedEmergency(null);
    api.current?.select(null);
    api.current?.reset();
  }
  function toggleTour() {
    if (!commercialCompanies.length) return;
    dismissTourGuide();
    if (tour) setTour(false);
    else {
      track("tour_start");
      tourIndex.current = 0;
      setTour(true);
    }
  }
  function launchFlight() {
    const result = api.current?.requestFlight();
    if (!result || result === "unavailable") return;
    reset();
    setFlying(true);
    track("airplane_request", { request_result: result });
  }
  function openNetwork() {
    if (
      loading ||
      networkOpen ||
      networkOpening ||
      networkTimer.current !== undefined
    )
      return;
    reset();
    setMobileMenu(false);
    api.current?.focus("network-exit-dev");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setNetworkOpen(true);
      return;
    }
    setNetworkOpening(true);
    networkTimer.current = window.setTimeout(() => {
      networkTimer.current = undefined;
      setNetworkOpening(false);
      setNetworkOpen(true);
    }, 620);
  }
  function closeNetwork() {
    if (networkTimer.current !== undefined)
      window.clearTimeout(networkTimer.current);
    networkTimer.current = undefined;
    setNetworkOpen(false);
    setNetworkOpening(false);
    api.current?.setViewCovered(false);
    api.current?.reset();
    api.current?.refreshLabels();
  }
  useEffect(() => {
    api.current?.setViewCovered(networkOpen);
  }, [networkOpen]);
  function launchExpress() {
    if (api.current?.requestExpress?.() === "started") setExpressRunning(true);
  }
  function selectSector(s: Sector | "all") {
    const next = toggleSector(sector, s);
    track("sector_filter", { sector_id: next });
    setSector(next);
    setTour(false);
    setSelected(null);
    setSelectedPlot(null);
    setSelectedTaxi(null);
    setSelectedEmergency(null);
    api.current?.select(null);
    api.current?.reset();
  }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Native dialogs handle Escape without resetting the selected service.
        if (document.querySelector("dialog[open]")) return;
        if (networkOpening || networkOpen) closeNetwork();
        else if (privacyOpen) setPrivacyOpen(false);
        else if (mobileMenu) setMobileMenu(false);
        else reset();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [privacyOpen, mobileMenu, networkOpening, networkOpen]);
  const emergencyRow = (e: EmergencyVehicle) => {
    const Icon = emergencyIcon(e);
    return (
      <button
        key={e.id}
        type="button"
        className={
          "company-row " +
          (selectedEmergency?.id === e.id ? "company-active" : "")
        }
        onClick={() => pick(e.id, "catalog")}
        aria-label={e.name + ", emergência " + e.phone}
      >
        <span
          className="company-icon"
          style={{ backgroundColor: e.color, color: "#fff" }}
        >
          <Icon size={18} />
        </span>
        <span className="company-copy">
          <strong>{e.name}</strong>
          <small>Ligue {e.phone}</small>
        </span>
        <ChevronRight size={16} className="muted" />
      </button>
    );
  };
  const taxiRow = (t: Taxi) => (
    <button
      key={t.id}
      className={
        "company-row taxi-row " +
        (selectedTaxi?.id === t.id ? "company-active" : "")
      }
      onClick={() => pick(t.id, "catalog")}
    >
      <span className="company-icon taxi-icon">
        <CarTaxiFront size={17} />
      </span>
      <span className="company-copy">
        <strong>{t.name}</strong>
        <small>{t.subtitle || "Taxista · WhatsApp"}</small>
      </span>
      <ChevronRight size={16} className="muted" />
    </button>
  );
  const companyRow = (c: Company) => {
    const Icon = establishmentIcon(c);
    return (
      <a
        key={c.id}
        href={catalogHref(c)}
        className={
          "company-row " + (selected?.id === c.id ? "company-active" : "")
        }
        onClick={(event) => {
          if (
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          )
            return;
          event.preventDefault();
          setTour(false);
          pick(c.id, "catalog");
        }}
      >
        <span
          className="company-icon"
          style={{ "--brand": c.color } as React.CSSProperties}
        >
          <Icon size={17} />
        </span>
        <span className="company-copy">
          <strong>{c.name}</strong>
          <small>{c.subtitle}</small>
        </span>
        {visited.includes(c.id) ? (
          <Check size={15} className="visited-check" />
        ) : (
          <ChevronRight size={16} className="muted" />
        )}
      </a>
    );
  };
  return (
    <div
      className={
        "app " + (night ? "night" : "") + (closed ? " sidebar-closed" : "")
      }
    >
      <div className="workspace">
        <aside
          id="city-catalog"
          aria-label="Catálogo local"
          inert={catalogHidden}
          className={"sidebar " + (mobileMenu ? "mobile-open" : "")}
        >
          <div className="sidebar-inner">
            <a
              className="brand sidebar-brand"
              href="./"
              aria-label="Marcelândia Digital, início"
            >
              <img
                className="municipal-emblem"
                src={
                  import.meta.env.BASE_URL + "brands/brasao-marcelandia.webp"
                }
                alt="Brasão de Marcelândia"
                width={42}
                height={42}
              />
              <div>
                <strong>
                  marcelândia<span> digital</span>
                </strong>
                <small>CIDADE INTERATIVA</small>
              </div>
            </a>
            <div className="side-heading">
              <div>
                <p className="kicker">EXPLORE A CIDADE</p>
                <h2>Catálogo local</h2>
              </div>
              <button
                className="icon-btn side-close"
                aria-label="Recolher catálogo"
                onClick={() => {
                  setClosed(true);
                  setMobileMenu(false);
                }}
              >
                <PanelLeftClose size={19} />
              </button>
              <button
                className="icon-btn mobile-close"
                ref={catalogCloseButton}
                aria-label="Fechar catálogo"
                onClick={() => {
                  setMobileMenu(false);
                  sidebarMenuButton.current?.focus();
                }}
              >
                <X size={19} />
              </button>
            </div>
            <label className="search">
              <Search size={18} />
              <input
                aria-label="Buscar empresa ou serviço"
                placeholder="Buscar empresa ou serviço..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setTour(false);
                  const q = normalize(e.target.value).trim();
                  if (
                    q &&
                    sector === "all" &&
                    (publicServices.some((c) =>
                      normalize(c.name + " " + c.subtitle).includes(q),
                    ) ||
                      emergencyVehicles.some((e) =>
                        normalize(
                          e.name + " " + e.subtitle + " " + e.phone,
                        ).includes(q),
                      )) &&
                    !commercialCompanies.some((c) =>
                      normalize(c.name + " " + c.subtitle).includes(q),
                    ) &&
                    !taxis.some((t) =>
                      normalize(t.name + " " + t.subtitle).includes(q),
                    )
                  )
                    setSector(PUBLIC_SECTOR);
                }}
              />
              {query && (
                <button
                  onClick={() => {
                    setQuery("");
                    if (publicOpen) selectSector("all");
                  }}
                  aria-label="Limpar busca"
                >
                  <X size={16} />
                </button>
              )}
            </label>
            {publicServices.length > 0 && (
              <section
                className={
                  "directory public-directory " +
                  (publicOpen ? "public-open" : "")
                }
              >
                <button
                  className="public-toggle"
                  type="button"
                  aria-expanded={publicOpen}
                  aria-controls="public-services-list"
                  onClick={() => selectSector(PUBLIC_SECTOR)}
                >
                  <Landmark size={17} />
                  <strong>Utilidade pública</strong>
                  <span>{matchingPublic.length}</span>
                  <ChevronRight className="public-chevron" size={16} />
                </button>
                <div id="public-services-list" hidden={!publicOpen}>
                  {filteredPublic.map(companyRow)}
                  {filteredEmergency.length > 0 && (
                    <div className="emergency-directory">
                      <h3>Emergências</h3>
                      {filteredEmergency.map(emergencyRow)}
                    </div>
                  )}
                  {!filteredPublic.length && !filteredEmergency.length && (
                    <p className="public-empty">Nenhum serviço encontrado.</p>
                  )}
                </div>
              </section>
            )}
            <section
              className={
                "filters sector-directory " +
                (sectorsOpen ? "sectors-open" : "")
              }
            >
              <button
                className="sector-toggle"
                type="button"
                aria-expanded={sectorsOpen}
                aria-controls="commercial-sector-list"
                onClick={() => setSectorsOpen((v) => !v)}
              >
                <Grid2X2 size={17} />
                <strong>Setores</strong>
                <span className="sector-current">
                  {publicOpen
                    ? "Utilidade pública"
                    : sector === "all"
                      ? "Todos"
                      : directorySectors.find((s) => s.id === sector)?.name}
                </span>
                <ChevronRight className="sector-chevron" size={16} />
              </button>
              <div
                id="commercial-sector-list"
                className="sector-list"
                hidden={!sectorsOpen}
              >
                <button
                  className={
                    "filter " + (sector === "all" ? "filter-active" : "")
                  }
                  onClick={() => selectSector("all")}
                  aria-pressed={sector === "all"}
                >
                  <Grid2X2 size={17} />
                  <span>Todos os setores</span>
                  <b>{commercialCompanies.length + taxis.length}</b>
                </button>
                {directorySectors.map((s) => {
                  const I = iconFor(s.id);
                  return (
                    <button
                      key={s.id}
                      className={
                        "filter " + (sector === s.id ? "filter-active" : "")
                      }
                      onClick={() => selectSector(s.id)}
                      aria-pressed={sector === s.id}
                    >
                      <I size={17} style={{ color: s.color }} />
                      <span>{s.name}</span>
                      <b>
                        {s.id === "taxis"
                          ? taxis.length
                          : commercialCompanies.filter((c) => c.sector === s.id)
                              .length}
                      </b>
                    </button>
                  );
                })}
              </div>
            </section>
            {sector !== "taxis" && !publicOpen && (
              <section className="directory">
                <div className="section-heading">
                  <h2>Empresas locais</h2>
                  <span>
                    {filteredCommercial.length}{" "}
                    {filteredCommercial.length === 1 ? "empresa" : "empresas"}
                  </span>
                </div>
                {filteredCommercial.map(companyRow)}
                {!filteredCommercial.length &&
                  !(sector === "all" && filteredTaxis.length) && (
                    <div className="empty">
                      <Search size={22} />
                      <p>Nenhuma empresa encontrada.</p>
                      <button
                        onClick={() => {
                          setQuery("");
                          selectSector("all");
                        }}
                      >
                        Limpar filtros
                      </button>
                    </div>
                  )}
              </section>
            )}
            {(sector === "all" || sector === "taxis") && taxis.length > 0 && (
              <section className="directory taxi-directory">
                <div className="section-heading">
                  <h2>Táxis</h2>
                  <span>
                    {filteredTaxis.length}{" "}
                    {filteredTaxis.length === 1 ? "taxista" : "taxistas"}
                  </span>
                </div>
                {filteredTaxis.map(taxiRow)}
                {!filteredTaxis.length && sector === "taxis" && (
                  <p className="public-empty">Nenhum taxista encontrado.</p>
                )}
              </section>
            )}
            <div className="lot-directory" hidden={publicOpen}>
              <button
                className="lot-overview"
                aria-expanded={showLots}
                onClick={() => setShowLots((v) => !v)}
              >
                <span className="lot-overview-icon">
                  <Plus size={18} />
                </span>
                <span>
                  <strong>{vacantPlots.length} lotes disponíveis</strong>
                  <small>Veja os espaços de expansão</small>
                </span>
                <ChevronRight
                  size={16}
                  style={{ transform: showLots ? "rotate(90deg)" : "none" }}
                />
              </button>
              {showLots && (
                <div className="lot-grid">
                  {vacantPlots.map((p) => (
                    <button
                      key={p.id}
                      className={
                        (selectedPlot?.id === p.id ? "active " : "") +
                        (p.tier === "premium" ? "premium" : "")
                      }
                      onClick={() => pick(p.id, "catalog")}
                      aria-label={
                        "Explorar " +
                        p.name +
                        (p.tier === "premium" ? " premium" : "")
                      }
                    >
                      <Plus size={13} />
                      {p.name.replace("Lote ", "")}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="exploration">
              <div className="explore-head">
                <Compass size={19} />
                <strong>Seu percurso</strong>
                <span>
                  {visited.length}/{commercialCompanies.length}
                </span>
              </div>
              <div className="progress">
                <i
                  style={{
                    width:
                      Math.min(
                        100,
                        (visited.length /
                          Math.max(1, commercialCompanies.length)) *
                          100,
                      ) + "%",
                  }}
                />
              </div>
              <small>
                {visited.length === commercialCompanies.length
                  ? "Você conheceu todas as empresas!"
                  : "Conheça as empresas da cidade."}
              </small>
            </div>
            <a
              className="side-cta"
              onClick={() => track("lead_click", { lead_source: "catalog" })}
              href={contact}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={20} />
              <span>
                <strong>Faça parte da cidade</strong>
                <small>Leve sua empresa para o digital</small>
              </span>
              <ChevronRight size={17} />
            </a>
            <footer className="credit">
              <button
                className="privacy-link"
                onClick={() => {
                  setMobileMenu(false);
                  setPrivacyOpen(true);
                }}
              >
                Privacidade
              </button>
              <span>
                Desenvolvido por{" "}
                <a
                  href="https://joaoac.com.br/"
                  target="_blank"
                  rel="noreferrer"
                >
                  João Cordeiro
                </a>
              </span>
            </footer>
          </div>
        </aside>
        <main
          className="map-stage"
          onPointerDownCapture={(e) => {
            const target = e.target as Element;
            if (
              !target.closest(".navigation-toggle") &&
              (navigationVisible.current || target.closest(".canvas-stage"))
            )
              wakeNavigation();
          }}
          onPointerMoveCapture={(e) => {
            if (
              (e.pointerType === "mouse" || e.buttons > 0) &&
              (navigationVisible.current ||
                (e.target as Element).closest(".canvas-stage"))
            )
              wakeNavigation();
          }}
          onWheelCapture={(e) => {
            if (
              navigationVisible.current ||
              (e.target as Element).closest(".canvas-stage")
            )
              wakeNavigation();
          }}
          onKeyDownCapture={(e) => {
            if (
              !(e.target as Element).closest(".navigation-toggle") &&
              navigationVisible.current
            )
              wakeNavigation();
          }}
        >
          <div ref={stage} className="canvas-stage" aria-busy={loading} />
          {loading && (
            <div className="city-loading" role="status">
              <span className="loading-ring" />
              <strong>Preparando a cidade</strong>
              <small>O catálogo já está disponível.</small>
            </div>
          )}
          {fallback && (
            <div className="webgl-fallback">
              <Map size={42} />
              <h2>Explore a cidade</h2>
              <p>
                O ambiente 3D não está disponível neste dispositivo. Utilize o
                catálogo.
              </p>
              {filtered.map(companyRow)}
              {filteredTaxis.map(taxiRow)}
              {filteredEmergency.map(emergencyRow)}
            </div>
          )}
          <div className="map-header">
            <div className="map-title">
              {closed && (
                <button
                  className="icon-btn open-sidebar"
                  onClick={() => setClosed(false)}
                  aria-label="Abrir catálogo"
                >
                  <PanelLeftOpen size={21} />
                </button>
              )}
              <button
                className="mobile-menu icon-btn scene-menu"
                ref={sidebarMenuButton}
                aria-controls="city-catalog"
                aria-label="Abrir catálogo"
                aria-expanded={mobileMenu}
                onClick={() => setMobileMenu(!mobileMenu)}
              >
                <Menu size={23} />
              </button>
              <div>
                <p>
                  <MapPin size={12} /> MARCELÂNDIA, MT
                </p>
                <h1>Marcelândia Digital</h1>
                <div className="map-status">
                  <span>{commercialCompanies.length} empresas</span>
                  {/* <span className="sep" />
                  <span>{publicServices.length} serviços</span> */}
                  {taxis.length > 0 && (
                    <>
                      <span className="sep" />
                      <span>
                        {taxis.length} {taxis.length === 1 ? "táxi" : "táxis"}
                      </span>
                    </>
                  )}
                  <span className="sep" />
                  <span>{vacantPlots.length} lotes disponíveis</span>
                </div>
              </div>
            </div>
            <div className="scene-actions">
              <div className="mode-toggle" role="group" aria-label="Iluminação">
                <button
                  className={!night ? "active" : ""}
                  onClick={() => chooseNight(false)}
                  aria-label="Modo dia"
                  aria-pressed={!night}
                >
                  <Sun size={16} />
                  <span>Dia</span>
                </button>
                <button
                  className={night ? "active" : ""}
                  onClick={() => chooseNight(true)}
                  aria-label="Modo noite"
                  aria-pressed={night}
                >
                  <Moon size={15} />
                  <span>Noite</span>
                </button>
              </div>
              <a
                href={contact}
                className="join-header"
                onClick={() => track("lead_click", { lead_source: "header" })}
                target="_blank"
                rel="noreferrer"
              >
                <Plus size={17} />
                <span>Minha empresa aqui</span>
              </a>
              <button
                ref={tourButton}
                disabled={loading || !commercialCompanies.length}
                aria-label={tour ? "Pausar tour" : "Tour pela cidade"}
                className={"tour-button " + (tour ? "tour-active" : "")}
                onClick={toggleTour}
              >
                {tour ? <Pause size={16} /> : <Play size={16} />}
                <span>{tour ? "Pausar tour" : "Tour pela cidade"}</span>
              </button>
            </div>
          </div>
          <div className="labels" aria-label="Estabelecimentos na cidade">
            {!fallback && (
              <>
                <button
                  ref={(el) => {
                    labels.current["network-exit-dev"] = el;
                  }}
                  className="building-label network-exit-label"
                  type="button"
                  onClick={openNetwork}
                  aria-label="Outras cidades — explorar Mato Grosso"
                >
                  <Globe2 size={15} />
                  <span>Outras cidades</span>
                </button>
                <button
                  ref={(el) => {
                    pins.current["network-exit-dev"] = el;
                  }}
                  className="compact-map-pin network-exit-pin"
                  type="button"
                  onClick={openNetwork}
                  aria-label="Outras cidades — explorar Mato Grosso"
                >
                  <span>
                    <Globe2 size={14} />
                  </span>
                </button>
              </>
            )}
            {companies.map((c) => (
              <button
                key={c.id}
                ref={(el) => {
                  labels.current[c.id] = el;
                }}
                aria-label={c.name}
                className={
                  "building-label " +
                  (isPublicService(c) ? "public-label " : "company-label ") +
                  (filtered.some((f) => f.id === c.id) ? "" : "dimmed") +
                  (selected?.id === c.id ? " selected" : "")
                }
                style={{ "--brand": c.color } as React.CSSProperties}
                onClick={() => {
                  setTour(false);
                  pick(c.id);
                }}
                disabled={!filtered.some((f) => f.id === c.id)}
              >
                <span className="label-dot" />
                {isPublicService(c) && c.model === "cityhall" ? (
                  <span title={c.name}>Prefeitura</span>
                ) : (
                  <span>{c.name}</span>
                )}
                <ChevronRight size={12} />
              </button>
            ))}
            {taxis.map((t) => (
              <button
                key={t.id}
                ref={(el) => {
                  labels.current[t.id] = el;
                }}
                aria-label={"Táxi de " + t.name}
                className={
                  "building-label taxi-label " +
                  (selectedTaxi?.id === t.id ? "selected " : "") +
                  (filteredIds.includes(t.id) ? "" : "dimmed")
                }
                onClick={() => pick(t.id)}
                disabled={!filteredIds.includes(t.id)}
              >
                <CarTaxiFront size={12} />
                <span>{t.name}</span>
              </button>
            ))}
            {vacantPlots.map((p) => (
              <button
                key={p.id}
                ref={(el) => {
                  labels.current[p.id] = el;
                }}
                className={
                  "plot-label " +
                  (p.tier === "premium" ? "premium " : "") +
                  (selectedPlot?.id === p.id ? "selected" : "")
                }
                onClick={() => pick(p.id)}
                aria-label={
                  p.name +
                  " disponível" +
                  (p.tier === "premium" ? " premium" : "")
                }
                disabled={publicOpen}
              >
                <Plus size={13} />
                <span>{p.name.replace("Lote ", "")}</span>
                {p.tier === "premium" && <b aria-hidden="true">★</b>}
              </button>
            ))}
            {[...companies, ...emergencyVehicles].map((entity) => (
              <button
                key={"pin-" + entity.id}
                ref={(el) => {
                  pins.current[entity.id] = el;
                }}
                type="button"
                className={
                  "compact-map-pin" +
                  (isEmergencyVehicle(entity.id) ? " vehicle-pin" : "")
                }
                aria-label={"Localizar " + entity.name}
                title={isEmergencyVehicle(entity.id) ? undefined : entity.name}
                style={{ "--brand": entity.color } as React.CSSProperties}
                disabled={!filteredIds.includes(entity.id)}
                onClick={() => {
                  setTour(false);
                  pick(entity.id);
                }}
              >
                <span className="compact-pin-dot" aria-hidden="true" />
              </button>
            ))}
          </div>
          {!fallback && (
            <div className="map-controls" ref={navigation}>
              <button
                className="navigation-toggle"
                type="button"
                aria-controls="map-navigation-buttons"
                aria-expanded={controlsVisible}
                aria-label={
                  controlsVisible
                    ? "Recolher controles do mapa"
                    : "Mostrar controles do mapa"
                }
                title={
                  controlsVisible
                    ? "Recolher controles do mapa"
                    : "Mostrar controles do mapa"
                }
                onClick={toggleNavigation}
              >
                {controlsVisible ? (
                  <ChevronsRight size={18} />
                ) : (
                  <Compass size={21} />
                )}
              </button>
              <div
                id="map-navigation-buttons"
                className="map-control-buttons"
                hidden={!controlsVisible}
              >
                <div className="control-group">
                  <button
                    aria-label="Aproximar"
                    title="Aproximar"
                    onClick={() => api.current?.zoom(1.19)}
                  >
                    <Plus size={22} />
                  </button>
                  <button
                    aria-label="Afastar"
                    title="Afastar"
                    onClick={() => api.current?.zoom(1 / 1.19)}
                  >
                    <Minus size={22} />
                  </button>
                </div>
                <div className="control-group">
                  <button
                    aria-label="Girar à esquerda"
                    title="Girar à esquerda"
                    onClick={() => api.current?.rotate(-Math.PI / 6)}
                  >
                    <RotateCcw size={19} />
                  </button>
                  <button
                    aria-label="Girar à direita"
                    title="Girar à direita"
                    onClick={() => api.current?.rotate(Math.PI / 6)}
                  >
                    <RotateCw size={19} />
                  </button>
                </div>
                <div className="control-group">
                  <button
                    aria-label="Redefinir câmera"
                    title="Redefinir câmera"
                    onClick={reset}
                  >
                    <LocateFixed size={21} />
                  </button>
                </div>
              </div>
            </div>
          )}
          {!fallback && (
            <div className="ambient-controls">
              <button
                className="plane-action"
                type="button"
                disabled={loading}
                onClick={openNetwork}
                aria-label="Explorar outras cidades"
              >
                <Globe2 size={19} />
                <span>Outras cidades</span>
              </button>
              {__EXPRESS_LOCAL__ && expressPreview && (
                <button
                  className={
                    "plane-action " + (expressRunning ? "plane-flying" : "")
                  }
                  title={
                    expressRunning
                      ? "Expresso em percurso"
                      : "Acionar Expresso do Conhecimento"
                  }
                  aria-label={
                    expressRunning
                      ? "Expresso em percurso"
                      : "Acionar Expresso do Conhecimento"
                  }
                  disabled={loading || expressRunning}
                  onClick={launchExpress}
                >
                  <TrainFront size={19} />
                  <span>{expressRunning ? "Em percurso" : "Ver expresso"}</span>
                  {expressRunning && <i aria-hidden="true" />}
                </button>
              )}
              {config.advertising.airplane.enabled && (
                <button
                  className={"plane-action " + (flying ? "plane-flying" : "")}
                  title={
                    flying
                      ? "Avião em voo — voltar à visão geral"
                      : "Acionar avião puxa-faixa"
                  }
                  aria-label={
                    flying
                      ? "Avião em voo, voltar à visão geral"
                      : "Acionar avião puxa-faixa"
                  }
                  disabled={loading}
                  onClick={launchFlight}
                >
                  <Plane size={19} />
                  <span>{flying ? "Avião em voo" : "Ver avião"}</span>
                  {flying && <i aria-hidden="true" />}
                </button>
              )}
            </div>
          )}
          <div className="map-bottom">
            <div className="orientation">
              <div className="compass-rose">
                <span>N</span>
                <svg viewBox="0 0 40 40" aria-hidden="true">
                  <circle
                    cx="20"
                    cy="20"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    opacity=".25"
                  />
                  <path d="M20 6 27 27 20 23 13 27Z" fill="#556e61" />
                  <path d="M20 6 20 23 13 27Z" fill="#c7ddaa" />
                </svg>
              </div>
              <div>
                <strong>Marcelândia Digital</strong>
                <small>Mapa ilustrativo · não geográfico</small>
              </div>
            </div>
          </div>
          <div
            className="mobile-filters"
            role="group"
            aria-label="Filtrar setores"
          >
            {[{ id: "all" as const, name: "Todos" }, ...directorySectors].map(
              (s) => (
                <button
                  key={s.id}
                  onClick={() => selectSector(s.id)}
                  className={sector === s.id ? "active" : ""}
                  aria-pressed={sector === s.id}
                >
                  {s.name}
                </button>
              ),
            )}
          </div>
          {selectedPlot && (
            <LotOffer
              key={selectedPlot.id}
              plot={selectedPlot}
              onClose={reset}
            />
          )}
          {selected && (
            <section
              className={
                "detail-panel" +
                (selected.model === "hospital" ? " health-detail" : "")
              }
              aria-label={selected.name}
            >
              <div className="detail-panel-top">
                <button
                  className="detail-close icon-btn"
                  aria-label={
                    isPublicService(selected)
                      ? "Fechar serviço"
                      : "Fechar empresa"
                  }
                  onClick={reset}
                >
                  <X size={20} />
                </button>
                <div className="detail-header">
                  <span className="detail-logo">
                    {selected.logo ? (
                      <img
                        src={logoUrl(selected)}
                        alt={"Logo da " + selected.name}
                      />
                    ) : (
                      <strong
                        className="logo-initials"
                        style={{ color: selected.color }}
                      >
                        {isPublicService(selected)
                          ? React.createElement(establishmentIcon(selected), {
                              size: 32,
                            })
                          : selected.initials}
                      </strong>
                    )}
                  </span>
                  <div>
                    <p>{sectors.find((s) => s.id === selected.sector)?.name}</p>
                    <h3>{selected.name}</h3>
                    <span>{selected.subtitle}</span>
                  </div>
                </div>
              </div>
              <div className="detail-panel-content">
                <p className="description">{selected.description}</p>
                {selected.model === "hospital" ? (
                  <HealthPanel hospital={selected} />
                ) : (
                  <>
                    {selected.url ? (
                      <a
                        href={selected.url}
                        onClick={() =>
                          isPublicService(selected)
                            ? track("public_service_website_click", {
                                service_id: selected.id,
                              })
                            : track("company_website_click", {
                                company_id: selected.id,
                                sector_id: selected.sector,
                              })
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="visit-site"
                      >
                        {isPublicService(selected)
                          ? "Acessar site oficial"
                          : "Visitar website"}{" "}
                        <ExternalLink size={17} />
                      </a>
                    ) : (
                      <div className="website-pending">
                        <Info size={16} /> Website em desenvolvimento
                      </div>
                    )}
                    {selected.whatsapp && (
                      <a
                        href={companyContact(selected)}
                        onClick={() =>
                          isPublicService(selected)
                            ? track("public_service_whatsapp_click", {
                                service_id: selected.id,
                              })
                            : track("company_whatsapp_click", {
                                company_id: selected.id,
                                sector_id: selected.sector,
                              })
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="visit-whatsapp"
                      >
                        <MessageCircle size={18} />
                        {selected.id === "prefeitura"
                          ? "WhatsApp da Ouvidoria"
                          : "WhatsApp"}
                      </a>
                    )}
                  </>
                )}
                <button
                  className="share-entity"
                  type="button"
                  onClick={() => void shareEntity(selected)}
                >
                  <Share2 size={16} aria-hidden="true" /> Compartilhar link
                </button>
                <div className="share-feedback" role="status">
                  {shareStatus.startsWith("https://") ? (
                    <input
                      aria-label="Link para compartilhar"
                      value={shareStatus}
                      readOnly
                      onFocus={(e) => e.target.select()}
                    />
                  ) : (
                    shareStatus
                  )}
                </div>
                <button className="return-map" onClick={reset}>
                  Voltar à visão geral
                </button>
              </div>
            </section>
          )}
          {selectedEmergency &&
            (() => {
              const Icon = emergencyIcon(selectedEmergency);
              return (
                <section
                  className="detail-panel emergency-panel"
                  aria-label={"Emergência: " + selectedEmergency.name}
                >
                  <div className="detail-panel-top">
                    <button
                      className="detail-close icon-btn"
                      aria-label="Fechar emergência"
                      onClick={reset}
                    >
                      <X size={20} />
                    </button>
                    <div className="detail-header">
                      <span
                        className="detail-icon"
                        style={{
                          backgroundColor: selectedEmergency.color,
                          color: "#fff",
                        }}
                      >
                        <Icon size={32} />
                      </span>
                      <div>
                        <p>Utilidade pública · Emergência</p>
                        <h3>{selectedEmergency.name}</h3>
                        <span>{selectedEmergency.subtitle}</span>
                      </div>
                    </div>
                  </div>
                  <div className="detail-panel-content">
                    <p className="description">
                      {selectedEmergency.description}
                    </p>
                    <EmergencyCall
                      className="emergency-call"
                      href={emergencyPhoneHref(selectedEmergency)}
                      ariaLabel={
                        "Ligar para " +
                        selectedEmergency.name +
                        ", " +
                        selectedEmergency.phone
                      }
                    >
                      <Phone size={20} /> <span>Ligar para</span>{" "}
                      <strong>{selectedEmergency.phone}</strong>
                    </EmergencyCall>
                    <p className="emergency-note">
                      Veículo ilustrativo, sem localização em tempo real.
                    </p>
                    <EmergencyContacts
                      contacts={emergencyContactsFor(selectedEmergency.kind)}
                    />
                    <button className="return-map" onClick={reset}>
                      Voltar à visão geral
                    </button>
                  </div>
                </section>
              );
            })()}
          {selectedTaxi && (
            <div className="detail-panel taxi-panel">
              <div className="detail-panel-top">
                <button
                  className="detail-close icon-btn"
                  aria-label="Fechar taxista"
                  onClick={reset}
                >
                  <X size={20} />
                </button>
                <div className="detail-header">
                  <span className="detail-icon taxi-detail-icon">
                    <CarTaxiFront size={32} />
                  </span>
                  <div>
                    <p>Serviço de transporte</p>
                    <h3>{selectedTaxi.name}</h3>
                    <span>
                      {selectedTaxi.subtitle ||
                        "Solicite uma corrida diretamente"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="detail-panel-content">
                {selectedTaxi.description && (
                  <p className="description">{selectedTaxi.description}</p>
                )}
                <a
                  className="visit-whatsapp taxi-contact"
                  href={taxiContact(selectedTaxi)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    track("taxi_whatsapp_click", { taxi_id: selectedTaxi.id })
                  }
                >
                  <MessageCircle size={18} /> Falar pelo WhatsApp
                </a>
                <button className="return-map" onClick={reset}>
                  Voltar à visão geral
                </button>
              </div>
            </div>
          )}
          {diagnosticMode && diagnostics && (
            <aside
              className="diagnostic-panel"
              aria-label="Diagnóstico local de desempenho"
            >
              <strong>
                {diagnostics.renderer} · {diagnostics.pixelWidth} ×{" "}
                {diagnostics.pixelHeight}
              </strong>
              <span>
                Malhas: {diagnostics.before.meshes} → {diagnostics.after.meshes}
              </span>
              <span>
                Triângulos:{" "}
                {diagnostics.after.triangles.toLocaleString("pt-BR")} ·{" "}
                {diagnostics.before.triangles === diagnostics.after.triangles
                  ? "preservados"
                  : "verificar"}
              </span>
              <span>
                Quadros: {diagnostics.frames} · CPU último:{" "}
                {diagnostics.renderMs.toFixed(1)} ms
              </span>
              <span>
                CPU p95: {diagnostics.p95Ms.toFixed(1)} ms
                {diagnostics.drawCalls !== undefined
                  ? " · chamadas: " + diagnostics.drawCalls
                  : ""}
              </span>
              <span>Resolução: {Math.round(diagnostics.quality * 100)}%</span>
            </aside>
          )}
          <Privacy
            open={privacyOpen}
            onClose={() => setPrivacyOpen(false)}
            choice={privacyChoice}
            onChoice={choosePrivacy}
          />
          {(networkOpening || networkOpen) && (
            <React.Suspense
              fallback={
                <div className="network-opening" role="status">
                  <div>
                    <Car size={32} />
                    Preparando o mapa
                  </div>
                </div>
              }
            >
              {networkOpening && (
                <div className="network-opening" role="status">
                  <div>
                    <Car size={32} />
                    Explorando Mato Grosso
                  </div>
                </div>
              )}
              {networkOpen && <NetworkMap onClose={closeNetwork} />}
            </React.Suspense>
          )}
          {tourGuideVisible && (
            <TourGuide
              target={tourButton}
              night={night}
              onDismiss={dismissTourGuide}
              onStart={toggleTour}
            />
          )}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
