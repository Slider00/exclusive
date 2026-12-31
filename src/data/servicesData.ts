export type VehicleType = "carro" | "camioneta" | "moto" | "taxi";

export interface AdditionalServiceOption {
  id: string;
  name: string;
}

export const ADDITIONAL_SERVICES_OPTIONS: AdditionalServiceOption[] = [
  { id: "limpieza-interior-full", name: "Limpieza de Interior full" },
  { id: "polichada", name: "Polichada" },
  { id: "lavado-chasis", name: "Lavado de Chasis" },
  { id: "brillada", name: "Brillada" },
  { id: "desmanchada", name: "Desmanchada" },
  { id: "brillada-desmanchada", name: "Brillada + desmanchada" },
  { id: "limpieza-motor-full", name: "Limpieza de motor full" },
];

export interface ServiceItem {
  id: string;
  name: string;
  category: "carro" | "camioneta" | "moto" | "taxi" | "todos";
  tagline: string;
  description: string;
  durationMinutes: number;
  prices: {
    carro: number;
    camioneta: number;
    moto: number;
    taxi: number;
  };
  features: string[];
  isPopular?: boolean;
  isPremium?: boolean;
  isAdditional?: boolean;
}

export const SERVICES_LIST: ServiceItem[] = [
  {
    id: "lavada-sencilla",
    name: "Lavado Sencillo",
    category: "todos",
    tagline: "Limpieza exterior e interior rápida, cuidadosa y efectiva para Auto o SUV",
    description: "Lavado exterior completo con espuma activa, secado en microfibra y aire a presión, aspirada interior, aromatizante exclusivo, brillo en llantas y vidrios exteriores.",
    durationMinutes: 35,
    prices: {
      carro: 30000,
      camioneta: 50000,
      moto: 0,
      taxi: 0,
    },
    features: [
      "Lavado exterior completo con espuma activa",
      "Secado con toalla de microfibra y aire a presión",
      "Aspirada interior",
      "Aromatizante exclusivo de larga duración",
      "Hidratación y brillo protector en llantas",
      "Limpieza de vidrios exteriores",
    ],
  },
  {
    id: "lavada-full",
    name: "Lavado Full",
    category: "todos",
    tagline: "El servicio más completo: limpieza profunda interior, exterior y motor",
    description: "Lavado exterior completo con espuma activa, aspirado profundo de piso, cojinería y baúl, hidratación de tablero y consola, más limpieza técnica del motor con desengrasante dieléctrico.",
    durationMinutes: 65,
    prices: {
      carro: 45000,
      camioneta: 75000,
      moto: 0,
      taxi: 0,
    },
    isPopular: true,
    features: [
      "Lavado exterior completo con espuma activa",
      "Secado con toalla de microfibra y aire a presión",
      "Aspirado profundo de piso, cojinería y baúl",
      "Limpieza e hidratación de tablero, puertas y consola",
      "Limpieza interior y exterior de vidrios",
      "Aromatizante exclusivo de larga duración",
      "Limpieza técnica del compartimiento del motor con desengrasante dieléctrico e hidratación de partes plásticas",
      "Secado con aire a presión e hidratación de mangueras y plásticos",
    ],
  },
  {
    id: "taxi-sencilla",
    name: "Lavado Sencillo — Taxi",
    category: "taxi",
    tagline: "Tarifa especial para taxis: limpieza rápida, impecable y lista para rodar",
    description: "Lavado exterior completo con espuma activa, secado en microfibra y aire a presión, aspirada interior, aromatizante exclusivo, brillo en llantas y vidrios exteriores.",
    durationMinutes: 30,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 0,
      taxi: 25000,
    },
    features: [
      "Lavado exterior completo con espuma activa",
      "Secado con toalla de microfibra y aire a presión",
      "Aspirada interior",
      "Aromatizante exclusivo de larga duración",
      "Hidratación y brillo protector en llantas",
      "Limpieza de vidrios exteriores",
    ],
  },
  {
    id: "taxi-full",
    name: "Lavado Full — Taxi",
    category: "taxi",
    tagline: "Tarifa especial para taxis: limpieza profunda interior, exterior y motor",
    description: "Lavado exterior completo con espuma activa, aspirado profundo de piso, cojinería y baúl, hidratación de tablero y consola, más limpieza técnica del motor con desengrasante dieléctrico.",
    durationMinutes: 60,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 0,
      taxi: 45000,
    },
    isPopular: true,
    features: [
      "Lavado exterior completo con espuma activa",
      "Secado con toalla de microfibra y aire a presión",
      "Aspirado profundo de piso, cojinería y baúl",
      "Limpieza e hidratación de tablero, puertas y consola",
      "Limpieza interior y exterior de vidrios",
      "Aromatizante exclusivo de larga duración",
      "Limpieza técnica del compartimiento del motor con desengrasante dieléctrico e hidratación de partes plásticas",
      "Secado con aire a presión e hidratación de mangueras y plásticos",
    ],
  },
  {
    id: "moto-bajo-basico",
    name: "Moto Pequeña — Sencilla",
    category: "moto",
    tagline: "Lavado sencillo cuidadoso para motocicletas pequeñas / bajo cilindraje",
    description: "Lavado exterior completo con espuma activa pH neutro, secado con toalla de microfibra y aire a presión, más hidratación y brillo protector en llantas.",
    durationMinutes: 30,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 25000,
      taxi: 0,
    },
    features: [
      "Lavado exterior completo con espuma activa pH neutro",
      "Limpieza cuidadosa de carenajes, tanque y rines",
      "Secado con toalla de microfibra y aire a presión",
      "Hidratación y brillo protector en llantas",
    ],
  },
  {
    id: "moto-bajo-full",
    name: "Moto Pequeña — Full",
    category: "moto",
    tagline: "Spa completo y detallado profundo para motocicletas pequeñas / bajo cilindraje",
    description: "Limpieza integral con espuma activa, desengrasado técnico de motor y kit de arrastre, secado con aire a presión e hidratación protectora de plásticos y partes negras.",
    durationMinutes: 45,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 40000,
      taxi: 0,
    },
    isPopular: true,
    features: [
      "Lavado exterior completo con espuma activa pH neutro",
      "Desengrasado técnico de motor, rines y kit de arrastre",
      "Secado con toalla de microfibra y aire a presión",
      "Hidratación de plásticos negros, comandos y mangueras",
      "Realce de brillo en pintura, tanque y llantas",
    ],
  },
  {
    id: "moto-alto-basico",
    name: "Moto Grande — Sencilla",
    category: "moto",
    tagline: "Lavado sencillo especializado para motocicletas grandes / alto cilindraje",
    description: "Lavado detallado con espuma activa pH neutro sin contacto agresivo, secado con microfibra y aire a presión, cuidando carenajes, rines y partes delicadas.",
    durationMinutes: 35,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 35000,
      taxi: 0,
    },
    features: [
      "Lavado exterior completo con espuma activa pH neutro",
      "Limpieza detallada de rines, tijera, carenajes y mordazas",
      "Secado con toalla de microfibra y aire a presión",
      "Hidratación y brillo protector en llantas sin afectar la banda de rodadura",
    ],
  },
  {
    id: "moto-alto-full",
    name: "Moto Grande — Full",
    category: "moto",
    tagline: "Spa premium y detallado técnico para motocicletas grandes / alto cilindraje",
    description: "Limpieza minuciosa de motor con desengrasante dieléctrico, cuidado de kit de arrastre, hidratación de plásticos y mangueras, y realce de brillo tipo showroom.",
    durationMinutes: 60,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 50000,
      taxi: 0,
    },
    isPopular: true,
    features: [
      "Lavado exterior completo con espuma activa pH neutro",
      "Desengrasado técnico dieléctrico de motor, rines y kit de arrastre",
      "Secado con toalla de microfibra y aire a presión",
      "Hidratación UV de plásticos negros, mangueras, comandos y sillín",
      "Realce de brillo en pintura, tanque, cúpula y partes cromadas",
    ],
  },
  {
    id: "desmanchada-brillada",
    name: "Desmanchada y Brillada",
    category: "todos",
    tagline: "Servicio adicional de restauración de brillo y eliminación de manchas",
    description: "Tratamiento especializado para remover contaminación, manchas difíciles y opacidad de la pintura, devolviendo profundidad de color y acabado espejo.",
    durationMinutes: 90,
    prices: {
      carro: 0,
      camioneta: 0,
      moto: 0,
      taxi: 0,
    },
    isPremium: true,
    isAdditional: true,
    features: [
      "Descontaminación y remoción de manchas adheridas en la pintura",
      "Brillado técnico para restaurar profundidad y reflejo espejo",
      "Aplicación de protección selladora de alto brillo",
      "Acabado profesional con microfibras de alto gramaje",
    ],
  },
];

export const TIME_SLOTS = [
  { time: "08:00 AM", available: true },
  { time: "09:00 AM", available: true },
  { time: "10:00 AM", available: true },
  { time: "11:00 AM", available: true },
  { time: "12:00 PM", available: true },
  { time: "01:30 PM", available: true },
  { time: "02:30 PM", available: true },
  { time: "03:30 PM", available: true },
  { time: "04:30 PM", available: true },
  { time: "05:30 PM", available: true },
];

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Configuración general del negocio y contacto directo por WhatsApp
export const BUSINESS_CONFIG = {
  name: "Exclusive Detallado de Vehículos - Spa de Motos y Autos",
  shortName: "Exclusive Spa de Motos y Autos",
  phone: "+57 323 311 8393",
  // Número oficial de WhatsApp (con código de país 57)
  whatsappNumber: "573233118393",
  address: "Calle 28 #74A-10 Belén Granadas",
  slogan: "Calidad, Rapidez y Estilo",
  openingDate: "21 de Noviembre",
  discountPromo: "",
  defaultWhatsAppMessage: "Hola Exclusive Detallado de Vehículos, me gustaría agendar una lavada para mi vehículo.",
};
