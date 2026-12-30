import React, { useId, useRef } from 'react';
import { Phone } from 'lucide-react';
import { formatEmergencyPhone, type EmergencyContact, localEmergency } from './emergency';

/** The first click only opens a warning. The explicit confirmation opens the phone dialer. */
export function EmergencyCall({
  href,
  className,
  ariaLabel,
  children,
}: {
  href: string;
  className: string;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => {
          if (typeof dialog.current?.showModal === 'function') {
            if (!dialog.current.open) dialog.current.showModal();
          } else if (
            window.confirm(
              'Não faça trotes! Ligações falsas atrasam o socorro e podem colocar vidas em risco. Ligar agora?',
            )
          ) {
            window.location.href = href;
          }
        }}
      >
        {children}
      </button>
      <dialog
        className="emergency-warning"
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={messageId}
      >
        <h3 id={titleId}>Não faça trotes!</h3>
        <p id={messageId}>
          Ligações falsas atrasam o socorro e podem colocar vidas em risco. Ligue apenas quando
          necessário.
        </p>
        <div className="emergency-warning-actions">
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancelar
          </button>
          <a href={href} onClick={() => dialog.current?.close()}>
            <Phone size={16} aria-hidden="true" /> Ligar agora
          </a>
        </div>
      </dialog>
    </>
  );
}

export function EmergencyContacts({ contacts }: { contacts: readonly EmergencyContact[] }) {
  if (!contacts.length) return null;
  const sources = Array.from(new Map(contacts.map((c) => [c.sourceUrl, c.sourceName])));
  return (
    <div className="local-emergency-contacts">
      <h4>Outros contatos</h4>
      {contacts.map((contact) => (
        <div className="local-emergency-contact" key={contact.id}>
          <strong>{contact.name}</strong>
          {contact.category === 'health' ? (
            <a className="health-link" href={'tel:' + contact.phone}>
              <Phone size={15} aria-hidden="true" /> {formatEmergencyPhone(contact.phone)}
            </a>
          ) : (
            <EmergencyCall
              className="health-link"
              href={'tel:' + contact.phone}
              ariaLabel={'Ligar para ' + contact.name + ', ' + formatEmergencyPhone(contact.phone)}
            >
              <Phone size={15} aria-hidden="true" /> {formatEmergencyPhone(contact.phone)}
            </EmergencyCall>
          )}
          <p>{contact.note}</p>
        </div>
      ))}
      <details className="local-emergency-sources">
        <summary>Fontes</summary>
        {sources.map(([url, name]) => (
          <a
            className="local-emergency-source"
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {name}
          </a>
        ))}
        <p className="local-emergency-date">
          Consulta: {localEmergency.verifiedOn.split('-').reverse().join('/')}.
        </p>
      </details>
    </div>
  );
}
