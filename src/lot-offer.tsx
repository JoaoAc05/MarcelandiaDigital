import React, { useState } from 'react';
import { Building2, Gift, MessageCircle, X } from 'lucide-react';
import { track } from './analytics';
import { whatsappLink, type Plot } from './city-config';
import { config } from './data';
import {
  commercialRates as rates,
  lotQuoteMessage,
  priceBRL,
  quoteLot,
  type BuildingChoice,
  type PlanPeriod,
  type WebsiteAnswer,
} from './commercial';

export function LotOffer({ plot, onClose }: { plot: Plot; onClose: () => void }) {
  const [period, setPeriod] = useState<PlanPeriod>('monthly');
  const [building, setBuilding] = useState<BuildingChoice>('generic');
  const [website, setWebsite] = useState<WebsiteAnswer | null>(null);
  const quote = quoteLot(plot.tier, period, building);
  const prices = rates.lots[plot.tier];
  const premium = plot.tier === 'premium';

  return (
    <section className="detail-panel plot-panel" aria-label={'Contratar ' + plot.name}>
      <button className="detail-close icon-btn" aria-label="Fechar lote" onClick={onClose}>
        <X size={20} />
      </button>
      <div className="detail-header plot-offer-header">
        <span
          className="detail-icon"
          style={{ '--brand': premium ? '#dfc27a' : '#a4bf83' } as React.CSSProperties}
        >
          <Building2 size={27} />
        </span>
        <div>
          <p>{premium ? 'Premium · Avenida principal' : 'Lote convencional'}</p>
          <h3>{plot.name}</h3>
          <span className="plot-promotion-label">Oferta de lançamento</span>
        </div>
      </div>
      <div className="plot-offer-scroll">
        {rates.launch.advertisingMonths > 0 && (
          <div className="plot-launch-bonus">
            <Gift size={21} aria-hidden="true" />
            <div>
              <strong>{rates.launch.advertisingMonths} meses de publicidade grátis</strong>
              <small>{premium ? 'Outdoor + avião puxa-faixa' : 'Outdoor digital'}</small>
              <div className="plot-bonus-price">
                <s aria-label={'Valor avulso: ' + priceBRL(quote.launchBonusValue)}>
                  {priceBRL(quote.launchBonusValue)}
                </s>
                <strong>{priceBRL(0)}</strong>
                <small>nos primeiros {rates.launch.advertisingMonths} meses</small>
              </div>
              <small>Após esse período, renovação opcional.</small>
            </div>
          </div>
        )}
        <fieldset className="plot-offer-group">
          <legend>Escolha seu plano</legend>
          <div className="plot-plan-grid">
            <label className={'plot-plan-option ' + (period === 'monthly' ? 'chosen' : '')}>
              <input
                type="radio"
                name="lot-period"
                value="monthly"
                checked={period === 'monthly'}
                onChange={() => setPeriod('monthly')}
              />
              <span>Mensal</span>
              <strong>
                {priceBRL(prices.monthly)}
                <small>/mês</small>
              </strong>
            </label>
            <label
              className={
                'plot-plan-option plot-annual-option ' + (period === 'annual' ? 'chosen' : '')
              }
            >
              <input
                type="radio"
                name="lot-period"
                value="annual"
                checked={period === 'annual'}
                onChange={() => setPeriod('annual')}
              />
              <span>Anual</span>
              {quote.annualSavings > 0 && (
                <small className="plot-price-before">
                  12 mensalidades: <s>{priceBRL(quote.annualRegular)}</s>
                </small>
              )}
              <strong>
                {priceBRL(prices.annual)}
                <small>/ano</small>
              </strong>
              <small>
                Até {rates.launch.annualInstallments}x de {priceBRL(quote.installment)}
              </small>
              {quote.annualSavings > 0 && (
                <small className="plot-saving-badge">
                  Economize {priceBRL(quote.annualSavings)}
                </small>
              )}
            </label>
          </div>
        </fieldset>
        <fieldset className="plot-offer-group">
          <legend>Modelo do edifício</legend>
          <div className="plot-plan-grid">
            {(Object.keys(rates.buildings) as BuildingChoice[]).map((choice) => (
              <label
                key={choice}
                className={
                  'plot-plan-option building-choice ' + (building === choice ? 'chosen' : '')
                }
              >
                <input
                  type="radio"
                  name="lot-building"
                  value={choice}
                  checked={building === choice}
                  onChange={() => setBuilding(choice)}
                />
                <span>{rates.buildings[choice].name}</span>
                <strong>{priceBRL(rates.buildings[choice].setup)}</strong>
                <small>
                  {choice === 'generic'
                    ? 'Modelo predefinido com sua marca'
                    : 'Fachada exclusiva para sua marca'}
                </small>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="plot-offer-group plot-website-group">
          <legend>Sua empresa já tem um site próprio?</legend>
          <div className="plot-plan-grid">
            {(['yes', 'no'] as const).map((answer) => (
              <label
                key={answer}
                className={
                  'plot-plan-option plot-website-option ' + (website === answer ? 'chosen' : '')
                }
              >
                <input
                  type="radio"
                  name="lot-website"
                  value={answer}
                  checked={website === answer}
                  onChange={() => setWebsite(answer)}
                />
                <span>{answer === 'yes' ? 'Sim' : 'Não'}</span>
              </label>
            ))}
          </div>
          {website === 'no' && (
            <p className="plot-website-note" role="status">
              Podemos ajudar sua empresa a ter seu próprio site. Conheça as opções pelo WhatsApp.
            </p>
          )}
        </fieldset>
        {quote.waiverAvailable && (
          <div className="plot-setup-promotion">
            <div className="plot-setup-heading">
              <Gift size={18} aria-hidden="true" />
              <strong>Implantação grátis com seu novo site</strong>
            </div>
            <div className="plot-bonus-price">
              <s>{priceBRL(quote.setup)}</s>
              <strong>{priceBRL(0)}</strong>
              <small>de implantação</small>
            </div>
            <p>
              Contratando a criação de uma página de apresentação da empresa junto ao lote.
              Desenvolvimento sob orçamento.
            </p>
          </div>
        )}
      </div>
      <div className="plot-offer-footer">
        <div className="plot-offer-total" aria-live="polite">
          <div>
            <small>
              {period === 'annual' ? 'Plano anual + implantação' : 'Primeiro mês + implantação'}
            </small>
            <strong>{priceBRL(quote.total)}</strong>
          </div>
          {quote.waiverAvailable && (
            <div className="plot-conditional-total">
              <small>Com implantação grátis*</small>
              <b>{priceBRL(quote.totalIfWaived)}</b>
              <small>*Criação do site à parte</small>
            </div>
          )}
        </div>
        {website === null ? (
          <button type="button" className="visit-site plot-request-disabled" disabled>
            <MessageCircle size={18} /> Solicitar contratação
          </button>
        ) : (
          <a
            className="visit-site"
            href={whatsappLink(
              config.city.contactPhone,
              lotQuoteMessage(plot, period, building, website),
            )}
            onClick={() =>
              track('lead_click', { lead_source: 'lot', lot_code: plot.code, lot_tier: plot.tier })
            }
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} /> Solicitar contratação
          </a>
        )}
        <small className="plot-offer-note">
          {website === null
            ? 'Informe se sua empresa já tem um site para continuar.'
            : 'Solicitação pelo WhatsApp, sujeita à disponibilidade. Sem cobrança no site.'}
        </small>
      </div>
    </section>
  );
}
