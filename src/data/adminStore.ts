import { VehicleType, SERVICES_LIST, TIME_SLOTS, formatCurrency } from "./servicesData";

export type BookingStage = 1 | 2 | 3 | 4 | 5;

export interface AdminBooking {
  id: string;
  code: string;
  licensePlate: string;
  vehicleType: VehicleType;
  serviceId: string;
  serviceName: string;
  originalPrice?: number;
  additionalServices?: string[];
  additionalPrice?: number;
  discountPercent?: number;
  promoCode?: string;
  price: number;
  day: string;
  appointmentDate?: string; // e.g. "2026-10-21" (YYYY-MM-DD)
  time: string;
  clientName: string;
  clientPhone: string;
  clientNotes?: string;
  isWalkIn: boolean; // True si llegó sin turno previo
  bay: string; // e.g. "Bahía 1 (Lavado)", "Bahía 2 (Secado/Detallado)", "Bahía 3 (Motos)"
  stage: BookingStage; // 1: Recepción, 2: En Lavado, 3: Detallado/Secado, 4: Listo para Retiro, 5: Entregado
  stageName: string;
  paymentMethod: "efectivo" | "nequi" | "daviplata" | "tarjeta" | "pendiente";
  isPaid: boolean;
  assignedEmployee?: string; // Nombre del lavador/operario que lo tomó o lavó
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_EMPLOYEES = [
  "Carlos Moreno",
  "Andrés Valencia",
  "Mateo Gómez",
  "Javier Ramírez",
  "Sebastián Castro",
];

export const STORAGE_KEY_EMPLOYEES = "exclusive_employees_list";

export function getStoredEmployees(): string[] {
  if (typeof window === "undefined") return DEFAULT_EMPLOYEES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EMPLOYEES);
    if (!raw) return DEFAULT_EMPLOYEES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((e) => String(e).trim()).filter(Boolean);
    }
  } catch (err) {
    console.error("Error reading stored employees:", err);
  }
  return DEFAULT_EMPLOYEES;
}

export function saveStoredEmployees(list: string[]): string[] {
  const cleaned = Array.from(new Set(list.map((e) => e.trim()).filter(Boolean)));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(cleaned));
    } catch (err) {
      console.error("Error saving stored employees:", err);
    }
  }
  return cleaned;
}

export async function syncEmployeesWithBackend(): Promise<string[]> {
  try {
    const res = await fetch("/api/employees", { cache: "no-store" });
    if (!res.ok) return getStoredEmployees();
    const data = await res.json();
    if (data.success && Array.isArray(data.employees) && data.employees.length > 0) {
      return saveStoredEmployees(data.employees);
    }
  } catch (err) {
    console.warn("Could not sync employees with backend:", err);
  }
  return getStoredEmployees();
}

export async function addEmployeeBackend(name: string): Promise<string[]> {
  const clean = name.trim();
  if (!clean) return getStoredEmployees();
  const current = getStoredEmployees();
  const optimistic = Array.from(new Set([...current, clean]));
  saveStoredEmployees(optimistic);

  try {
    const res = await fetch("/api/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: clean }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.employees)) {
        return saveStoredEmployees(data.employees);
      }
    }
  } catch (err) {
    console.error("Error adding employee:", err);
  }
  return optimistic;
}

export async function removeEmployeeBackend(name: string): Promise<string[]> {
  const clean = name.trim();
  const current = getStoredEmployees();
  const optimistic = current.filter((e) => e !== clean);
  saveStoredEmployees(optimistic);

  try {
    const res = await fetch("/api/employees", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: clean }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.employees)) {
        return saveStoredEmployees(data.employees);
      }
    }
  } catch (err) {
    console.error("Error removing employee:", err);
  }
  return optimistic;
}


export interface ExpenseItem {
  id: string;
  description: string;
  category: "insumos" | "servicios" | "nomina" | "mantenimiento" | "otro";
  paymentSource?: "efectivo" | "transferencia";
  amount: number;
  date: string; // e.g. "2026-10-20" or "Hoy"
  time: string;
  createdAt?: string; // ISO date string
  notes?: string;
}

