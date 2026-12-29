import rates from '../config/commercial.json' with { type: 'json' };
import type { Plot } from './city-config';

export const commercialRates = rates;
export type BuildingChoice = keyof typeof rates.buildings;
export type PlanPeriod = 'monthly' | 'annual';
export type WebsiteAnswer = 'yes' | 'no';

export const priceBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);

export function quoteLot(tier: Plot['tier'], period: PlanPeriod, building: BuildingChoice) {
  const lot = rates.lots[tier];
  const setup = rates.buildings[building].setup;
  const subscription = lot[period];
  const waiverAvailable = rates.launch.waiveBuildingSetupWithLP;
  const annualRegular = lot.monthly * 12;
  const advertisingMonthly =
    tier === 'premium' ? rates.advertising.combined : rates.advertising.billboard;

  return {
    subscription,
    setup,
    total: subscription + setup,
    waiverAvailable,
    totalIfWaived: waiverAvailable ? subscription : subscription + setup,
    annualRegular,
    annualSavings: annualRegular - lot.annual,
    installment: lot.annual / rates.launch.annualInstallments,
    launchBonus: tier === 'premium' ? 'outdoor + avião puxa-faixa' : 'outdoor',
    launchBonusValue: advertisingMonthly * rates.launch.advertisingMonths,
  };
}

export function lotQuoteMessage(
  plot: Pick<Plot, 'code' | 'tier'>,
  period: PlanPeriod,
  building: BuildingChoice,
  website: WebsiteAnswer,
) {
  const quote = quoteLot(plot.tier, period, building);
  const lines = [
    'Olá, João! Tenho interesse em contratar um lote na Marcelândia Digital.',
    '',
    'Lote: ' + plot.code + ' (' + (plot.tier === 'premium' ? 'premium' : 'convencional') + ')',
    'Plano: ' + (period === 'annual' ? 'anual' : 'mensal') + ' - ' + priceBRL(quote.subscription),
    ...(period === 'annual'
      ? [
          'Pagamento do plano anual: até ' +
            rates.launch.annualInstallments +
            'x de ' +
            priceBRL(quote.installment),
        ]
      : []),
    'Edifício: ' + rates.buildings[building].name,
    'Implantação: ' + priceBRL(quote.setup),
    'Minha empresa já tem um site próprio? ' + (website === 'yes' ? 'Sim' : 'Não'),
    ...(website === 'no' ? ['Gostaria de conhecer as opções de desenvolvimento de site.'] : []),
    'Valor inicial do lote (com implantação): ' + priceBRL(quote.total),
    ...(quote.waiverAvailable
      ? [
          'Promoção: implantação grátis se contratar uma página de apresentação junto ao lote. Desenvolvimento sob orçamento.',
        ]
      : []),
    'Benefício de lançamento: ' +
      rates.launch.advertisingMonths +
      ' meses de ' +
      quote.launchBonus +
      ' grátis.',
    '',
    'Gostaria de confirmar disponibilidade e condições.',
  ];
  return lines.join('\n');
}
