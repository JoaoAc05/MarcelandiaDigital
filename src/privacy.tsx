import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { analyticsAvailable } from './analytics';
import type { Consent } from './analytics-policy';
export function Privacy({
  open,
  onClose,
  choice,
  onChoice,
}: {
  open: boolean;
  onClose: () => void;
  choice: Consent;
  onChoice: (value: 'granted' | 'denied') => void;
}) {
  const needsChoice = analyticsAvailable && choice === 'unset';
  if (!open && !needsChoice) return null;
  return (
    <section className="privacy-panel" role="region" aria-label="Privacidade e cookies">
      <div className="privacy-heading">
        <ShieldCheck size={22} />
        <strong>Privacidade e cookies</strong>
        {open && !needsChoice && (
          <button className="privacy-close" onClick={onClose} aria-label="Fechar preferências">
            <X size={19} />
          </button>
        )}
      </div>
      <p>
        {analyticsAvailable
          ? 'Ajude a fortalecer o comércio de Marcelândia! Com sua autorização, usamos cookies do Google Analytics para medir visitas, aberturas de empresas e cliques nos sites e WhatsApp.'
          : 'As métricas de acesso estão desativadas neste ambiente.'}
      </p>
      {analyticsAvailable && (
        <>
          <p>
            Essas informações ajudam a melhorar a cidade digital e a apresentar aos empresários
            relatórios estatísticos de acesso e interesse, sem compartilhar dados individuais com
            eles.
          </p>
          <p className="privacy-sub">
            A medição é opcional e não é usada para personalizar anúncios. Você pode explorar toda a
            cidade, aceitar ou recusar e mudar sua escolha em Privacidade a qualquer momento.
          </p>
          <div className="privacy-actions">
            <button
              onClick={() => onChoice('denied')}
              className={choice === 'denied' ? 'chosen' : ''}
            >
              Recusar métricas
            </button>
            <button
              onClick={() => onChoice('granted')}
              className={choice === 'granted' ? 'chosen' : ''}
            >
              Aceitar métricas
            </button>
          </div>
        </>
      )}
      {!analyticsAvailable && (
        <button className="privacy-dismiss" onClick={onClose}>
          Fechar
        </button>
      )}
      <small className="privacy-local">
        Salvamos neste navegador as preferências e o progresso da visita, mesmo sem métricas.
      </small>
      <small>
        Saiba mais:{' '}
        <a href="https://policies.google.com/privacy?hl=pt-BR" target="_blank" rel="noreferrer">
          Privacidade do Google
        </a>
      </small>
    </section>
  );
}