export const STAGE_CONFIG: Record<BookingStage, { label: string; shortLabel: string; color: string; badgeClass: string }> = {
  1: {
    label: "En Espera / Recepción",
    shortLabel: "1. En Espera",
    color: "#f59e0b",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  2: {
    label: "En Bahía de Lavado",
    shortLabel: "2. Lavando",
    color: "#00f0ff",
    badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20 animate-pulse",
  },
  3: {
    label: "Detallado & Secado",
    shortLabel: "3. Secado",
    color: "#3b82f6",
    badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  4: {
    label: "¡Listo para Retiro!",
    shortLabel: "4. ¡Listo!",
    color: "#10b981",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  5: {
    label: "Entregado & Finalizado",
    shortLabel: "5. Entregado",
    color: "#64748b",
    badgeClass: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  },
};

const STORAGE_KEY_BOOKINGS = "exclusive_bookings";
const STORAGE_KEY_EXPENSES = "exclusive_admin_expenses";
const STORAGE_KEY_BLOCKED_SLOTS = "exclusive_blocked_slots";
const STORAGE_KEY_PROMO_ENABLED = "exclusive_promo_15_enabled";
const STORAGE_KEY_GLOBAL_SLOTS = "exclusive_custom_global_slots";
const STORAGE_KEY_DATE_SLOTS = "exclusive_custom_date_slots";
const STORAGE_KEY_SLOT_CAPACITY = "exclusive_slot_capacity";

// Helper: Accurate current Colombia time (UTC-5) across all platforms & browsers
export function getColombiaNow(): {
  hours: number;
  minutes: number;
  totalMinutes: number;
  isoDate: string;
} {
  const now = new Date();
  const colombiaMs = now.getTime() - 5 * 3600 * 1000;
  const d = new Date(colombiaMs);
  const hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const isoDate = `${y}-${m}-${day}`;
  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    isoDate,
  };
}

// Helper: Convert any time string ("08:30 AM", "8:30 a. m.", "14:20", "2:15 pm") to minutes since midnight
export function time12hToMinutes(timeStr: string): number {
  if (!timeStr) return 9999;
  // Normalize unicode non-breaking spaces and spaces, lowercase
  const clean = String(timeStr).replace(/[\u00a0\u202f\s]+/g, " ").trim().toLowerCase();

  // 12-hour match: "08:00 am", "8:00 a. m.", "02:30 pm", "2:30 p.m."
  const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*([ap])\.?\s*m?\.?$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const isPm = match12[3].toLowerCase() === "p";
    if (isPm && h < 12) h += 12;
    if (!isPm && h === 12) h = 0;
    return h * 60 + m;
  }

  // 24-hour match: "08:00", "14:30"
  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = parseInt(match24[1], 10);
    const m = parseInt(match24[2], 10);
    return h * 60 + m;
  }

  return 9999;
}

// Helper: Convert 24h ("14:20") or 12h ("2:20 pm") into standard "02:20 PM"
export function formatTo12HourSlot(input: string): string | null {
  const raw = (input || "").trim().toUpperCase();
  if (!raw) return null;

  const match12 = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    const h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${match12[3]}`;
  }

  const match24 = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h24 = parseInt(match24[1], 10);
    const m = parseInt(match24[2], 10);
    if (h24 < 0 || h24 > 23 || m < 0 || m > 59) return null;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${period}`;
  }

  return null;
}

// Helper: Generate slots by interval (20, 30, 45, 60 min) from startHour to endHour
export function generateIntervalSlots(
  intervalMinutes: 20 | 30 | 45 | 60,
  startHour = 8,
  endHour = 18
): string[] {
  const result: string[] = [];
  const startTotal = startHour * 60;
  const endTotal = endHour * 60;
  for (let mins = startTotal; mins <= endTotal - intervalMinutes; mins += intervalMinutes) {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const formatted = formatTo12HourSlot(
      `${h24.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`
    );
    if (formatted) result.push(formatted);
  }
  return result;
}

// Helper: Get active time slots for a specific date (or global default)
export function getSlotsForDate(dateIso?: string): Array<{ time: string; available: boolean }> {
  const defaultList = TIME_SLOTS.map((s) => s.time);
  if (typeof window === "undefined") {
    return defaultList.map((time) => ({ time, available: true }));
  }

  try {
    if (dateIso) {
      const byDateRaw = localStorage.getItem(STORAGE_KEY_DATE_SLOTS);
      if (byDateRaw) {
        const byDate = JSON.parse(byDateRaw);
        if (byDate && Array.isArray(byDate[dateIso]) && byDate[dateIso].length > 0) {
          const sorted = [...byDate[dateIso]].sort(
            (a, b) => time12hToMinutes(a) - time12hToMinutes(b)
          );
          return sorted.map((time: string) => ({ time, available: true }));
        }
      }
    }

    const globalRaw = localStorage.getItem(STORAGE_KEY_GLOBAL_SLOTS);
    if (globalRaw) {
      const parsed = JSON.parse(globalRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sorted = [...parsed].sort(
          (a, b) => time12hToMinutes(a) - time12hToMinutes(b)
        );
        return sorted.map((time: string) => ({ time, available: true }));
      }
    }
  } catch {
    // ignore
  }

  return defaultList.map((time) => ({ time, available: true }));
}

