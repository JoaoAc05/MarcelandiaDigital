import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Clock3,
  ExternalLink,
  Hospital,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Pill,
  Stethoscope,
} from 'lucide-react';
import raw from '../config/health.json';
import {
  activePharmacy,
  formatHealthTime,
  validateHealthConfig,
  type ContactDetails,
} from './health-policy';
import { emergencyContactsFor } from './emergency';
import { EmergencyContacts } from './emergency-contacts';
import type { Company } from './city-config';
import { track } from './analytics';
import type { HealthAction } from './analytics-policy';

validateHealthConfig(raw);
const health = raw as import('./health-policy').HealthConfig;

const record = (action: HealthAction) =>
  track('health_action_click', { service_id: 'hospital-municipal', health_action: action });

type ActionProps = {
  href?: string | null;
  action: HealthAction | 'hospital_official';
  children: React.ReactNode;
  guard?: () => boolean;
  primary?: boolean;
};

function HealthLink({ href, action, children, guard, primary }: ActionProps) {
  const className = 'health-link' + (primary ? ' health-link-primary' : '');
  if (!href)
    return (
      <button type="button" className={className} disabled>
        {children}
      </button>
    );
  return (
    <a
      className={className}
      href={href}
      target={href.startsWith('tel:') ? undefined : '_blank'}
      rel={href.startsWith('tel:') ? undefined : 'noopener noreferrer'}
      onClick={(event) => {
        if (guard && !guard()) {
          event.preventDefault();
          return;
        }
        if (action === 'hospital_official')
          track('public_service_website_click', { service_id: 'hospital-municipal' });
        else record(action);
      }}
    >
      {children}
    </a>
  );
}

const wa = (number?: string | null) => (number ? 'https://wa.me/' + number : null);
const tel = (number?: string | null) => (number ? 'tel:' + number : null);

function Contacts({
  contact,
  kind,
  guard,
}: {
  contact: ContactDetails;
  kind: 'hospital' | 'pharmacy';
  guard?: () => boolean;
}) {
  const actions = [
    { href: tel(contact.phone), action: `${kind}_phone` as const, Icon: Phone, title: 'Ligar' },
    { href: contact.mapsUrl, action: `${kind}_maps` as const, Icon: MapPin, title: 'Localização' },
    {
      href: contact.routeUrl,
      action: `${kind}_route` as const,
      Icon: Navigation,
      title: 'Traçar rota',
    },
  ];
  return (
    <>
      {contact.address && (
        <p className="health-address">
          <MapPin size={15} /> {contact.address}
        </p>
      )}
      {contact.phone && (
        <p className="health-address">
          <Phone size={15} /> {contact.phone}
        </p>
      )}
      {actions.some((action) => action.href) && (
        <div className="health-actions">
          {actions
            .filter((action) => action.href)
            .map(({ href, action, Icon, title }) => (
              <HealthLink key={action} href={href} action={action} guard={guard}>
                <Icon size={15} aria-hidden="true" /> {title}
              </HealthLink>
            ))}
        </div>
      )}
    </>
  );
}

