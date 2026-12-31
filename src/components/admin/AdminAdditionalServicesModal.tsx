"use client";

import React, { useState, useEffect } from "react";
import {
  ADDITIONAL_SERVICES_OPTIONS,
  VehicleType,
  formatCurrency,
} from "@/data/servicesData";
import {
  AdminBooking,
  saveNewBooking,
  updateBookingAdditionalServices,
  getColombiaNow,
  getStoredEmployees,
} from "@/data/adminStore";
import {
  X,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Banknote,
  CreditCard,
  Clock,
  Car,
  Truck,
  Bike,
  User,
  Save,
} from "lucide-react";

interface AdminAdditionalServicesModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetBooking: AdminBooking | null;
  activeBookings: AdminBooking[];
  employees?: string[];
  onBookingUpdated: (updatedList: AdminBooking[], target: AdminBooking, amount: number) => void;
  onStandaloneCreated: (created: AdminBooking) => void;
}

export default function AdminAdditionalServicesModal({
  isOpen,
  onClose,
  targetBooking,
  activeBookings,
  employees,
  onBookingUpdated,
  onStandaloneCreated,
}: AdminAdditionalServicesModalProps) {
  const currentEmployees =
    employees && employees.length > 0 ? employees : getStoredEmployees();

  // "direct" = standalone additional service sale; "link" = attach/update an existing booking
  const [mode, setMode] = useState<"direct" | "link">("direct");
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [priceInput, setPriceInput] = useState<string>("");
  const [paymentChoice, setPaymentChoice] = useState<
    "efectivo" | "tarjeta" | "pendiente"
  >("efectivo");

  // Standalone direct sale optional fields
  const [licensePlate, setLicensePlate] = useState<string>("");
  const [clientName, setClientName] = useState<string>("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("carro");
  const [assignedEmployee, setAssignedEmployee] = useState<string>(
    currentEmployees[0] || ""
  );
  const [notes, setNotes] = useState<string>("");
  const [error, setError] = useState<string>("");

  const resolvedLinkedBooking: AdminBooking | null = targetBooking
    ? targetBooking
    : mode === "link"
    ? activeBookings.find(
        (b) => b.id === selectedBookingId || b.code === selectedBookingId
      ) || null
    : null;

  // Populate initial state when modal opens or linked booking changes
  useEffect(() => {
    if (!isOpen) return;
    setError("");

    if (targetBooking) {
      setMode("link");
      setSelectedBookingId(targetBooking.id);
      const existingAdd = Array.isArray(targetBooking.additionalServices)
        ? targetBooking.additionalServices
        : [];
      setSelectedServices(existingAdd);
      setPriceInput(
        targetBooking.additionalPrice && targetBooking.additionalPrice > 0
          ? String(targetBooking.additionalPrice)
          : ""
      );
      if (targetBooking.isPaid && targetBooking.paymentMethod !== "pendiente") {
        setPaymentChoice(
          targetBooking.paymentMethod === "efectivo" ? "efectivo" : "tarjeta"
        );
      } else {
        setPaymentChoice("efectivo");
      }
    } else {
      setMode("direct");
      setSelectedBookingId(activeBookings[0]?.id || "");
      setSelectedServices([]);
      setPriceInput("");
      setPaymentChoice("efectivo");
      setLicensePlate("");
      setClientName("");
      setVehicleType("carro");
      setAssignedEmployee(currentEmployees[0] || "");
      setNotes("");
    }
  }, [isOpen, targetBooking]);

  // When switching between bookings in "link" mode from top bar button
  const handleSelectLinkedBooking = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    const found = activeBookings.find(
      (b) => b.id === bookingId || b.code === bookingId
    );
    if (found) {
      setSelectedServices(
        Array.isArray(found.additionalServices) ? found.additionalServices : []
      );
      setPriceInput(
        found.additionalPrice && found.additionalPrice > 0
          ? String(found.additionalPrice)
          : ""
      );
      if (found.isPaid && found.paymentMethod !== "pendiente") {
        setPaymentChoice(
          found.paymentMethod === "efectivo" ? "efectivo" : "tarjeta"
        );
      } else {
        setPaymentChoice("efectivo");
      }
    }
  };

  if (!isOpen) return null;

  const toggleService = (name: string) => {
    setSelectedServices((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const numericAdditionalPrice = Math.max(
    0,
    Math.round(Number(priceInput.replace(/\D/g, "")) || 0)
  );

  const baseWashPrice = resolvedLinkedBooking
    ? resolvedLinkedBooking.serviceId === "servicios-adicionales"
      ? 0
      : typeof resolvedLinkedBooking.originalPrice === "number"
      ? resolvedLinkedBooking.originalPrice
      : Math.max(
          0,
          (resolvedLinkedBooking.price || 0) -
            (resolvedLinkedBooking.additionalPrice || 0)
        )
    : 0;

  const discountFactor =
    resolvedLinkedBooking?.discountPercent &&
    resolvedLinkedBooking.discountPercent > 0
      ? 1 - resolvedLinkedBooking.discountPercent / 100
      : 1;
  const effectiveBaseWash = Math.round(baseWashPrice * discountFactor);
  const combinedTotal = resolvedLinkedBooking
    ? effectiveBaseWash + numericAdditionalPrice
    : numericAdditionalPrice;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (resolvedLinkedBooking) {
      // Allow clearing additionals if both checks and price are 0, otherwise validate
      if (selectedServices.length === 0 && numericAdditionalPrice > 0) {
        setError("Selecciona al menos un servicio adicional de la lista.");
        return;
      }

      const willBePaid = paymentChoice !== "pendiente";
      const updatedList = updateBookingAdditionalServices({
        bookingId: resolvedLinkedBooking.id,
        additionalServices: selectedServices,
        additionalPrice: numericAdditionalPrice,
        paymentMethod: paymentChoice,
        isPaid: willBePaid,
      });

      const updatedTarget =
        updatedList.find(
          (b) =>
            b.id === resolvedLinkedBooking.id ||
            b.code === resolvedLinkedBooking.code
        ) || resolvedLinkedBooking;

      onBookingUpdated(updatedList, updatedTarget, numericAdditionalPrice);
      onClose();
      return;
    }

    // Direct standalone additional service registration
    if (selectedServices.length === 0) {
      setError("Selecciona al menos un servicio adicional.");
      return;
    }

    if (numericAdditionalPrice <= 0) {
      setError("Ingresa el precio acordado para los servicios adicionales.");
      return;
    }

    const colNow = getColombiaNow();
    const timeStr = new Date().toLocaleTimeString("es-CO", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    const willBePaid = paymentChoice !== "pendiente";
    const cleanPlate = licensePlate.trim()
      ? licensePlate.trim().toUpperCase()
      : "ADICIONAL";
    const cleanClient = clientName.trim() || "Cliente Mostrador";

    const created = saveNewBooking({
      licensePlate: cleanPlate,
      vehicleType,
      serviceId: "servicios-adicionales",
      serviceName: `Adicionales: ${selectedServices.join(", ")}`,
      originalPrice: 0,
      additionalServices: selectedServices,
      additionalPrice: numericAdditionalPrice,
      discountPercent: 0,
      promoCode: "",
      price: numericAdditionalPrice,
      day: colNow.isoDate,
      appointmentDate: colNow.isoDate,
      time: timeStr,
      clientName: cleanClient,
      clientPhone: "No registrado",
      clientNotes: notes.trim()
        ? `${notes.trim()} • [Servicios Adicionales: ${formatCurrency(numericAdditionalPrice)}]`
        : `[Servicios Adicionales: ${selectedServices.join(", ")}]`,
      isWalkIn: true,
      bay: "Zona Detallado",
      // If paid immediately, mark as Stage 5 (Finalizado) so it goes straight to Accounting without occupying an active bay
      stage: willBePaid ? 5 : 3,
      paymentMethod: paymentChoice,
      isPaid: willBePaid,
      assignedEmployee: assignedEmployee.trim() || undefined,
    });

    onStandaloneCreated(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#0c1019] border border-amber-500/30 p-4 sm:p-7 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="absolute top-0 right-0 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                {targetBooking
                  ? `Servicios Adicionales • ${targetBooking.licensePlate}`
                  : "Servicios Adicionales & Contabilidad"}
              </h3>
              <p className="text-xs text-slate-400">
                Selecciona los servicios, asigna el precio libre y guárdalo en los ingresos del periodo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5 relative">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Mode Selector when opened from Top Bar (no fixed targetBooking) */}
          {!targetBooking && activeBookings.length > 0 && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => setMode("direct")}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mode === "direct"
                    ? "bg-amber-400 text-slate-950 font-black shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ⚡ Cobro Directo / Independiente
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("link");
                  if (activeBookings[0]) {
                    handleSelectLinkedBooking(
                      selectedBookingId || activeBookings[0].id
                    );
                  }
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mode === "link"
                    ? "bg-cyan-400 text-slate-950 font-black shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                🚗 Sumar a Vehículo en Bahía ({activeBookings.length})
              </button>
            </div>
          )}

          {/* Linked Vehicle Banner or Picker */}
          {targetBooking ? (
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 font-mono font-black text-cyan-300 text-sm">
                  {targetBooking.licensePlate}
                </span>
                <div>
                  <p className="font-bold text-white">{targetBooking.clientName}</p>
                  <p className="text-[11px] text-slate-400">
                    {targetBooking.bay} •{" "}
                    {baseWashPrice > 0
                      ? `Lavado base: ${formatCurrency(effectiveBaseWash)}`
                      : "Solo servicios adicionales"}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {targetBooking.code}
              </span>
            </div>
          ) : mode === "link" && activeBookings.length > 0 ? (
            <div>
              <label className="text-xs uppercase font-bold text-slate-300 block mb-1.5">
                Seleccionar Vehículo Activo en Bahía
              </label>
              <select
                value={selectedBookingId}
                onChange={(e) => handleSelectLinkedBooking(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-cyan-400/40 text-white text-xs font-semibold focus:outline-none focus:border-cyan-400"
              >
                {activeBookings.map((b) => (
                  <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                    {b.licensePlate} — {b.clientName} ({b.serviceName} • {formatCurrency(b.price)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            /* Optional Vehicle / Plate / Employee fields for Direct Standalone Additional Sale */
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] uppercase font-bold text-slate-300 block mb-1">
                  Placa (Opcional)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="Ej: ABC-123"
                  value={licensePlate}
                  onChange={(e) =>
                    setLicensePlate(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "")
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-mono uppercase focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase font-bold text-slate-300 block mb-1">
                  Cliente (Opcional)
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Cliente Mostrador"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase font-bold text-slate-300 block mb-1">
                  Operario / Lavador
                </label>
                <select
                  value={assignedEmployee}
                  onChange={(e) => setAssignedEmployee(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
                >
                  <option value="">Sin asignar</option>
                  {currentEmployees.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3 flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase font-bold text-slate-400 mr-1">
                  Vehículo:
                </span>
                {[
                  { id: "carro" as VehicleType, label: "Auto", icon: Car },
                  { id: "camioneta" as VehicleType, label: "SUV", icon: Truck },
                  { id: "taxi" as VehicleType, label: "Taxi", icon: Car },
                  { id: "moto" as VehicleType, label: "Moto", icon: Bike },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = vehicleType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setVehicleType(item.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? "bg-amber-500/20 border-amber-400 text-amber-300"
                          : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1. CHECKBOXES OF THE 7 ADDITIONAL SERVICES */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs uppercase font-bold text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                <span>Servicios Adicionales a Realizar</span>
              </label>
              <span className="text-[11px] font-bold text-amber-300">
                {selectedServices.length} seleccionado(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ADDITIONAL_SERVICES_OPTIONS.map((opt) => {
                const isChecked = selectedServices.includes(opt.name);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all select-none ${
                      isChecked
                        ? "bg-amber-500/15 border-amber-400 text-white shadow-sm"
                        : "bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleService(opt.name)}
                      className="w-4 h-4 rounded accent-amber-400 border-white/20 bg-black/50 shrink-0 cursor-pointer"
                    />
                    <span className="text-xs font-bold">{opt.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 2. FREE CUSTOM PRICE INPUT */}
          <div className="p-4 rounded-2xl bg-amber-500/[0.07] border border-amber-400/35 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs uppercase font-black text-amber-300 tracking-wider">
                Precio Libre de los Servicios Adicionales ($ COP)
              </label>
              {numericAdditionalPrice > 0 && (
                <span className="text-sm font-black text-amber-300 font-mono">
                  {formatCurrency(numericAdditionalPrice)}
                </span>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-black text-amber-400">
                $
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Escribe el precio libremente (ej: 80000)"
                value={priceInput}
                onChange={(e) =>
                  setPriceInput(e.target.value.replace(/[^\d]/g, ""))
                }
                className="w-full pl-9 pr-4 py-3 rounded-xl bg-black/70 border border-amber-400/50 focus:border-amber-300 text-white text-base font-mono font-black focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Al guardar con método de pago Efectivo o Transferencia, este valor ingresa directamente a la contabilidad del periodo.
            </p>
          </div>

          {/* 3. ACCOUNTING & PAYMENT METHOD DESTINATION */}
          <div>
            <label className="text-xs uppercase font-bold text-slate-300 block mb-2">
              Ingreso a Contabilidad & Método de Pago
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentChoice("efectivo")}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                  paymentChoice === "efectivo"
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold"
                    : "bg-white/[0.03] border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                <Banknote className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold block text-white">
                    Efectivo (Caja)
                  </span>
                  <span className="text-[10px] text-emerald-300/90">
                    Suma ya a ingresos
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice("tarjeta")}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                  paymentChoice === "tarjeta"
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold"
                    : "bg-white/[0.03] border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                <CreditCard className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold block text-white">
                    Transferencia
                  </span>
                  <span className="text-[10px] text-cyan-300/90">
                    Suma ya a ingresos
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice("pendiente")}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                  paymentChoice === "pendiente"
                    ? "bg-amber-500/20 border-amber-400 text-amber-200 font-bold"
                    : "bg-white/[0.03] border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold block text-white">
                    Pendiente
                  </span>
                  <span className="text-[10px] text-amber-300/90">
                    Cobrar al entregar
                  </span>
                </div>
              </button>
            </div>
          </div>

          {!resolvedLinkedBooking && (
            <div>
              <label className="text-[11px] uppercase font-bold text-slate-400 block mb-1">
                Nota u Observación (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ej: Polichada parcial capó y puertas..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
              />
            </div>
          )}

          {/* Footer Summary & Save */}
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              {resolvedLinkedBooking && effectiveBaseWash > 0 ? (
                <div className="space-y-0.5">
                  <span className="text-[11px] text-slate-400 block">
                    Lavado ({formatCurrency(effectiveBaseWash)}) + Adicionales (
                    {formatCurrency(numericAdditionalPrice)})
                  </span>
                  <p className="text-2xl font-black text-white font-mono">
                    {formatCurrency(combinedTotal)}
                  </p>
                </div>
              ) : (
                <div>
                  <span className="text-[11px] uppercase font-bold text-slate-400 block">
                    Total Servicios Adicionales
                  </span>
                  <p className="text-2xl font-black text-amber-300 font-mono">
                    {formatCurrency(numericAdditionalPrice)}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="py-2.5 px-5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-slate-950 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>Guardar en Contabilidad</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