// Helper: Save slots for a specific date or globally for all days
export function saveSlotsConfiguration(
  slots: string[],
  dateIso?: string,
  applyToAllDays = false
): string[] {
  const uniqueSorted = Array.from(new Set(slots)).sort(
    (a, b) => time12hToMinutes(a) - time12hToMinutes(b)
  );

  if (typeof window !== "undefined") {
    try {
      if (applyToAllDays || !dateIso) {
        localStorage.setItem(STORAGE_KEY_GLOBAL_SLOTS, JSON.stringify(uniqueSorted));
        // If applying globally, also clear any override for the current date so it uses the new global template
        if (dateIso) {
          const byDateRaw = localStorage.getItem(STORAGE_KEY_DATE_SLOTS);
          if (byDateRaw) {
            const byDate = JSON.parse(byDateRaw);
            delete byDate[dateIso];
            localStorage.setItem(STORAGE_KEY_DATE_SLOTS, JSON.stringify(byDate));
          }
        }
      } else {
        const byDateRaw = localStorage.getItem(STORAGE_KEY_DATE_SLOTS);
        const byDate = byDateRaw ? JSON.parse(byDateRaw) : {};
        byDate[dateIso] = uniqueSorted;
        localStorage.setItem(STORAGE_KEY_DATE_SLOTS, JSON.stringify(byDate));
      }
      window.dispatchEvent(new Event("exclusive_schedule_changed"));
    } catch {
      // ignore
    }
  }

  return uniqueSorted;
}

export const CAR_BAY_CAPACITY = 2; // 2 bahías compartidas entre Automóvil y Camioneta
export const MOTO_BAY_CAPACITY = 3; // 3 bahías exclusivas para Motocicleta
export const TOTAL_BAY_CAPACITY = CAR_BAY_CAPACITY + MOTO_BAY_CAPACITY; // 5 bahías totales por hora

export interface SlotBayStatus {
  carsBooked: number;
  motosBooked: number;
  totalBooked: number;
  carCapacity: number;
  motoCapacity: number;
  totalCapacity: number;
  remainingCarBays: number;
  remainingMotoBays: number;
  remainingTotalBays: number;
  remainingForVehicle: number;
  capacityForVehicle: number;
  isManuallyBlocked: boolean;
  isAllBaysFull: boolean;
  isAvailableForVehicle: boolean;
  assignedBayName: string;
}

// Helper: Calculate per-slot availability separating 2 Car/SUV bays and 3 Motorcycle bays (5 total)
export function getSlotBayStatus(params: {
  bookings: any[];
  dateIso: string;
  fullDateString?: string;
  timeSlot: string;
  vehicleType?: VehicleType;
  blockedSlots?: string[];
  excludeBookingId?: string;
  excludeBookingCode?: string;
}): SlotBayStatus {
  const {
    bookings,
    dateIso,
    fullDateString,
    timeSlot,
    vehicleType = "carro",
    blockedSlots = [],
    excludeBookingId,
    excludeBookingCode,
  } = params;

  const isManuallyBlocked =
    blockedSlots.includes(timeSlot) ||
    (Boolean(dateIso) && blockedSlots.includes(`${dateIso}_${timeSlot}`));

  const slotBookings = (bookings || []).filter((b) => {
    if (!b) return false;
    if (excludeBookingId && (b.id === excludeBookingId || b.code === excludeBookingId)) return false;
    if (excludeBookingCode && b.code === excludeBookingCode) return false;
    const matchesDate =
      (Boolean(dateIso) && b.appointmentDate === dateIso) ||
      (Boolean(fullDateString) && b.day === fullDateString);
    return matchesDate && b.time === timeSlot && Number(b.stage || 1) < 5;
  });

  const carsBooked = slotBookings.filter(
    (b) => b.vehicleType !== "moto"
  ).length;
  const motosBooked = slotBookings.filter((b) => b.vehicleType === "moto").length;
  const totalBooked = carsBooked + motosBooked;

  const remainingCarBays = Math.max(0, CAR_BAY_CAPACITY - carsBooked);
  const remainingMotoBays = Math.max(0, MOTO_BAY_CAPACITY - motosBooked);
  const remainingTotalBays = remainingCarBays + remainingMotoBays;

  const isMoto = vehicleType === "moto";
  const remainingForVehicle = isMoto ? remainingMotoBays : remainingCarBays;
  const capacityForVehicle = isMoto ? MOTO_BAY_CAPACITY : CAR_BAY_CAPACITY;

  const isAllBaysFull = remainingCarBays === 0 && remainingMotoBays === 0;
  const isAvailableForVehicle = !isManuallyBlocked && remainingForVehicle > 0;

  const assignedBayName = isMoto
    ? `Bahía 3 (Motos - Cupo ${Math.min(MOTO_BAY_CAPACITY, motosBooked + 1)})`
    : `Bahía ${Math.min(CAR_BAY_CAPACITY, carsBooked + 1)} (Lavado Autos)`;

  return {
    carsBooked,
    motosBooked,
    totalBooked,
    carCapacity: CAR_BAY_CAPACITY,
    motoCapacity: MOTO_BAY_CAPACITY,
    totalCapacity: TOTAL_BAY_CAPACITY,
    remainingCarBays,
    remainingMotoBays,
    remainingTotalBays,
    remainingForVehicle,
    capacityForVehicle,
    isManuallyBlocked,
    isAllBaysFull,
    isAvailableForVehicle,
    assignedBayName,
  };
}

