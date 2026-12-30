import React from 'react';
import { Phone } from 'lucide-react';
import { formatEmergencyPhone, type EmergencyContact, localEmergency } from './emergency';

export function EmergencyContacts({ contacts }: { contacts: readonly EmergencyContact[] }) {
  if (!contacts.length) return null;
  return (
    <div className="local-emergency-contacts">
      <h4>Contatos complementares</h4>
      {contacts.map((contact) => (
        <div className="local-emergency-contact" key={contact.id}>
          <strong>{contact.name}</strong>
          <a className="health-link" href={'tel:' + contact.phone}>
            <Phone size={15} aria-hidden="true" /> {formatEmergencyPhone(contact.phone)}
          </a>
          <p>{contact.note}</p>
          <a
            className="local-emergency-source"
            href={contact.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Fonte: {contact.sourceName}
          </a>
        </div>
      ))}
      <p className="local-emergency-date">
        Fontes consultadas em {localEmergency.verifiedOn.split('-').reverse().join('/')}.
      </p>
    </div>
  );
}