export function HealthPanel({ hospital }: { hospital: Company }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    // Refresh when a shift changes, including when the visitor returns from another tab.
    const timer = window.setInterval(refresh, 15000);
    const next = health.pharmacy.shifts
      .flatMap((shift) => [Date.parse(shift.startsAt), Date.parse(shift.endsAt)])
      .filter((time) => time > now)
      .sort((a, b) => a - b)[0];
    const transition =
      next !== undefined && next - now < 15000
        ? window.setTimeout(refresh, Math.max(1, next - Date.now()))
        : undefined;
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      if (transition !== undefined) window.clearTimeout(transition);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now]);

  const current = activePharmacy(health.pharmacy, now);
  const pharmacy = current?.pharmacy;
  const guard = () => {
    const fresh = activePharmacy(health.pharmacy, Date.now());
    if (!current || fresh?.shift !== current.shift) {
      setNow(Date.now());
      return false;
    }
    return true;
  };
  const p = health.pharmacy;
  return (
    <div className="health-directory">
      <section className="health-section" aria-labelledby="health-hospital-title">
        <div className="health-section-heading">
          <span className="health-icon">
            <Hospital size={20} aria-hidden="true" />
          </span>
          <div>
            <h4 id="health-hospital-title">Hospital Municipal</h4>
            <span>Maria Zélia · Atendimento 24h</span>
          </div>
        </div>
        <HealthLink href={hospital.url} action="hospital_official">
          <ExternalLink size={17} aria-hidden="true" /> Carta de serviços
        </HealthLink>
        {(health.hospital.whatsapp || hospital.whatsapp) && (
          <HealthLink
            href={wa(health.hospital.whatsapp || hospital.whatsapp)}
            action="hospital_whatsapp"
          >
            <MessageCircle size={17} aria-hidden="true" /> WhatsApp do hospital
          </HealthLink>
        )}
        <a className="emergency-call" href="tel:192" aria-label="Ligar para SAMU, 192">
          <Phone size={20} aria-hidden="true" /> <span>SAMU</span> <strong>192</strong>
        </a>
        <p className="health-muted">
          Número nacional nas áreas atendidas pelo SAMU. A cobertura em Marcelândia não foi
          confirmada.
        </p>
        <EmergencyContacts contacts={emergencyContactsFor('ambulance')} />
        <Contacts contact={health.hospital} kind="hospital" />
      </section>

      <section className="health-section health-duty" aria-labelledby="health-duty-title">
        <div className="health-section-heading">
          <span className="health-icon">
            <Pill size={20} aria-hidden="true" />
          </span>
          <div>
            <h4 id="health-duty-title">Farmácia de plantão</h4>
            <span>Escala do município</span>
          </div>
        </div>
        {current ? (
          <div className="health-status health-status-active" role="status">
            <strong>{current.pharmacy.name}</strong>
            <span>
              <Clock3 size={14} aria-hidden="true" /> Plantão vigente
            </span>
            <small>
              {formatHealthTime(current.shift.startsAt)} até{' '}
              {formatHealthTime(current.shift.endsAt)} (horário de Marcelândia)
            </small>
          </div>
        ) : (
          <div className="health-status" role="status">
            <Info size={17} aria-hidden="true" />
            <div>
              <strong>Plantão não informado</strong>
              <span>Nenhuma farmácia com plantão confirmado no momento.</span>
            </div>
          </div>
        )}
        <div className="health-actions">
          <HealthLink
            href={wa(pharmacy?.whatsapp)}
            action="pharmacy_whatsapp"
            primary
            guard={guard}
          >
            <MessageCircle size={17} aria-hidden="true" /> WhatsApp da farmácia
          </HealthLink>
          <HealthLink href={p.calendarUrl} action="pharmacy_calendar">
            <CalendarDays size={17} aria-hidden="true" /> Calendário de plantões
          </HealthLink>
        </div>
        {current && pharmacy ? (
          <details
            key={current.shift.startsAt + pharmacy.id}
            className="health-details"
            onToggle={(e) => {
              if (e.currentTarget.open && guard()) record('pharmacy_details');
            }}
          >
            <summary>
              Dados da farmácia <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="health-details-body">
              <Contacts contact={pharmacy} kind="pharmacy" guard={guard} />
              {pharmacy.detailsUrl && (
                <HealthLink href={pharmacy.detailsUrl} action="pharmacy_page" guard={guard}>
                  <ExternalLink size={15} aria-hidden="true" /> Mais informações
                </HealthLink>
              )}
              {!pharmacy.address &&
                !pharmacy.phone &&
                !pharmacy.mapsUrl &&
                !pharmacy.routeUrl &&
                !pharmacy.detailsUrl && (
                  <p className="health-muted">Dados adicionais ainda não disponibilizados.</p>
                )}
            </div>
          </details>
        ) : (
          <button type="button" disabled className="health-link">
            <Info size={16} aria-hidden="true" /> Dados da farmácia
          </button>
        )}
        {p.source && p.updatedAt ? (
          <p className="health-source">
            Fonte:{' '}
            {p.sourceUrl ? (
              <a
                href={p.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => record('pharmacy_source')}
              >
                {p.source}
              </a>
            ) : (
              p.source
            )}
            . Atualização: {formatHealthTime(p.updatedAt)}.
          </p>
        ) : (
          <p className="health-source">Escala e canais aguardando confirmação oficial.</p>
        )}
      </section>
      <section className="health-section" aria-labelledby="health-ubs-title">
        <div className="health-section-heading">
          <span className="health-icon">
            <Stethoscope size={20} aria-hidden="true" />
          </span>
          <div>
            <h4 id="health-ubs-title">Unidades Básicas de Saúde</h4>
            <span>UBS, horários e contatos</span>
          </div>
        </div>
        <HealthLink href={health.ubs.pageUrl} action="ubs_page">
          <ExternalLink size={17} aria-hidden="true" /> Consultar unidades
        </HealthLink>
        {!health.ubs.pageUrl && (
          <p className="health-muted">Lista de unidades ainda não confirmada.</p>
        )}
        <EmergencyContacts contacts={emergencyContactsFor('health')} />
      </section>
    </div>
  );
}