// Helper: Get simultaneous vehicle capacity per slot (5 total bays: 2 car + 3 moto)
export function getSlotCapacity(): number {
  return TOTAL_BAY_CAPACITY;
}

// Helper: Set simultaneous vehicle capacity per slot
export function setSlotCapacity(capacity: number): number {
  const safeCap = Math.max(1, Math.min(5, Math.round(capacity)));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY_SLOT_CAPACITY, String(safeCap));
      window.dispatchEvent(new Event("exclusive_schedule_changed"));
    } catch {
      // ignore
    }
  }
  return safeCap;
}

// Helper: Normalize license plate (strip spaces, hyphens and symbols)
export function normalizePlate(plate: string): string {
  return (plate || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Helper: Check if Inauguration 15% OFF Promo is globally enabled by Admin (permanently disabled)
export function getPromoEnabled(): boolean {
  return false;
}

// Helper: Toggle Inauguration 15% OFF Promo from Admin Panel
export function setPromoEnabled(enabled: boolean): boolean {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY_PROMO_ENABLED, enabled ? "true" : "false");
      window.dispatchEvent(new Event("exclusive_promo_changed"));
    } catch {
      // ignore
    }
  }
  return enabled;
}

const STORAGE_KEY_PRODUCTS_SECTION_ENABLED = "exclusive_products_section_enabled";

// Helper: Check if the Products Showcase Section is enabled on the user view
export function getProductsSectionEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = localStorage.getItem(STORAGE_KEY_PRODUCTS_SECTION_ENABLED);
    if (val === null) return true; // Enabled by default
    return val === "true";
  } catch {
    return true;
  }
}

// Helper: Toggle Products Showcase Section visibility from Financial Admin Panel (syncs to MongoDB too)
export function setProductsSectionEnabled(enabled: boolean): boolean {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY_PRODUCTS_SECTION_ENABLED, enabled ? "true" : "false");
      window.dispatchEvent(new Event("exclusive_products_visibility_changed"));
      fetch("/api/products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleSection: true, enabled }),
      }).catch(() => {});
    } catch {
      // ignore
    }
  }
  return enabled;
}

// Helper: Check if a license plate has already redeemed the one-time 15% OFF promo
export function hasPlateUsedPromo(
  plate: string,
  bookingsList?: AdminBooking[]
): { used: boolean; previousBooking?: AdminBooking } {
  const clean = normalizePlate(plate);
  if (clean.length < 4) return { used: false };

  const list = bookingsList || getStoredBookings();
  const found = list.find(
    (b) =>
      normalizePlate(b.licensePlate) === clean &&
      ((b.discountPercent && b.discountPercent > 0) ||
        b.promoCode === "INAUGURACION15")
  );

  return {
    used: Boolean(found),
    previousBooking: found,
  };
}

// Initial seed bookings (Empty for clean production/testing start from 0)
const INITIAL_DEMO_BOOKINGS: AdminBooking[] = [];

const INITIAL_DEMO_EXPENSES: ExpenseItem[] = [];

// Helper: Get all bookings
export function getStoredBookings(): AdminBooking[] {
  if (typeof window === "undefined") return INITIAL_DEMO_BOOKINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BOOKINGS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    if (parsed.length === 0) {
      return [];
    }

    // Sanitize each booking to guarantee valid stage and fields
    return parsed.map((b: any, index: number): AdminBooking => {
      const validStage = (b.stage && STAGE_CONFIG[b.stage as BookingStage])
        ? (Number(b.stage) as BookingStage)
        : 1;

      return {
        id: b.id || `b-stored-${index}-${Date.now()}`,
        code: b.code || `EXC-${Math.floor(1000 + Math.random() * 9000)}`,
        licensePlate: (b.licensePlate || "EXC-000").toUpperCase(),
        vehicleType: (b.vehicleType as VehicleType) || "carro",
        serviceId: b.serviceId || "lavado-full",
        serviceName: b.serviceName || "Lavado Full",
        originalPrice:
          typeof b.originalPrice === "number"
            ? b.originalPrice
            : Math.max(
                0,
                (typeof b.price === "number" ? b.price : 40000) -
                  (typeof b.additionalPrice === "number" ? b.additionalPrice : 0)
              ),
        additionalServices: Array.isArray(b.additionalServices) ? b.additionalServices : [],
        additionalPrice: typeof b.additionalPrice === "number" ? b.additionalPrice : 0,
        discountPercent: typeof b.discountPercent === "number" ? b.discountPercent : 0,
        promoCode: b.promoCode || "",
        price: typeof b.price === "number" ? b.price : 40000,
        day: b.day || "Hoy",
        time: b.time || "10:00 AM",
        clientName: b.clientName || "Cliente",
        clientPhone: b.clientPhone || "3100000000",
        clientNotes: b.clientNotes || "",
        isWalkIn: Boolean(b.isWalkIn),
        bay: b.bay || "Bahía 1 (Lavado)",
        stage: validStage,
        stageName: STAGE_CONFIG[validStage]?.label || "En Espera / Recepción",
        assignedEmployee: b.assignedEmployee || "",
        appointmentDate: b.appointmentDate || "",
        paymentMethod: b.paymentMethod || "pendiente",
        isPaid: Boolean(b.isPaid),
        createdAt: b.createdAt || new Date().toISOString(),
        updatedAt: b.updatedAt || new Date().toISOString(),
      };
    });
  } catch (err) {
    console.error("Error reading bookings:", err);
    return INITIAL_DEMO_BOOKINGS;
  }
}

