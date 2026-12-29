import raw from '../config/city.json' with { type: 'json' };
import { compileCity, whatsappLink, type Company, type Plot, type Taxi } from './city-config.ts';
export type { Company, Plot, Taxi, Environment } from './city-config.ts';
export type Sector = string;
const compiled = compileCity(raw);
export const {
  config,
  companies,
  commercialCompanies,
  publicServices,
  taxis,
  environments,
  plots,
  vacantPlots,
  closedPlots,
  cityBounds,
} = compiled;
export const sectors = config.sectors;
const message = (text: string) => whatsappLink(config.city.contactPhone, text);
export const contact = message(
  'Olá! Tenho interesse em fazer parte da ' + config.city.name + '. Gostaria de saber mais.',
);
export const plotContact = (p: Plot) =>
  message(
    'Olá! Tenho interesse no ' +
      p.name +
      ' da ' +
      config.city.name +
      '. Gostaria de conhecer as opções para minha empresa.',
  );
export const logoUrl = (company: Company) =>
  company.logo ? import.meta.env.BASE_URL + company.logo : undefined;

export const companyContact = (c: Company) =>
  c.whatsapp
    ? whatsappLink(
        c.whatsapp,
        'Olá! Encontrei ' + c.name + ' na Marcelândia Digital. Gostaria de mais informações.',
      )
    : undefined;
export const taxiContact = (t: Taxi) =>
  whatsappLink(
    t.whatsapp,
    'Olá, ' +
      t.name +
      '! Encontrei seu serviço na Marcelândia Digital. Gostaria de informações sobre seus serviços de transporte.',
  );
