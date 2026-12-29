import { isPublicService, type CompanyInput } from './city-config.ts';

export const SITE_ORIGIN = 'https://marcelandiadigital.com.br';
export const CITY_TITLE = 'Marcelândia Digital | Empresas e serviços de Marcelândia, MT';
export const CITY_DESCRIPTION =
  'Explore a cidade virtual 3D de Marcelândia, MT. Conheça empresas locais, acesse seus sites e WhatsApp e encontre serviços de utilidade pública.';
export const SHARE_IMAGE = SITE_ORIGIN + '/compartilhar.jpg';

export function entityPath(c: CompanyInput) {
  if (!/^[a-zA-Z0-9_-]+$/.test(c.id)) throw new Error('Identificador de página inválido: ' + c.id);
  return (isPublicService(c) ? 'servicos/' : 'empresas/') + encodeURIComponent(c.id) + '/';
}

export function entityUrl(c: CompanyInput) {
  return SITE_ORIGIN + '/' + entityPath(c);
}

export function sharedEntity<T extends CompanyInput>(url: URL, companies: readonly T[]): T | null {
  // Match the complete known path, including its section; support a repository subdirectory.
  const path = url.pathname.replace(/\/+$/, '') + '/';
  const match = companies.find((c) => path.endsWith('/' + entityPath(c)));
  if (match) return match;
  // Query links are also useful for the local Vite development server and older shares.
  const id = url.searchParams.get('empresa') || url.searchParams.get('servico');
  return companies.find((c) => c.id === id) || null;
}

export function entityTitle(c: CompanyInput) {
  return c.name + ' em Marcelândia, MT | Marcelândia Digital';
}

export function entityDescription(c: CompanyInput) {
  return c.description + ' Conheça ' + c.name + ' na Marcelândia Digital.';
}