// Helper: Save a new booking (Walk-in or Web)
export function saveNewBooking(booking: Omit<AdminBooking, "id" | "code" | "createdAt" | "updatedAt" | "stageName">): AdminBooking {
  const code = `EXC-${Math.floor(100000 + Math.random() * 900000)}`;
  const stageName = STAGE_CONFIG[booking.stage]?.label || "En Espera";
  const now = new Date().toISOString();

  const newBooking: AdminBooking = {
    ...booking,
    id: `b-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    code,
    stageName,
    createdAt: now,
    updatedAt: now,
  };

  const current = getStoredBookings();
  const updated = [newBooking, ...current.filter((b) => b.id !== newBooking.id && b.code !== newBooking.code)];

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    // Asynchronously sync to MongoDB backend
    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newBooking),
    }).catch(() => {});
  }

  return newBooking;
}

// Helper: Update booking stage, bay, payment and/or assigned employee
export function updateBookingStage(
  bookingId: string,
  newStage: BookingStage,
  newBay?: string,
  isPaid?: boolean,
  paymentMethod?: AdminBooking["paymentMethod"],
  assignedEmployee?: string
): AdminBooking[] {
  const current = getStoredBookings();
  let resolvedEmployee = assignedEmployee;

  const updated = current.map((b) => {
    if (b.id === bookingId || b.code === bookingId) {
      const emp = assignedEmployee !== undefined ? assignedEmployee : (b.assignedEmployee || "");
      resolvedEmployee = emp;
      return {
        ...b,
        stage: newStage,
        stageName: STAGE_CONFIG[newStage]?.label || b.stageName,
        bay: newBay || b.bay,
        isPaid: isPaid !== undefined ? isPaid : (newStage === 5 ? true : b.isPaid),
        paymentMethod: paymentMethod || b.paymentMethod,
        assignedEmployee: emp,
        updatedAt: new Date().toISOString(),
      };
    }
    return b;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    // Asynchronously update MongoDB backend
    const targetBooking = updated.find((b) => b.id === bookingId || b.code === bookingId);
    fetch("/api/bookings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: bookingId,
        stage: newStage,
        stageName: STAGE_CONFIG[newStage]?.label,
        bay: newBay || targetBooking?.bay,
        isPaid: targetBooking?.isPaid,
        paymentMethod: targetBooking?.paymentMethod,
        assignedEmployee: resolvedEmployee || targetBooking?.assignedEmployee || "",
      }),
    }).catch(() => {});
  }

  return updated;
}

// Helper: Update booking payment method and/or paid status
export function updateBookingPayment(
  bookingId: string,
  paymentMethod: AdminBooking["paymentMethod"],
  isPaid?: boolean
): AdminBooking[] {
  const current = getStoredBookings();
  const willBePaid = isPaid !== undefined ? isPaid : paymentMethod !== "pendiente";

  const updated = current.map((b) => {
    if (b.id === bookingId || b.code === bookingId) {
      return {
        ...b,
        paymentMethod,
        isPaid: willBePaid,
        updatedAt: new Date().toISOString(),
      };
    }
    return b;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    fetch("/api/bookings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: bookingId,
        paymentMethod,
        isPaid: willBePaid,
      }),
    }).catch(() => {});
  }

  return updated;
}

// Helper: Assign or update employee/washer for a booking
export function updateBookingEmployee(
  bookingId: string,
  employeeName: string
): AdminBooking[] {
  const current = getStoredBookings();
  const updated = current.map((b) => {
    if (b.id === bookingId || b.code === bookingId) {
      return {
        ...b,
        assignedEmployee: employeeName,
        updatedAt: new Date().toISOString(),
      };
    }
    return b;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    fetch("/api/bookings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: bookingId,
        assignedEmployee: employeeName,
      }),
    }).catch(() => {});
  }

  return updated;
}

// Helper: Update additional services, custom additional price, total price, and optional payment state on an existing booking
export function updateBookingAdditionalServices(params: {
  bookingId: string;
  additionalServices: string[];
  additionalPrice: number;
  paymentMethod?: AdminBooking["paymentMethod"];
  isPaid?: boolean;
}): AdminBooking[] {
  const { bookingId, additionalServices, additionalPrice, paymentMethod, isPaid } = params;
  const cleanAddPrice = Math.max(0, Math.round(Number(additionalPrice) || 0));
  const current = getStoredBookings();
  let updatedTarget: AdminBooking | undefined;

  const updated = current.map((b) => {
    if (b.id === bookingId || b.code === bookingId) {
      // Derive clean base wash name without old "+ ..." suffix
      const baseServiceObj = SERVICES_LIST.find((s) => s.id === b.serviceId && !s.isAdditional);
      const rawBaseName = baseServiceObj
        ? baseServiceObj.name
        : (b.serviceName || "Lavado").split(" + ")[0].trim();

      const nextServiceName =
        b.serviceId === "servicios-adicionales"
          ? additionalServices.length > 0
            ? `Adicionales: ${additionalServices.join(", ")}`
            : "Servicios Adicionales"
          : additionalServices.length > 0
          ? `${rawBaseName} + ${additionalServices.join(", ")}`
          : rawBaseName;

      const baseWashPrice =
        b.serviceId === "servicios-adicionales"
          ? 0
          : typeof b.originalPrice === "number"
          ? b.originalPrice
          : Math.max(0, (b.price || 0) - (b.additionalPrice || 0));

      const discountFactor =
        b.discountPercent && b.discountPercent > 0 ? 1 - b.discountPercent / 100 : 1;
      const effectiveBasePrice = Math.round(baseWashPrice * discountFactor);
      const nextTotalPrice = Math.max(0, effectiveBasePrice + cleanAddPrice);

      const nextPaymentMethod = paymentMethod !== undefined ? paymentMethod : b.paymentMethod;
      const nextIsPaid =
        isPaid !== undefined
          ? isPaid
          : paymentMethod !== undefined
          ? paymentMethod !== "pendiente"
          : b.isPaid;

      const nextBooking: AdminBooking = {
        ...b,
        serviceName: nextServiceName,
        originalPrice: baseWashPrice,
        additionalServices,
        additionalPrice: cleanAddPrice,
        price: nextTotalPrice,
        paymentMethod: nextPaymentMethod,
        isPaid: nextIsPaid,
        updatedAt: new Date().toISOString(),
      };
      updatedTarget = nextBooking;
      return nextBooking;
    }
    return b;
  });

  if (typeof window !== "undefined" && updatedTarget) {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    fetch("/api/bookings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: updatedTarget.id,
        code: updatedTarget.code,
        serviceName: updatedTarget.serviceName,
        originalPrice: updatedTarget.originalPrice,
        additionalServices: updatedTarget.additionalServices,
        additionalPrice: updatedTarget.additionalPrice,
        price: updatedTarget.price,
        paymentMethod: updatedTarget.paymentMethod,
        isPaid: updatedTarget.isPaid,
      }),
    }).catch(() => {});
  }

  return updated;
}

// Helper: Convert minutes since midnight back to 12h string (e.g. 420 -> "07:00 AM")
export function minutesTo12hString(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

// Helper: Check if a booking can be cancelled or rescheduled (>= 60 minutes before scheduled time)
export function getAppointmentModifyEligibility(booking: {
  appointmentDate?: string;
  day?: string;
  time?: string;
  stage?: number;
}): {
  canModify: boolean;
  minutesRemaining: number;
  deadlineTimeStr: string;
  isPast: boolean;
} {
  const colNow = getColombiaNow();
  const slotMinutes = time12hToMinutes(booking.time || "");
  if (slotMinutes === 9999) {
    return {
      canModify: false,
      minutesRemaining: 0,
      deadlineTimeStr: "--:--",
      isPast: true,
    };
  }

  let bookingIso = colNow.isoDate;
  if (booking.appointmentDate && /^\d{4}-\d{2}-\d{2}$/.test(booking.appointmentDate.trim())) {
    bookingIso = booking.appointmentDate.trim();
  } else if (booking.day) {
    // Parse Spanish day string like "Sábado, 14 de Nov"
    const monthNames = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    const matchDay = booking.day.toLowerCase().match(/(\d{1,2})\s+de\s+([a-záéíóú]{3})/);
    if (matchDay) {
      const dayNum = parseInt(matchDay[1], 10);
      const mIdx = monthNames.indexOf(matchDay[2].slice(0, 3));
      if (mIdx !== -1) {
        const [yNow] = colNow.isoDate.split("-").map(Number);
        bookingIso = `${yNow}-${String(mIdx + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      }
    }
  }

  const [yB, mB, dB] = bookingIso.split("-").map(Number);
  const [yT, mT, dT] = colNow.isoDate.split("-").map(Number);
  const utcB = Date.UTC(yB, mB - 1, dB);
  const utcT = Date.UTC(yT, mT - 1, dT);
  const diffDays = Math.round((utcB - utcT) / (1000 * 60 * 60 * 24));

  const minutesRemaining = diffDays * 1440 + (slotMinutes - colNow.totalMinutes);
  const deadlineTimeStr = minutesTo12hString(Math.max(0, slotMinutes - 60));
  const stageNum = Number(booking.stage) || 1;

  return {
    canModify: stageNum === 1 && minutesRemaining >= 60,
    minutesRemaining,
    deadlineTimeStr,
    isPast: minutesRemaining <= 0,
  };
}

