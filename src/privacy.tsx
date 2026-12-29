import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { analyticsAvailable, getConsent, initAnalytics, setConsent } from './analytics';
export function Privacy({
  open,
  onClose,
  onGranted,
}: {
  open: boolean;
  onClose: () => void;
  onGranted?: () => void;
}) {
  const [choice, setChoice] = useState(getConsent);
  useEffect(() => {
    initAnalytics();
  }, []);
  const needsChoice = analyticsAvailable && choice === 'unset';
  if (!open && !needsChoice) return null;
  function choose(value: 'granted' | 'denied') {
    setChoice(value);
    setConsent(value);
    if (value === 'granted') onGranted?.();
    onClose();
  }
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
        Usamos uma preferência local para lembrar seu percurso pela cidade.{' '}
        {analyticsAvailable
          ? 'Com sua autorização, o Google Analytics mede visitas e interações com empresas e lotes. Você pode explorar a cidade sem aceitar.'
          : 'As métricas de tráfego ainda não estão ativadas.'}
      </p>
      {analyticsAvailable && (
        <>
          <p className="privacy-sub">
            A medição é opcional, sem personalização de anúncios. Você pode alterar a escolha a
            qualquer momento.
          </p>
          <div className="privacy-actions">
            <button
              onClick={() => choose('denied')}
              className={choice === 'denied' ? 'chosen' : ''}
            >
              Recusar métricas
            </button>
            <button
              onClick={() => choose('granted')}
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
      <small>
        Saiba mais:{' '}
        <a href="https://policies.google.com/privacy?hl=pt-BR" target="_blank" rel="noreferrer">
          Privacidade do Google
        </a>
      </small>
    </section>
  );
}
