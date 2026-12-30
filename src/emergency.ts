import raw from '../config/emergency.json' with { type: 'json' };

/** National emergency channels, shown by illustrative vehicles rather than live dispatch. */
export const PUBLIC_SECTOR = 'utilidade-publica';
export type EmergencyVehicle = {
  id: string;
  kind: 'ambulance' | 'police' | 'fire';
  name: string;
  subtitle: string;
  description: string;
  phone: '192' | '190' | '193';
  color: string;
  speed: number;
  routeOffset: number;
};
export const emergencyVehicles: EmergencyVehicle[] = [
  {
    id: 'emergency-ambulance',
    kind: 'ambulance',
    name: 'SAMU 192',
    subtitle: 'Urgência e emergência médica',
    description:
      'Acione em emergências médicas que necessitem de atendimento urgente, como suspeita de infarto ou AVC, perda de consciência e acidente grave.',
    phone: '192',
    color: '#da6b28',
    speed: 5.2,
    routeOffset: 0.34,
  },
  {
    id: 'emergency-police',
    kind: 'police',
    name: 'Polícia Militar',
    subtitle: 'Emergências de segurança pública',
    description: 'Acione em situações de perigo imediato, violência ou crimes em andamento.',
    phone: '190',
    color: '#315b91',
    speed: 5.2,
    routeOffset: 0.57,
  },
  {
    id: 'emergency-fire',
    kind: 'fire',
    name: 'Corpo de Bombeiros',
    subtitle: 'Incêndios e salvamentos',
    description:
      'Acione em incêndios, resgates, acidentes com vítimas e outras situações que exijam salvamento.',
    phone: '193',
    color: '#bc273c',
    speed: 5.2,
    routeOffset: 0.81,
  },
];
export const emergencyPhoneHref = (vehicle: EmergencyVehicle) => 'tel:' + vehicle.phone;
export const isEmergencyVehicle = (id: string) => id.startsWith('emergency-');

export type EmergencyCategory = EmergencyVehicle['kind'] | 'health';
export type EmergencyContact = {
  id: string;
  category: EmergencyCategory;
  name: string;
  phone: string;
  note: string;
  sourceName: string;
  sourceUrl: string;
};

type LocalEmergencyConfig = { verifiedOn: string; contacts: EmergencyContact[] };

export function validateEmergencyConfig(data: unknown): asserts data is LocalEmergencyConfig {
  const value = data as LocalEmergencyConfig | null;
  const fail = () => {
    throw Error('config/emergency.json: revise os contatos, telefones e fontes oficiais.');
  };
  if (
    !value ||
    typeof value.verifiedOn !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.verifiedOn) ||
    !Number.isFinite(Date.parse(value.verifiedOn)) ||
    new Date(value.verifiedOn).toISOString().slice(0, 10) !== value.verifiedOn ||
    !Array.isArray(value.contacts)
  )
    fail();
  const ids = new Set<string>();
  for (const c of value!.contacts) {
    if (
      !c ||
      !['ambulance', 'police', 'fire', 'health'].includes(c.category) ||
      !/^[a-z0-9-]+$/.test(c.id || '') ||
      ids.has(c.id) ||
      !/^\+55\d{10,11}$/.test(c.phone || '') ||
      ![c.name, c.note, c.sourceName, c.sourceUrl].every((v) => typeof v === 'string' && v.trim())
    )
      fail();
    try {
      const url = new URL(c.sourceUrl);
      if (url.protocol !== 'https:' || url.username || url.password) fail();
    } catch {
      fail();
    }
    ids.add(c.id);
  }
}

validateEmergencyConfig(raw);
export const localEmergency: LocalEmergencyConfig = raw;

export const emergencyContactsFor = (category: EmergencyCategory) =>
  localEmergency.contacts.filter((contact) => contact.category === category);

export function formatEmergencyPhone(phone: string): string {
  return phone.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
}