// Helper: Reschedule booking to a new date & time
export async function rescheduleBooking(
  bookingId: string,
  bookingCode: string,
  newIsoDate: string,
  newDayLabel: string,
  newTime: string
): Promise<AdminBooking | null> {
  const current = getStoredBookings();
  let updatedTarget: AdminBooking | null = null;

  const updated = current.map((b) => {
    if (b.id === bookingId || b.code === bookingId || (bookingCode && b.code === bookingCode)) {
      const existingNotes = b.clientNotes || "";
      const hasRescheduleTag = existingNotes.includes("[Reprogramada]");
      const newNotes = hasRescheduleTag
        ? existingNotes
        : `${existingNotes ? existingNotes + " • " : ""}[Reprogramada]`;

      updatedTarget = {
        ...b,
        day: newDayLabel,
        appointmentDate: newIsoDate,
        time: newTime,
        clientNotes: newNotes,
        updatedAt: new Date().toISOString(),
      };
      return updatedTarget;
    }
    return b;
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    window.dispatchEvent(new Event("exclusive_schedule_changed"));

    try {
      await fetch("/api/bookings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: bookingId,
          code: bookingCode,
          day: newDayLabel,
          appointmentDate: newIsoDate,
          time: newTime,
          clientNotes: (updatedTarget as AdminBooking | null)?.clientNotes,
        }),
      });
    } catch {
      // Ignore network error if offline
    }
  }

  return updatedTarget;
}

