"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Clock, ShieldCheck, Droplets, Car, Truck, Bike, UserCheck } from "lucide-react";
import {
  AdminBooking,
  STAGE_CONFIG,
  BookingStage,
  getStoredBookings,
  getColombiaNow,
} from "@/data/adminStore";

interface BayCardData {
  bayId: string;
  bayTitle: string;
  category: "auto" | "moto";
  status: "ocupada" | "disponible";
  plate?: string;
  vehicleLabel: string;
  vehicleType: "carro" | "camioneta" | "moto" | "taxi";
  serviceName: string;
  stageLabel: string;
  stageNum?: number;
  metaText: string;
}

export default function LiveStudioStatusStrip() {
  const [liveBookings, setLiveBookings] = useState<AdminBooking[]>([]);
  const [todayColombiaIso, setTodayColombiaIso] = useState<string>("");

  const fetchRealTimeBays = useCallback(async () => {
    const colNow = getColombiaNow();
    setTodayColombiaIso(colNow.isoDate);

    // 1. Read local bookings immediately
    const localList = getStoredBookings();

    // 2. Fetch live bookings from MongoDB API
    try {
      const res = await fetch("/api/bookings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.bookings)) {
          setLiveBookings(data.bookings);
          localStorage.setItem("exclusive_bookings", JSON.stringify(data.bookings));
          return;
        }
      }
    } catch {
      // Fallback to localStorage if offline
    }

    setLiveBookings(localList);
  }, []);

  useEffect(() => {
    fetchRealTimeBays();
    const interval = setInterval(fetchRealTimeBays, 6000);

    const handleSync = () => fetchRealTimeBays();
    window.addEventListener("exclusive_schedule_changed", handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      clearInterval(interval);
      window.removeEventListener("exclusive_schedule_changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [fetchRealTimeBays]);

  // Helper to resolve booking date in Colombia (YYYY-MM-DD)
  const resolveBookingIso = (b: AdminBooking): string => {
    if (b.isWalkIn && b.createdAt) {
      const ms = new Date(b.createdAt).getTime();
      if (!isNaN(ms)) {
        const d = new Date(ms - 5 * 3600 * 1000);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
          d.getUTCDate()
        ).padStart(2, "0")}`;
      }
    }
    if (b.appointmentDate && /^\d{4}-\d{2}-\d{2}$/.test(b.appointmentDate.trim())) {
      return b.appointmentDate.trim();
    }
    if (b.createdAt) {
      const ms = new Date(b.createdAt).getTime();
      if (!isNaN(ms)) {
        const d = new Date(ms - 5 * 3600 * 1000);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
          d.getUTCDate()
        ).padStart(2, "0")}`;
      }
    }
    return "";
  };

  // Filter vehicles currently active in the bays (stages 2, 3, 4, or stage 1 scheduled for today)
  // Stage 5 (Entregado & Finalizado) is excluded because those vehicles already left the studio
  const activeInStudio = liveBookings
    .filter((b) => {
      const st = Number(b.stage) || 1;
      if (st >= 5) return false;
      // Vehicles in stage 2 (En Lavado), 3 (Detallado/Secado), or 4 (Listo para Retiro) are physically in the bays
      if (st === 2 || st === 3 || st === 4) return true;
      // Vehicles in stage 1 (Recepción) only count for today's active operation
      if (!todayColombiaIso) return true;
      return resolveBookingIso(b) === todayColombiaIso;
    })
    .sort((a, b) => {
      // Prioritize vehicles actively in Wash (2) or Detailing (3), then Ready (4), then Reception (1)
      const priority = (stage: number) => (stage === 2 ? 1 : stage === 3 ? 2 : stage === 4 ? 3 : 4);
      return priority(Number(a.stage) || 1) - priority(Number(b.stage) || 1);
    });

  const activeCars = activeInStudio.filter((b) => b.vehicleType !== "moto");
  const activeMotos = activeInStudio.filter((b) => b.vehicleType === "moto");

  // Privacy mask: keep only first 2 characters of license plate and mask the rest with asterisks (e.g. AB****)
  const maskLicensePlate = (plate?: string): string => {
    const clean = (plate || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return "****";
    if (clean.length <= 2) return `${clean}**`;
    return `${clean.slice(0, 2)}${"*".repeat(Math.max(2, clean.length - 2))}`;
  };

  // Build the 5 Real Physical Bays: 2 Car/SUV Bays + 3 Motorcycle Bays
  const bayCards: BayCardData[] = [
    ...[0, 1].map((idx): BayCardData => {
      const booking = activeCars[idx];
      const bayTitle = `Bahía Autos #${idx + 1}`;
      if (booking) {
        const stNum = (Number(booking.stage) || 1) as BookingStage;
        const stCfg = STAGE_CONFIG[stNum] || STAGE_CONFIG[2];
        const vLabel =
          booking.vehicleType === "camioneta"
            ? "Camioneta"
            : booking.vehicleType === "taxi"
            ? "Taxi"
            : "Automóvil";
        const maskedPlate = maskLicensePlate(booking.licensePlate);
        return {
          bayId: `car-bay-${idx + 1}`,
          bayTitle,
          category: "auto",
          status: "ocupada",
          plate: maskedPlate,
          vehicleLabel: `${vLabel} • ${maskedPlate}`,
          vehicleType:
            booking.vehicleType === "camioneta"
              ? "camioneta"
              : booking.vehicleType === "taxi"
              ? "taxi"
              : "carro",
          serviceName: booking.serviceName || "Lavado & Detailing",
          stageLabel: stCfg.shortLabel || stCfg.label,
          stageNum: stNum,
          metaText: booking.assignedEmployee
            ? `Técnico: ${booking.assignedEmployee}`
            : `Turno: ${booking.time || "En curso"}`,
        };
      }
      return {
        bayId: `car-bay-${idx + 1}`,
        bayTitle,
        category: "auto",
        status: "disponible",
        vehicleLabel: "Disponible para tu cita",
        vehicleType: "carro",
        serviceName: "Bahía Autos & Camionetas",
        stageLabel: "Libre / Reserva",
        metaText: "Turno disponible",
      };
    }),
    ...[0, 1, 2].map((idx): BayCardData => {
      const booking = activeMotos[idx];
      const bayTitle = `Bahía Motos #${idx + 1}`;
      if (booking) {
        const stNum = (Number(booking.stage) || 1) as BookingStage;
        const stCfg = STAGE_CONFIG[stNum] || STAGE_CONFIG[2];
        const maskedPlate = maskLicensePlate(booking.licensePlate);
        return {
          bayId: `moto-bay-${idx + 1}`,
          bayTitle,
          category: "moto",
          status: "ocupada",
          plate: maskedPlate,
          vehicleLabel: `Motocicleta • ${maskedPlate}`,
          vehicleType: "moto",
          serviceName: booking.serviceName || "Lavado & Detailing Moto",
          stageLabel: stCfg.shortLabel || stCfg.label,
          stageNum: stNum,
          metaText: booking.assignedEmployee
            ? `Técnico: ${booking.assignedEmployee}`
            : `Turno: ${booking.time || "En curso"}`,
        };
      }
      return {
        bayId: `moto-bay-${idx + 1}`,
        bayTitle,
        category: "moto",
        status: "disponible",
        vehicleLabel: "Disponible para tu cita",
        vehicleType: "moto",
        serviceName: "Zona Exclusiva Motos",
        stageLabel: "Libre / Reserva",
        metaText: "Turno disponible",
      };
    }),
  ];

  const occupiedCarsCount = Math.min(2, activeCars.length);
  const occupiedMotosCount = Math.min(3, activeMotos.length);
  const totalOccupiedBays = occupiedCarsCount + occupiedMotosCount;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 my-8">
      <div className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-cyan-500/30 p-4 sm:p-5 shadow-xl relative overflow-hidden backdrop-blur-md">
        
        {/* Glow accent */}
        <div className="absolute top-0 right-1/4 w-72 h-16 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
            <div>
              <span className="text-xs font-black tracking-wider uppercase text-white flex items-center gap-1.5 flex-wrap">
                Estado Operativo de Bahías en Vivo
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  TIEMPO REAL
                </span>
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Ocupación actual:{" "}
                <strong className="text-white">{totalOccupiedBays} de 5</strong> bahías en servicio (
                <span className="text-cyan-300 font-semibold">{occupiedCarsCount}/2 Autos</span> •{" "}
                <span className="text-emerald-300 font-semibold">{occupiedMotosCount}/3 Motos</span>)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              <span>Agua Suavizada 0 PPM</span>
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Garantía de Acabado</span>
            </span>
          </div>
        </div>

        {/* 5 Real Bays Cards Grid (2 Car Bays + 3 Moto Bays) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3">
          {bayCards.map((bay) => {
            const isBusy = bay.status === "ocupada";
            return (
              <div
                key={bay.bayId}
                className={`p-3 rounded-xl border transition-all flex flex-col justify-between ${
                  isBusy
                    ? "bg-black/50 border-cyan-500/30 shadow-md shadow-cyan-500/5"
                    : "bg-emerald-950/15 border-emerald-500/25 hover:border-emerald-400/50"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5 truncate">
                    {bay.vehicleType === "moto" ? (
                      <Bike className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    ) : bay.vehicleType === "camioneta" ? (
                      <Truck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    ) : (
                      <Car className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    )}
                    <span className="truncate">{bay.bayTitle}</span>
                  </span>

                  <span
                    className={`text-[9px] uppercase font-black px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                      isBusy
                        ? bay.stageNum === 4
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                          : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                        : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isBusy ? "bg-cyan-400 animate-pulse" : "bg-emerald-400"
                      }`}
                    />
                    {bay.stageLabel}
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-white truncate">{bay.vehicleLabel}</p>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                    {bay.serviceName}
                  </p>
                </div>

                <div className="pt-2 mt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400 gap-1">
                  <span className="flex items-center gap-1 truncate">
                    {isBusy ? (
                      <UserCheck className="w-3 h-3 text-cyan-400 shrink-0" />
                    ) : (
                      <Clock className="w-3 h-3 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">{bay.metaText}</span>
                  </span>
                  {!isBusy && (
                    <a
                      href="#agendar"
                      className="text-emerald-400 font-bold hover:underline shrink-0"
                    >
                      Agendar &rarr;
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}
