import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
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
  Move,
  MousePointer2,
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
  Droplets,
  CarTaxiFront,
} from 'lucide-react';
import {
  companies,
  commercialCompanies,
  publicServices,
  taxis,
  config,
  sectors,
  contact,
  vacantPlots,
  plotContact,
  logoUrl,
  companyContact,
  taxiContact,
  type Plot,
  type Sector,
  type Company,
  type Taxi,
} from './data';
import { isPublicService } from './city-config';
import type { CityAPI, CityDiagnostics } from './city';
import { track, initAnalytics } from './analytics';
import { Privacy } from './privacy';
import { isNightAt } from './experience-policy';
import './style.css';
const icons: Record<string, typeof Landmark> = {
  contabilidade: Landmark,
  construcao: PaintRoller,
  vestuario: Shirt,
  alimentacao: CakeSlice,
  'utilidade-publica': Landmark,
  taxis: CarTaxiFront,
};
const iconFor = (s: string) => icons[s] || Building2;
const establishmentIcon = (c: Company) =>
  c.model === 'waterworks' ? Droplets : c.model === 'cityhall' ? Landmark : iconFor(c.sector);
const orderedSectors = [
  ...sectors.filter((s) => s.id === 'utilidade-publica'),
  ...sectors.filter((s) => s.id !== 'utilidade-publica'),
].filter((s) => companies.some((c) => c.sector === s.id));
const taxiSector = { id: 'taxis', name: 'Táxis', color: '#e3ba59' };
const directorySectors = [...orderedSectors, ...(taxis.length ? [taxiSector] : [])];
const diagnosticMode = new URLSearchParams(window.location.search).has('diagnostico');
initAnalytics();
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function App() {
  const [sector, setSector] = useState<Sector | 'all'>('all'),
    [query, setQuery] = useState(''),
    [night, setNight] = useState(() => isNightAt(new Date())),
    [animationsPaused, setAnimationsPaused] = useState(false),
    [selected, setSelected] = useState<Company | null>(null),
    [selectedPlot, setSelectedPlot] = useState<Plot | null>(null),
    [selectedTaxi, setSelectedTaxi] = useState<Taxi | null>(null),
    [closed, setClosed] = useState(false),
    [fallback, setFallback] = useState(false),
    [loading, setLoading] = useState(true),
    [privacyOpen, setPrivacyOpen] = useState(false),
    [diagnostics, setDiagnostics] = useState<CityDiagnostics | null>(null),
    [visited, setVisited] = useState<string[]>(() => {
      try {
        return (JSON.parse(localStorage.getItem('md-visited') || '[]') as string[]).filter((id) =>
          commercialCompanies.some((c) => c.id === id),
        );
      } catch {
        return [];
      }
    }),
    [tour, setTour] = useState(false),
    [flying, setFlying] = useState(false),
    [mobileMenu, setMobileMenu] = useState(false),
    [showLots, setShowLots] = useState(false),
    [publicOpen, setPublicOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null),
    api = useRef<CityAPI | null>(null),
    labels = useRef<Record<string, HTMLButtonElement | null>>({}),
    leaders = useRef<Record<string, HTMLSpanElement | null>>({}),
    pickRef = useRef<(id: string) => void>(() => {});
  const tourIndex = useRef(0);
  const manualTheme = useRef(false);
  const latest = useRef({
    night,
    animationsPaused,
    filteredIds: [...companies, ...taxis].map((c) => c.id),
    selectedId: null as string | null,
  });
  const startTime = useRef(performance.now());
  const filtered = companies.filter(
    (c) =>
      (sector === 'all' || c.sector === sector) &&
      normalize(c.name + ' ' + c.subtitle).includes(normalize(query)),
  );
  const filteredCommercial = filtered.filter((c) => !isPublicService(c)),
    filteredPublic = filtered.filter(isPublicService);
  const filteredTaxis = taxis.filter(
    (t) =>
      (sector === 'all' || sector === 'taxis') &&
      normalize(
        [t.name, 'táxi transporte', t.subtitle, t.description].filter(Boolean).join(' '),
      ).includes(normalize(query)),
  );
  const filteredIds = [...filtered, ...filteredTaxis].map((c) => c.id);
  latest.current = {
    night,
    animationsPaused,
    filteredIds,
    selectedId: selected?.id || selectedPlot?.id || selectedTaxi?.id || null,
  };
  function pick(id: string, source: 'map' | 'catalog' | 'tour' = 'map') {
    const c = companies.find((c) => c.id === id),
      p = vacantPlots.find((p) => p.id === id),
      t = taxis.find((t) => t.id === id);
    if (!c && !p && !t) return;
    setSelected(c || null);
    setSelectedPlot(p || null);
    setSelectedTaxi(t || null);
    api.current?.select(id);
    api.current?.focus(id);
    if (c) {
      if (isPublicService(c)) {
        setTour(false);
        track('public_service_view', { service_id: c.id, selection_source: source });
      } else {
        setVisited((v) => (v.includes(id) ? v : [...v, id]));
        track('company_view', { company_id: c.id, sector_id: c.sector, selection_source: source });
      }
    }
    if (t) {
      setTour(false);
      track('taxi_view', { taxi_id: t.id, selection_source: source });
    }
    if (p) {
      setTour(false);
      track('lot_view', { lot_code: p.code, lot_tier: p.tier, selection_source: source });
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
      import('./city')
        .then(({ mountCity }) => {
          if (cancelled) return;
          api.current = mountCity(
            node,
            (id) => pickRef.current(id),
            (positions) => {
              const occupied: { x: number; y: number; w: number; h: number }[] = [];
              // Read sizes together, then write positioning together to avoid forced layout per label.
              const measured = Object.entries(positions)
                .map(([id, p]) => {
                  const el = labels.current[id];
                  return el ? { id, p, el, w: el.offsetWidth, h: el.offsetHeight } : null;
                })
                .filter((v) => v !== null)
                .sort((a, b) => {
                  const priority = (id: string) =>
                    id.startsWith('plot-') ? 2 : id.startsWith('taxi-') ? 1 : 0;
                  return priority(a.id) - priority(b.id) || a.p.y - b.p.y;
                });
              const updates: {
                el: HTMLButtonElement;
                leader: HTMLSpanElement | null;
                anchorX: number;
                anchorY: number;
                x: number;
                y: number;
                visible: boolean;
              }[] = [];
              for (const { id, p, el, w, h } of measured) {
                let x = p.x,
                  y = p.y,
                  visible = p.visible;
                const plot = id.startsWith('plot-');
                if (visible && el.disabled) {
                  updates.push({
                    el,
                    leader: leaders.current[id] || null,
                    anchorX: p.x,
                    anchorY: p.y,
                    x,
                    y,
                    visible: false,
                  });
                  continue;
                }
                if (visible) {
                  const W = node.clientWidth,
                    H = node.clientHeight,
                    minTop = W < 760 ? 151 : 95;
                  const safeRight = id.startsWith('taxi-') ? 76 : 6;
                  const clampX = (v: number) =>
                    Math.max(w / 2 + 6, Math.min(W - w / 2 - safeRight, v));
                  const fits = (xx: number, yy: number) =>
                    yy - h >= minTop &&
                    yy <= H - 26 &&
                    !occupied.some(
                      (b) =>
                        Math.abs(xx - b.x) < (w + b.w) / 2 + 4 &&
                        Math.abs(yy - h / 2 - (b.y - b.h / 2)) < (h + b.h) / 2 + 5,
                    );
                  // Search nearby positions first, including horizontal offsets, instead of stacking labels far above the buildings.
                  const candidates: { x: number; y: number; cost: number }[] = [];
                  for (const dy of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5])
                    for (const dx of [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2]) {
                      const xx = clampX(p.x + dx * (w + 14)),
                        yy = p.y + dy * (h + 5);
                      if (fits(xx, yy))
                        candidates.push({
                          x: xx,
                          y: yy,
                          cost:
                            Math.abs(xx - p.x) * 0.95 +
                            Math.abs(yy - p.y) * 1.25 +
                            (dy > 0 ? 17 : 0),
                        });
                    }
                  candidates.sort((a, b) => a.cost - b.cost);
                  if (candidates.length) {
                    x = candidates[0].x;
                    y = candidates[0].y;
                  } else if (
                    plot ||
                    id.startsWith('taxi-') ||
                    W < 760 ||
                    matchMedia('(pointer: coarse)').matches
                  )
                    visible = false;
                  else {
                    x = clampX(x);
                    y = Math.max(minTop + h, Math.min(H - 26, y));
                  }
                  if (visible) occupied.push({ x, y, w, h });
                }
                updates.push({
                  el,
                  leader: leaders.current[id] || null,
                  anchorX: p.x,
                  anchorY: p.y,
                  x,
                  y,
                  visible,
                });
              }
              for (const { el, leader, anchorX, anchorY, x, y, visible } of updates) {
                el.style.transform =
                  'translate3d(' +
                  Math.round(x) +
                  'px,' +
                  Math.round(y) +
                  'px,0) translate(-50%,-100%)';
                el.style.visibility = visible ? 'visible' : 'hidden';
                if (leader) {
                  const dx = x - anchorX,
                    dy = y - anchorY,
                    length = Math.hypot(dx, dy);
                  leader.style.visibility = visible && length > 10 ? 'visible' : 'hidden';
                  leader.style.width = Math.round(length) + 'px';
                  leader.style.transform =
                    'translate3d(' +
                    Math.round(anchorX) +
                    'px,' +
                    Math.round(anchorY) +
                    'px,0) rotate(' +
                    Math.atan2(dy, dx) +
                    'rad)';
                }
              }
            },
            setFlying,
          );
          api.current.setNight(latest.current.night);
          api.current.setAnimationsPaused(latest.current.animationsPaused);
          api.current.filter(latest.current.filteredIds);
          if (latest.current.selectedId) {
            api.current.select(latest.current.selectedId);
            api.current.focus(latest.current.selectedId);
          }
          setLoading(false);
          const engine = api.current.diagnostics().renderer;
          track('city_ready', { renderer: engine, load_ms: performance.now() - startTime.current });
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
    const task = window.setTimeout(launch, 0);
    return () => {
      cancelled = true;
      clearTimeout(task);
      if (interval !== undefined) clearInterval(interval);
      api.current?.dispose();
      api.current = null;
    };
  }, []);
  useEffect(() => {
    api.current?.setNight(night);
  }, [night]);
  useEffect(() => {
    api.current?.setAnimationsPaused(animationsPaused);
  }, [animationsPaused]);
  useEffect(() => {
    const sync = () => {
      if (!manualTheme.current) setNight(isNightAt(new Date()));
    };
    sync();
    const interval = window.setInterval(sync, 60000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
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
  }, [sector, query]);
  useEffect(() => {
    try {
      localStorage.setItem('md-visited', JSON.stringify(visited));
    } catch {}
  }, [visited]);
  useEffect(() => {
    if (!tour || !commercialCompanies.length) return;
    const go = () => {
      setSector('all');
      setQuery('');
      pick(commercialCompanies[tourIndex.current % commercialCompanies.length].id, 'tour');
      tourIndex.current++;
    };
    go();
    const t = setInterval(go, 4700);
    return () => clearInterval(t);
  }, [tour]);
  function reset() {
    setTour(false);
    setSelected(null);
    setSelectedPlot(null);
    setSelectedTaxi(null);
    api.current?.select(null);
    api.current?.reset();
  }
  function toggleTour() {
    if (!commercialCompanies.length) return;
    if (tour) setTour(false);
    else {
      track('tour_start');
      tourIndex.current = 0;
      setTour(true);
    }
  }
  function launchFlight() {
    const result = api.current?.requestFlight();
    if (!result || result === 'unavailable') return;
    setAnimationsPaused(false);
    reset();
    setFlying(true);
    track('airplane_request', { request_result: result });
  }
  function selectSector(s: Sector | 'all') {
    setPublicOpen(s === 'utilidade-publica');
    track('sector_filter', { sector_id: s });
    setSector(s);
    setTour(false);
    setSelected(null);
    setSelectedPlot(null);
    setSelectedTaxi(null);
    api.current?.select(null);
    api.current?.reset();
  }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (privacyOpen) setPrivacyOpen(false);
        else if (mobileMenu) setMobileMenu(false);
        else reset();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [privacyOpen, mobileMenu]);
  const taxiRow = (t: Taxi) => (
    <button
      key={t.id}
      className={'company-row taxi-row ' + (selectedTaxi?.id === t.id ? 'company-active' : '')}
      onClick={() => pick(t.id, 'catalog')}
    >
      <span className="company-icon taxi-icon">
        <CarTaxiFront size={17} />
      </span>
      <span className="company-copy">
        <strong>{t.name}</strong>
        <small>{t.subtitle || 'Taxista · WhatsApp'}</small>
      </span>
      <ChevronRight size={16} className="muted" />
    </button>
  );
  const companyRow = (c: Company) => {
    const Icon = establishmentIcon(c);
    return (
      <button
        key={c.id}
        className={'company-row ' + (selected?.id === c.id ? 'company-active' : '')}
        onClick={() => {
          setTour(false);
          pick(c.id, 'catalog');
        }}
      >
        <span className="company-icon" style={{ '--brand': c.color } as React.CSSProperties}>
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
      </button>
    );
  };
  return (
    <div className={'app ' + (night ? 'night' : '') + (closed ? ' sidebar-closed' : '')}>
      <div className="workspace">
        <aside className={'sidebar ' + (mobileMenu ? 'mobile-open' : '')}>
          <div className="sidebar-inner">
            <a className="brand sidebar-brand" href="./" aria-label="Marcelândia Digital, início">
              <img
                className="municipal-emblem"
                src={import.meta.env.BASE_URL + 'brands/brasao-marcelandia.webp'}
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
                <h1>Catálogo local</h1>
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
                aria-label="Fechar catálogo"
                onClick={() => setMobileMenu(false)}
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
                  setPublicOpen(
                    !!q &&
                      publicServices.some((c) => normalize(c.name + ' ' + c.subtitle).includes(q)),
                  );
                }}
              />
              {query && (
                <button
                  onClick={() => {
                    setQuery('');
                    setPublicOpen(sector === 'utilidade-publica');
                  }}
                  aria-label="Limpar busca"
                >
                  <X size={16} />
                </button>
              )}
            </label>
            {(sector === 'all' || sector === 'utilidade-publica') && publicServices.length > 0 && (
              <section
                className={'directory public-directory ' + (publicOpen ? 'public-open' : '')}
              >
                <button
                  className="public-toggle"
                  type="button"
                  aria-expanded={publicOpen}
                  aria-controls="public-services-list"
                  onClick={() => setPublicOpen((v) => !v)}
                >
                  <Landmark size={17} />
                  <strong>Utilidade pública</strong>
                  <span>{filteredPublic.length}</span>
                  <ChevronRight className="public-chevron" size={16} />
                </button>
                <div id="public-services-list" hidden={!publicOpen}>
                  {filteredPublic.map(companyRow)}
                  {!filteredPublic.length && (
                    <p className="public-empty">Nenhum serviço encontrado.</p>
                  )}
                </div>
              </section>
            )}
            <section className="filters">
              <h2>Setores</h2>
              <button
                className={'filter ' + (sector === 'all' ? 'filter-active' : '')}
                onClick={() => selectSector('all')}
              >
                <Grid2X2 size={17} />
                <span>Todos os setores</span>
                <b>{companies.length + taxis.length}</b>
              </button>
              {directorySectors.map((s) => {
                const I = iconFor(s.id);
                return (
                  <button
                    key={s.id}
                    className={'filter ' + (sector === s.id ? 'filter-active' : '')}
                    onClick={() => selectSector(s.id)}
                  >
                    <I size={17} style={{ color: s.color }} />
                    <span>{s.name}</span>
                    <b>
                      {s.id === 'taxis'
                        ? taxis.length
                        : companies.filter((c) => c.sector === s.id).length}
                    </b>
                  </button>
                );
              })}
            </section>
            {sector !== 'utilidade-publica' && sector !== 'taxis' && (
              <section className="directory">
                <div className="section-heading">
                  <h2>Empresas locais</h2>
                  <span>
                    {filteredCommercial.length}{' '}
                    {filteredCommercial.length === 1 ? 'empresa' : 'empresas'}
                  </span>
                </div>
                {filteredCommercial.map(companyRow)}
                {!filteredCommercial.length && !(sector === 'all' && filteredTaxis.length) && (
                  <div className="empty">
                    <Search size={22} />
                    <p>Nenhuma empresa encontrada.</p>
                    <button
                      onClick={() => {
                        setQuery('');
                        selectSector('all');
                      }}
                    >
                      Limpar filtros
                    </button>
                  </div>
                )}
              </section>
            )}
            {(sector === 'all' || sector === 'taxis') && taxis.length > 0 && (
              <section className="directory taxi-directory">
                <div className="section-heading">
                  <h2>Táxis</h2>
                  <span>
                    {filteredTaxis.length} {filteredTaxis.length === 1 ? 'taxista' : 'taxistas'}
                  </span>
                </div>
                {filteredTaxis.map(taxiRow)}
                {!filteredTaxis.length && sector === 'taxis' && (
                  <p className="public-empty">Nenhum taxista encontrado.</p>
                )}
              </section>
            )}
            <div className="lot-directory">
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
                  style={{ transform: showLots ? 'rotate(90deg)' : 'none' }}
                />
              </button>
              {showLots && (
                <div className="lot-grid">
                  {vacantPlots.map((p) => (
                    <button
                      key={p.id}
                      className={
                        (selectedPlot?.id === p.id ? 'active ' : '') +
                        (p.tier === 'premium' ? 'premium' : '')
                      }
                      onClick={() => pick(p.id, 'catalog')}
                      aria-label={'Explorar ' + p.name + (p.tier === 'premium' ? ' premium' : '')}
                    >
                      <Plus size={13} />
                      {p.name.replace('Lote ', '')}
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
                        (visited.length / Math.max(1, commercialCompanies.length)) * 100,
                      ) + '%',
                  }}
                />
              </div>
              <small>
                {visited.length === commercialCompanies.length
                  ? 'Você conheceu todas as empresas!'
                  : 'Conheça as empresas da cidade.'}
              </small>
            </div>
            <a
              className="side-cta"
              onClick={() => track('lead_click', { lead_source: 'catalog' })}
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
              <button className="privacy-link" onClick={() => setPrivacyOpen(true)}>
                Privacidade
              </button>
              <span>
                Desenvolvido por{' '}
                <a href="https://joaoac.com.br/" target="_blank" rel="noreferrer">
                  João Cordeiro
                </a>
              </span>
            </footer>
          </div>
        </aside>
        <main className="map-stage">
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
              <p>O ambiente 3D não está disponível neste dispositivo. Utilize o catálogo.</p>
              {companies.map(companyRow)}
              {taxis.map(taxiRow)}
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
                <h2>Marcelândia Digital</h2>
                <div className="map-status">
                  <span>{commercialCompanies.length} empresas</span>
                  <span className="sep" />
                  <span>{publicServices.length} serviços</span>
                  {taxis.length > 0 && (
                    <>
                      <span className="sep" />
                      <span>
                        {taxis.length} {taxis.length === 1 ? 'táxi' : 'táxis'}
                      </span>
                    </>
                  )}
                  <span className="sep" />
                  <span>{vacantPlots.length} lotes disponíveis</span>
                </div>
              </div>
            </div>
            <div className="scene-actions">
              <div className="mode-toggle" aria-label="Iluminação">
                <button
                  className={!night ? 'active' : ''}
                  onClick={() => chooseNight(false)}
                  aria-label="Modo dia"
                  aria-pressed={!night}
                >
                  <Sun size={16} />
                  <span>Dia</span>
                </button>
                <button
                  className={night ? 'active' : ''}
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
                onClick={() => track('lead_click', { lead_source: 'header' })}
                target="_blank"
                rel="noreferrer"
              >
                <Plus size={17} />
                <span>Minha empresa aqui</span>
              </a>
              <button
                aria-label={tour ? 'Pausar tour' : 'Tour pela cidade'}
                className={'tour-button ' + (tour ? 'tour-active' : '')}
                onClick={toggleTour}
              >
                {tour ? <Pause size={16} /> : <Play size={16} />}
                <span>{tour ? 'Pausar tour' : 'Tour pela cidade'}</span>
              </button>
            </div>
          </div>
          <div className="mobile-filters">
            {[{ id: 'all' as const, name: 'Todos' }, ...directorySectors].map((s) => (
              <button
                key={s.id}
                onClick={() => selectSector(s.id)}
                className={sector === s.id ? 'active' : ''}
              >
                {s.name}
              </button>
            ))}
          </div>
          <div className="labels" aria-label="Estabelecimentos na cidade">
            <div aria-hidden="true" className="label-leaders">
              {companies.map((c) => (
                <span
                  key={c.id}
                  ref={(el) => {
                    leaders.current[c.id] = el;
                  }}
                  className={isPublicService(c) ? 'public-leader' : ''}
                />
              ))}
              {taxis.map((t) => (
                <span
                  key={t.id}
                  ref={(el) => {
                    leaders.current[t.id] = el;
                  }}
                  className="taxi-leader"
                />
              ))}
            </div>
            {companies.map((c) => (
              <button
                key={c.id}
                ref={(el) => {
                  labels.current[c.id] = el;
                }}
                aria-label={c.name}
                className={
                  'building-label ' +
                  (isPublicService(c) ? 'public-label ' : '') +
                  (filtered.some((f) => f.id === c.id) ? '' : 'dimmed') +
                  (selected?.id === c.id ? ' selected' : '')
                }
                style={{ '--brand': c.color } as React.CSSProperties}
                onClick={() => {
                  setTour(false);
                  pick(c.id);
                }}
                disabled={!filtered.some((f) => f.id === c.id)}
              >
                <span className="label-dot" />
                {isPublicService(c) && c.model === 'cityhall' ? (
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
                aria-label={'Táxi de ' + t.name}
                className={
                  'building-label taxi-label ' +
                  (selectedTaxi?.id === t.id ? 'selected ' : '') +
                  (filteredIds.includes(t.id) ? '' : 'dimmed')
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
                  'plot-label ' +
                  (p.tier === 'premium' ? 'premium ' : '') +
                  (selectedPlot?.id === p.id ? 'selected' : '')
                }
                onClick={() => pick(p.id)}
                aria-label={p.name + ' disponível' + (p.tier === 'premium' ? ' premium' : '')}
              >
                <Plus size={13} />
                <span>{p.name.replace('Lote ', '')}</span>
                {p.tier === 'premium' && <b aria-hidden="true">★</b>}
              </button>
            ))}
          </div>
          <div className="map-controls">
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
              <button aria-label="Redefinir câmera" title="Redefinir câmera" onClick={reset}>
                <LocateFixed size={21} />
              </button>
            </div>
          </div>
          {!fallback && (
            <div className="ambient-controls">
              {config.advertising.airplane.enabled && (
                <button
                  className={'plane-action ' + (flying ? 'plane-flying' : '')}
                  title={
                    flying ? 'Avião em voo — voltar à visão geral' : 'Acionar avião puxa-faixa'
                  }
                  aria-label={
                    flying ? 'Avião em voo, voltar à visão geral' : 'Acionar avião puxa-faixa'
                  }
                  disabled={loading}
                  onClick={launchFlight}
                >
                  <Plane size={19} />
                  <span>{flying ? 'Avião em voo' : 'Ver avião'}</span>
                  {flying && <i aria-hidden="true" />}
                </button>
              )}
              <button
                className="motion-action"
                aria-label={animationsPaused ? 'Retomar animações' : 'Pausar animações'}
                title={animationsPaused ? 'Retomar animações' : 'Pausar animações'}
                aria-pressed={animationsPaused}
                disabled={loading}
                onClick={() => setAnimationsPaused((v) => !v)}
              >
                {animationsPaused ? <Play size={18} /> : <Pause size={18} />}
              </button>
            </div>
          )}
          <div className="map-bottom">
            <div className="orientation">
              <div className="compass-rose">
                <span>N</span>
                <svg viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" opacity=".25" />
                  <path d="M20 6 27 27 20 23 13 27Z" fill="#556e61" />
                  <path d="M20 6 20 23 13 27Z" fill="#c7ddaa" />
                </svg>
              </div>
              <div>
                <strong>Marcelândia Digital</strong>
                <small>Mapa ilustrativo · não geográfico</small>
              </div>
            </div>
            <div className="navigation-hint">
              <Move size={14} />
              <span>Arraste na horizontal</span>
              <i />
              <span>Scroll para zoom</span>
              <i />
              <MousePointer2 size={14} />
              <span>Clique para explorar</span>
            </div>
            <div className="mini-caption">
              <Info size={14} />
              <span>Versão 0.9</span>
            </div>
          </div>
          {selectedPlot && (
            <div className="detail-panel plot-panel">
              <button className="detail-close icon-btn" aria-label="Fechar lote" onClick={reset}>
                <X size={20} />
              </button>
              <div className="detail-header">
                <span
                  className="detail-icon"
                  style={{ '--brand': '#a4bf83' } as React.CSSProperties}
                >
                  <Building2 size={28} />
                </span>
                <div>
                  <p>
                    {selectedPlot.tier === 'premium'
                      ? 'Lote premium · Avenida principal'
                      : 'Terreno disponível'}
                  </p>
                  <h3>{selectedPlot.name}</h3>
                  <span>Espaço para um novo estabelecimento</span>
                </div>
              </div>
              <p className="description">
                Sua empresa pode fazer parte desta cidade. Converse com João sobre uma edificação
                personalizada e sua presença digital.
              </p>
              <a
                href={plotContact(selectedPlot)}
                onClick={() =>
                  track('lead_click', {
                    lead_source: 'lot',
                    lot_code: selectedPlot.code,
                    lot_tier: selectedPlot.tier,
                  })
                }
                target="_blank"
                rel="noreferrer"
                className="visit-site"
              >
                <MessageCircle size={17} /> Tenho interesse
              </a>
              <button className="return-map" onClick={reset}>
                Voltar à visão geral
              </button>
            </div>
          )}
          {selected && (
            <div className="detail-panel">
              <button
                className="detail-close icon-btn"
                aria-label={isPublicService(selected) ? 'Fechar serviço' : 'Fechar empresa'}
                onClick={reset}
              >
                <X size={20} />
              </button>
              <div className="detail-header">
                <span className="detail-logo">
                  {selected.logo ? (
                    <img src={logoUrl(selected)} alt={'Logo da ' + selected.name} />
                  ) : (
                    <strong className="logo-initials" style={{ color: selected.color }}>
                      {isPublicService(selected)
                        ? React.createElement(establishmentIcon(selected), { size: 32 })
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
              <p className="description">{selected.description}</p>
              {selected.url ? (
                <a
                  href={selected.url}
                  onClick={() =>
                    isPublicService(selected)
                      ? track('public_service_website_click', { service_id: selected.id })
                      : track('company_website_click', {
                          company_id: selected.id,
                          sector_id: selected.sector,
                        })
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="visit-site"
                >
                  {isPublicService(selected) ? 'Acessar site oficial' : 'Visitar website'}{' '}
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
                      ? track('public_service_whatsapp_click', { service_id: selected.id })
                      : track('company_whatsapp_click', {
                          company_id: selected.id,
                          sector_id: selected.sector,
                        })
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="visit-whatsapp"
                >
                  <MessageCircle size={18} />
                  {selected.id === 'prefeitura' ? 'WhatsApp da Ouvidoria' : 'WhatsApp'}
                </a>
              )}
              <button className="return-map" onClick={reset}>
                Voltar à visão geral
              </button>
            </div>
          )}
          {selectedTaxi && (
            <div className="detail-panel taxi-panel">
              <button className="detail-close icon-btn" aria-label="Fechar taxista" onClick={reset}>
                <X size={20} />
              </button>
              <div className="detail-header">
                <span className="detail-icon taxi-detail-icon">
                  <CarTaxiFront size={32} />
                </span>
                <div>
                  <p>Serviço de transporte</p>
                  <h3>{selectedTaxi.name}</h3>
                  <span>{selectedTaxi.subtitle || 'Solicite uma corrida diretamente'}</span>
                </div>
              </div>
              {selectedTaxi.description && (
                <p className="description">{selectedTaxi.description}</p>
              )}
              <a
                className="visit-whatsapp taxi-contact"
                href={taxiContact(selectedTaxi)}
                target="_blank"
                rel="noreferrer"
                onClick={() => track('taxi_whatsapp_click', { taxi_id: selectedTaxi.id })}
              >
                <MessageCircle size={18} /> Falar pelo WhatsApp
              </a>
              <button className="return-map" onClick={reset}>
                Voltar à visão geral
              </button>
            </div>
          )}
          {diagnosticMode && diagnostics && (
            <aside className="diagnostic-panel" aria-label="Diagnóstico local de desempenho">
              <strong>
                {diagnostics.renderer} · {diagnostics.pixelWidth} × {diagnostics.pixelHeight}
              </strong>
              <span>
                Malhas: {diagnostics.before.meshes} → {diagnostics.after.meshes}
              </span>
              <span>
                Triângulos: {diagnostics.after.triangles.toLocaleString('pt-BR')} ·{' '}
                {diagnostics.before.triangles === diagnostics.after.triangles
                  ? 'preservados'
                  : 'verificar'}
              </span>
              <span>
                Quadros: {diagnostics.frames} · CPU último: {diagnostics.renderMs.toFixed(1)} ms
              </span>
              <span>
                CPU p95: {diagnostics.p95Ms.toFixed(1)} ms
                {diagnostics.drawCalls !== undefined ? ' · chamadas: ' + diagnostics.drawCalls : ''}
              </span>
              <span>Resolução: {Math.round(diagnostics.quality * 100)}%</span>
            </aside>
          )}
          <button
            className="privacy-map-link"
            aria-label="Preferências de privacidade"
            onClick={() => setPrivacyOpen(true)}
          >
            Privacidade
          </button>
          <Privacy open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