// Helper: Delete / Cancel booking
export function deleteBooking(bookingId: string, bookingCode?: string): AdminBooking[] {
  const current = getStoredBookings();
  const target = current.find(
    (b) => b.id === bookingId || b.code === bookingId || (bookingCode && b.code === bookingCode)
  );
  const resolvedCode = bookingCode || target?.code || "";

  const updated = current.filter(
    (b) => b.id !== bookingId && b.code !== bookingId && (!resolvedCode || b.code !== resolvedCode)
  );

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(updated));
    window.dispatchEvent(new Event("exclusive_schedule_changed"));
    // Asynchronously delete in MongoDB backend
    fetch(
      `/api/bookings?id=${encodeURIComponent(bookingId)}&code=${encodeURIComponent(resolvedCode)}`,
      {
        method: "DELETE",
      }
    ).catch(() => {});
  }

  return updated;
}

// Helper: Get Expenses
export function getStoredExpenses(): ExpenseItem[] {
  if (typeof window === "undefined") return INITIAL_DEMO_EXPENSES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EXPENSES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

// Helper: Add Expense
export function saveExpense(expense: Omit<ExpenseItem, "id" | "time"> & { date?: string; time?: string }): ExpenseItem {
  const now = new Date();
  const colNow = getColombiaNow();
  const h12 = colNow.hours % 12 === 0 ? 12 : colNow.hours % 12;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const time = expense.time || `${pad(h12)}:${pad(colNow.minutes)} ${colNow.hours >= 12 ? "PM" : "AM"}`;
  const expenseDate = expense.date || colNow.isoDate;

  const newExpense: ExpenseItem = {
    ...expense,
    paymentSource: expense.paymentSource === "transferencia" ? "transferencia" : "efectivo",
    id: `exp-${Date.now()}`,
    date: expenseDate,
    time,
    createdAt: now.toISOString(),
  };

  const current = getStoredExpenses();
  const updated = [newExpense, ...current];

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(updated));
    // Asynchronously post to MongoDB backend
    fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newExpense),
    }).catch(() => {});
  }

  return newExpense;
}

// Helper: Sync with MongoDB backend
export async function syncWithBackend(): Promise<{ bookings: AdminBooking[]; expenses: ExpenseItem[] }> {
  try {
    const [resB, resE] = await Promise.all([
      fetch("/api/bookings"),
      fetch("/api/expenses"),
    ]);

    const dataB = await resB.json();
    const dataE = await resE.json();

    let bookings = getStoredBookings();
    if (dataB.success && Array.isArray(dataB.bookings)) {
      const serverMap = new Map<string, any>();
      for (const sb of dataB.bookings) {
        if (sb.code) serverMap.set(sb.code, sb);
        if (sb.id) serverMap.set(sb.id, sb);
      }

      // Preserve recent locally saved bookings (created in the last 60 seconds)
      // that may not yet be reflected in the MongoDB query due to network latency
      const recentLocal = bookings.filter((localB) => {
        if (serverMap.has(localB.code) || serverMap.has(localB.id)) return false;
        const createdMs = new Date(localB.createdAt || 0).getTime();
        const ageMs = Date.now() - createdMs;
        return ageMs < 60000;
      });

      bookings = [...recentLocal, ...dataB.bookings];
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(bookings));
      }
    }

    let expenses = getStoredExpenses();
    if (dataE.success && Array.isArray(dataE.expenses)) {
      const serverMap = new Map<string, any>();
      for (const se of dataE.expenses) {
        if (se.id) serverMap.set(se.id, se);
      }
      const recentLocal = expenses.filter((localE) => {
        if (serverMap.has(localE.id)) return false;
        const createdMs = new Date(localE.createdAt || 0).getTime();
        const ageMs = Date.now() - createdMs;
        return ageMs < 60000;
      });

      expenses = [...recentLocal, ...dataE.expenses];
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(expenses));
      }
    }

    return { bookings, expenses };
  } catch {
    return { bookings: getStoredBookings(), expenses: getStoredExpenses() };
  }
}

// Helper: WhatsApp Ready Notification Message Link
export function createWhatsAppReadyLink(booking: AdminBooking): string {
  const cleanPhone = booking.clientPhone.replace(/\D/g, "");
  // Default to Colombia +57 if 10 digits
  const phone = cleanPhone.length === 10 ? `57${cleanPhone}` : cleanPhone;

  const message = encodeURIComponent(
    `¡Hola ${booking.clientName}! 🚗✨\n\n` +
    `Te informamos desde *Exclusive AutoWash & Detailing Studio* que tu vehículo ya está listo para retiro:\n\n` +
    `📋 *Placa:* ${booking.licensePlate.toUpperCase()}\n` +
    `🧼 *Servicio:* ${booking.serviceName}\n` +
    `🏷️ *Código:* ${booking.code}\n` +
    `💰 *Total a Cancelar:* ${formatCurrency(booking.price)} (${booking.isPaid ? "✅ PAGADO" : "⏳ PENDIENTE DE PAGO"})\n\n` +
    `Puedes pasar a retirarlo en nuestra bahía de entrega. ¡Gracias por confiar en nosotros!`
  );

  return `https://wa.me/${phone}?text=${message}`;
}

// Helper: WhatsApp Receipt Link
export function createWhatsAppReceiptLink(booking: AdminBooking | any, hideFinancials?: boolean): string {
  const cleanPhone = (booking.clientPhone || "").replace(/\D/g, "");
  // Default to Colombia +57 if 10 digits
  const phone = cleanPhone.length === 10 ? `57${cleanPhone}` : cleanPhone;

  const financialLines = hideFinancials
    ? `📋 *Estado:* ${booking.stage === 5 ? "✅ ENTREGADO" : "🚿 EN SERVICIO TÉCNICO"}\n\n`
    : `💳 *Método de Pago:* ${(booking.paymentMethod || "Efectivo").toUpperCase()}\n` +
      `💰 *Total:* ${formatCurrency(booking.price || 0)} (${booking.isPaid ? "✅ PAGADO" : "⏳ PENDIENTE DE PAGO"})\n\n`;

  const message = encodeURIComponent(
    `🧾 *COMPROBANTE DE SERVICIO - EXCLUSIVE AUTOWASH*\n` +
    `-----------------------------------------\n` +
    `Hola ${booking.clientName || "Cliente"}, aquí tienes el comprobante de tu servicio:\n\n` +
    `🏷️ *Comprobante N°:* REC-${booking.code || "001"}\n` +
    `🚘 *Placa:* ${(booking.licensePlate || "").toUpperCase()}\n` +
    `✨ *Vehículo:* ${(booking.vehicleType || "Automóvil").toUpperCase()}\n` +
    `🧼 *Servicio:* ${booking.serviceName || "Lavado Premium"}\n` +
    `📍 *Bahía:* ${booking.bay || "Bahía 1"}\n` +
    `👤 *Lavador / Técnico:* ${booking.assignedEmployee || "Equipo Técnico Exclusive"}\n` +
    `📅 *Fecha:* ${booking.day || "Hoy"} - ${booking.time || "En curso"}\n` +
    financialLines +
    `-----------------------------------------\n` +
    `¡Gracias por confiar en Exclusive AutoWash & Detailing Studio!`
  );

  return `https://wa.me/${phone}?text=${message}`;
}
