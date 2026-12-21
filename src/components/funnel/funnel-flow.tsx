"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { AutomationTrace } from "@/components/funnel/automation-trace";
import { useHostBrand } from "@/lib/use-host-brand";
import {
  FUNNEL_BILL_OPTIONS,
  FUNNEL_PROPERTY_OPTIONS,
  FUNNEL_ROOF_OPTIONS,
  FUNNEL_STORAGE_OPTIONS,
  FUNNEL_TIMELINE_OPTIONS,
  buildSmsPreview,
  buildWebhookPayload,
  estimateSolarSystem,
  scoreSolarLead,
  type FunnelBillTier,
  type FunnelOwnership,
  type FunnelPropertyType,
  type FunnelRoofCondition,
  type FunnelStorageGoal,
  type FunnelTimeline,
  type LeadScoreResult,
  type SmsPreview,
  type SolarEstimateResult,
  type SolarLeadAnswers,
  type WebhookPayload,
} from "@/lib/solvale-data";

type OwnershipOption = FunnelOwnership;

const OWNERSHIP_OPTIONS: { value: OwnershipOption; label: string }[] = [
  { value: "owner", label: "Yes, I own the roof" },
  { value: "hoa-coowner", label: "Co-owner / board decision" },
  { value: "evaluating", label: "Renting / exploring options" },
];

const BILL_MIDPOINTS: Record<FunnelBillTier, number> = {
  "under-200": 165,
  "200-350": 275,
  "350-600": 460,
  "600-plus": 780,
};

function billNumberToTier(bill: number): FunnelBillTier {
  if (bill < 200) return "under-200";
  if (bill < 350) return "200-350";
  if (bill < 600) return "350-600";
  return "600-plus";
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

interface SlotDay {
  id: string;
  weekday: string;
  dateLabel: string;
  times: string[];
}

function buildUpcomingSlotDays(): SlotDay[] {
  const days: SlotDay[] = [];
  const cursor = new Date();
  let added = 0;

  while (added < 3) {
    cursor.setDate(cursor.getDate() + 1);
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
      cursor
    );
    const dateLabel = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(cursor);

    days.push({
      id: `day-${added}`,
      weekday,
      dateLabel,
      times:
        added === 0
          ? ["10:00 AM", "1:30 PM", "4:00 PM"]
          : added === 1
            ? ["9:30 AM", "12:00 PM", "3:15 PM", "5:00 PM"]
            : ["10:30 AM", "2:00 PM", "4:30 PM"],
    });
    added += 1;
  }

  return days;
}

const STEP_LABELS = [
  "Property",
  "Electric Bill",
  "Roof & Goal",
  "Contact",
] as const;

export interface SubmissionSnapshot {
  answers: SolarLeadAnswers;
  scoring: LeadScoreResult;
  estimate: SolarEstimateResult;
  payload: WebhookPayload;
  sms: SmsPreview;
}

interface FunnelFlowProps {
  onLeadSubmitted?: (snapshot: SubmissionSnapshot) => void;
  onSlotBooked?: (slotLabel: string) => void;
  onOpenCrm?: () => void;
}

export function FunnelFlow({
  onLeadSubmitted,
  onSlotBooked,
  onOpenCrm,
}: FunnelFlowProps = {}) {
  const searchParams = useSearchParams();
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const hostBrand = useHostBrand();

  useEffect(() => {
    setMounted(true);
  }, []);

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const [propertyType, setPropertyType] =
    useState<FunnelPropertyType>("residential");
  const [ownership, setOwnership] = useState<OwnershipOption>("owner");
  const [billTier, setBillTier] = useState<FunnelBillTier>("200-350");
  const [exactBillUsd, setExactBillUsd] = useState<number>(280);
  const [preseededNote, setPreseededNote] = useState<string | null>(null);
  const [roofCondition, setRoofCondition] =
    useState<FunnelRoofCondition>("full-sun-newer");
  const [storageGoal, setStorageGoal] =
    useState<FunnelStorageGoal>("backup-and-savings");
  const [timeline, setTimeline] = useState<FunnelTimeline>("asap-30d");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [zipCode, setZipCode] = useState("78746");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [submission, setSubmission] = useState<SubmissionSnapshot | null>(null);

  // Booking picker state (generated client-side to avoid hydration drift)
  const [slotDays, setSlotDays] = useState<SlotDay[]>([]);
  const [selectedDayId, setSelectedDayId] = useState<string>("day-0");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookedSlotLabel, setBookedSlotLabel] = useState<string | null>(null);

  useEffect(() => {
    setSlotDays(buildUpcomingSlotDays());
  }, []);

  // Pre-seed from ?bill=, ?type=, ?shade=, and ?battery= query params
  useEffect(() => {
    const rawBill = searchParams.get("bill");
    const rawType = searchParams.get("type");
    const rawShade = searchParams.get("shade");
    const rawBattery = searchParams.get("battery");
    const seededParts: string[] = [];

    let isCommercial = false;
    if (rawType) {
      const normalized = rawType.toLowerCase();
      if (normalized === "commercial") {
        isCommercial = true;
        setPropertyType("commercial");
        setRoofCondition("flat-commercial");
        seededParts.push("commercial property");
      } else if (normalized === "new-construction") {
        setPropertyType("new-construction");
        seededParts.push("new build");
      } else if (normalized === "residential") {
        setPropertyType("residential");
        seededParts.push("residential home");
      }
    }

    if (rawBill) {
      const parsed = Number(rawBill);
      if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 2500) {
        const clamped = Math.round(Math.min(1200, Math.max(120, parsed)));
        setExactBillUsd(clamped);
        setBillTier(billNumberToTier(clamped));
        seededParts.push(`${formatUsd(clamped)}/mo bill`);
      }
    }

    if (rawShade) {
      const shadeNorm = rawShade.toLowerCase();
      if (shadeNorm === "partial-shade") {
        setRoofCondition("partial-shade");
        seededParts.push("mixed shade");
      } else if (shadeNorm === "full-sun" && !isCommercial) {
        setRoofCondition("full-sun-newer");
        seededParts.push("full sun");
      }
    }

    if (rawBattery === "0") {
      setStorageGoal("bill-offset-only");
      seededParts.push("solar only");
    } else if (rawBattery === "1") {
      setStorageGoal("backup-and-savings");
      seededParts.push("with battery");
    }

    if (seededParts.length > 0) {
      setPreseededNote(`Pre-filled from calculator: ${seededParts.join(" · ")}`);
    }
  }, [searchParams]);

  const liveEstimate = useMemo(
    () =>
      estimateSolarSystem({
        monthlyBillUsd: exactBillUsd,
        propertyType: propertyType === "commercial" ? "commercial" : "residential",
        roofShade: roofCondition === "partial-shade" ? "partial-shade" : "full-sun",
        includeBattery: storageGoal !== "bill-offset-only",
      }),
    [exactBillUsd, propertyType, roofCondition, storageGoal]
  );

  function goToStep(nextStep: number) {
    setDirection(nextStep >= step ? 1 : -1);
    setStep(Math.max(0, Math.min(3, nextStep)));
  }

  function handleSelectBillTier(tier: FunnelBillTier) {
    setBillTier(tier);
    setExactBillUsd(BILL_MIDPOINTS[tier]);
  }

  function handleExactBillChange(value: number) {
    setExactBillUsd(value);
    setBillTier(billNumberToTier(value));
  }

  function handlePrefillSample() {
    setFullName("Jordan Mercer");
    setEmail("jordan.mercer@example.com");
    setPhone("(512) 555-0192");
    setZipCode("78746");
    setFormErrors({});
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errors.fullName = "Please enter your name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (phone.replace(/\D/g, "").length < 7) {
      errors.phone = "Please enter a valid phone number.";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});

    const answers: SolarLeadAnswers = {
      propertyType,
      roofOwnership: ownership,
      billTier,
      roofCondition,
      timeline,
      storageGoal,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      zipCode: zipCode.trim() || "78746",
    };

    const scoring = scoreSolarLead(answers);
    const estimate = estimateSolarSystem({
      monthlyBillUsd: exactBillUsd,
      propertyType: propertyType === "commercial" ? "commercial" : "residential",
      roofShade: roofCondition === "partial-shade" ? "partial-shade" : "full-sun",
      includeBattery: storageGoal !== "bill-offset-only",
    });

    // Align webhook & SMS savings figure with the exact bill estimate
    const mergedScoring: LeadScoreResult = {
      ...scoring,
      estimatedMonthlyBillUsd: exactBillUsd,
      estimatedAnnualSavingsUsd: estimate.estimatedAnnualSavingsUsd,
      recommendedSystem:
        storageGoal === "bill-offset-only"
          ? `${estimate.systemKw} kW array (battery-ready)`
          : `${estimate.systemKw} kW + ${estimate.batteryKwh} kWh storage`,
    };

    const payload = buildWebhookPayload(answers, mergedScoring);
    const sms = buildSmsPreview(answers, mergedScoring);

    const snapshot: SubmissionSnapshot = {
      answers,
      scoring: mergedScoring,
      estimate,
      payload,
      sms,
    };

    setBookedSlotLabel(null);
    setSelectedTime("");
    setSubmission(snapshot);
    onLeadSubmitted?.(snapshot);
  }

  function handleReset() {
    setSubmission(null);
    setBookedSlotLabel(null);
    setSelectedTime("");
    setDirection(-1);
    setStep(0);
  }

  const activeDay = slotDays.find((d) => d.id === selectedDayId) ?? slotDays[0];

  function handleConfirmBooking() {
    if (!activeDay || !selectedTime) return;
    const label = `${activeDay.weekday}, ${activeDay.dateLabel} at ${selectedTime} CT`;
    setBookedSlotLabel(label);
    onSlotBooked?.(label);
  }

  const slideVariants = prefersReducedMotion
    ? {
        enter: { opacity: 1, x: 0 },
        center: { opacity: 1, x: 0 },
        exit: { opacity: 1, x: 0 },
      }
    : {
        enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 28 : -28 }),
        center: { opacity: 1, x: 0 },
        exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -28 : 28 }),
      };

  if (submission) {
    const firstName =
      submission.answers.fullName.trim().split(/\s+/)[0] || "there";
    const tierBadgeClass =
      submission.scoring.tier === "Hot"
        ? "border-solar-amber/50 bg-amber-glow text-solar-amber"
        : submission.scoring.tier === "Warm"
          ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
          : "border-white/20 bg-white/5 text-limestone/80";

    const fitLabel =
      submission.scoring.tier === "Hot"
        ? "Priority Fit"
        : submission.scoring.tier === "Warm"
          ? "Strong Fit"
          : "Early Research";

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-8"
      >
        {/* Top Estimate & AI Score Banner */}
        <section className="overflow-hidden rounded-2xl border border-solar-amber/30 bg-basalt-elevated p-6 shadow-amber-halo sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] tabular-nums ${tierBadgeClass}`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {submission.scoring.score} / 100 · {fitLabel}
                </span>
                <span className="rounded-full border border-basalt-border bg-basalt px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                  Demo Result
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                {firstName}, your roof qualifies for a{" "}
                <span className="text-mint">
                  {submission.scoring.recommendedSystem}
                </span>
                .
              </h2>

              <p className="mt-2.5 text-sm leading-relaxed text-muted-inverse">
                Estimated savings below are calculated from your{" "}
                <span className="font-mono tabular-nums text-limestone">
                  {formatUsd(submission.estimate.monthlyBillUsd)}/mo
                </span>{" "}
                bill in ZIP{" "}
                <span className="font-mono tabular-nums text-limestone">
                  {submission.answers.zipCode}
                </span>
                , routed to{" "}
                <span className="font-mono text-solar-amber-soft">
                  {submission.scoring.routingQueue}
                </span>
                .
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:self-center">
              {onOpenCrm && (
                <button
                  type="button"
                  onClick={onOpenCrm}
                  className="inline-flex items-center gap-2 rounded-[4px] bg-mint px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-obsidian transition-colors hover:bg-mint-hover"
                >
                  <span>Inspect in GHL CRM</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[4px] border border-white/15 bg-obsidian px-4 py-2.5 text-xs font-medium text-white/85 transition-colors hover:border-mint/50 hover:text-mint"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Run another lead
              </button>
            </div>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-3 border-t border-basalt-border pt-6 lg:grid-cols-4">
            <div className="rounded-xl border border-basalt-border bg-basalt/70 p-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                Est. Annual Savings
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-solar-amber">
                {formatUsd(submission.estimate.estimatedAnnualSavingsUsd)}
              </dd>
            </div>
            <div className="rounded-xl border border-basalt-border bg-basalt/70 p-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                25-Yr Net Value
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-limestone">
                {formatUsd(submission.estimate.twentyFiveYearSavingsUsd)}
              </dd>
            </div>
            <div className="rounded-xl border border-basalt-border bg-basalt/70 p-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                System Offset
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-limestone">
                {submission.estimate.offsetPct}%
              </dd>
            </div>
            <div className="rounded-xl border border-basalt-border bg-basalt/70 p-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                Est. Payback
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-limestone">
                {submission.estimate.paybackYears} yrs
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            {submission.scoring.reasons.map((reason) => (
              <span
                key={reason}
                className="inline-flex items-center gap-1.5 rounded-full border border-basalt-border bg-basalt/50 px-2.5 py-1 text-[11px] text-limestone/80"
              >
                <Check className="h-3 w-3 text-solar-amber" aria-hidden="true" />
                {reason}
              </span>
            ))}
          </div>
        </section>

        {/* Booking Picker + Live Automation Trace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Interactive 15-Minute Slot Picker */}
          <section className="flex flex-col rounded-2xl border border-basalt-border bg-basalt-elevated p-6 shadow-basalt-float lg:col-span-5 sm:p-7">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-solar-amber">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Step 2 · Book Your Assessment
            </div>
            <h3 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
              Reserve a 15-minute LiDAR review
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-inverse">
              Simulated calendar picker showing how qualified ad leads self-book right after scoring.
            </p>

            {bookedSlotLabel ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-6 flex flex-1 flex-col justify-between rounded-xl border border-emerald-400/35 bg-emerald-400/10 p-5"
              >
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                    Slot Reserved (Simulated)
                  </p>
                  <p className="mt-1.5 text-xl font-semibold text-white">
                    {bookedSlotLabel}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-limestone/80">
                    In production, calendar invites, SMS reminders, and a custom shade layout packet are sent automatically to{" "}
                    <span className="font-mono">{submission.answers.email}</span>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setBookedSlotLabel(null)}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-basalt/60 px-4 py-2 text-xs font-medium text-limestone transition-colors hover:bg-basalt"
                >
                  Choose another time
                </button>
              </div>
            ) : (
              <div className="mt-6 flex flex-1 flex-col">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                  Select day
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {slotDays.map((day) => {
                    const isActive = day.id === (activeDay?.id ?? "day-0");
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => {
                          setSelectedDayId(day.id);
                          setSelectedTime("");
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${
                          isActive
                            ? "border-solar-amber bg-amber-glow text-limestone"
                            : "border-basalt-border bg-basalt/60 text-muted-inverse hover:border-white/25 hover:text-limestone"
                        }`}
                      >
                        <span className="block font-mono text-[10px] uppercase tracking-[0.14em]">
                          {day.weekday}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold tabular-nums">
                          {day.dateLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                  Available slots (CT)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {(activeDay?.times ?? ["10:00 AM", "1:30 PM", "4:00 PM"]).map(
                    (time) => {
                      const isSelected = selectedTime === time;
                      return (
                        <button
                          key={time}
                          type="button"
                          onClick={() => setSelectedTime(time)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 font-mono text-xs tabular-nums transition-colors ${
                            isSelected
                              ? "border-solar-amber bg-solar-amber font-semibold text-basalt"
                              : "border-basalt-border bg-basalt/60 text-limestone/85 hover:border-solar-amber/50"
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {time}
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="mt-auto pt-6">
                  <button
                    type="button"
                    disabled={!selectedTime}
                    onClick={handleConfirmBooking}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                      selectedTime
                        ? "bg-solar-amber text-basalt hover:bg-solar-amber-soft"
                        : "cursor-not-allowed border border-basalt-border bg-basalt text-muted-inverse"
                    }`}
                  >
                    {selectedTime
                      ? `Confirm ${activeDay?.weekday} · ${selectedTime}`
                      : "Pick a time slot to confirm"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-basalt-border pt-4 text-xs text-muted-inverse">
              <span>Want this funnel built for your team?</span>
              <a
                href={hostBrand.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-solar-amber transition-colors hover:text-solar-amber-soft"
              >
                Book build →
              </a>
            </div>
          </section>

          {/* Live Simulated Speed-to-Lead Automation Trace */}
          <div className="lg:col-span-7">
            <AutomationTrace
              payload={submission.payload}
              sms={submission.sms}
              scoring={submission.scoring}
              firstName={firstName}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  const progressPct = ((step + 1) / 4) * 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-basalt-border bg-basalt-elevated shadow-basalt-float">
      {/* Progress Header */}
      <div className="border-b border-basalt-border bg-basalt/60 px-5 py-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-solar-amber">
              Step {step + 1} of 4
            </span>
            <span className="text-basalt-border">·</span>
            <span className="text-xs font-medium text-limestone">
              {STEP_LABELS[step]}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-inverse">
            <span className="hidden items-center gap-1.5 font-mono text-[11px] tabular-nums sm:inline-flex">
              <Sun className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
              Est. {liveEstimate.systemKw} kW ·{" "}
              {formatUsd(liveEstimate.estimatedAnnualSavingsUsd)}/yr saved
            </span>
          </div>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-solar-amber"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{
              type: prefersReducedMotion ? "tween" : "spring",
              duration: prefersReducedMotion ? 0 : undefined,
              stiffness: 260,
              damping: 30,
            }}
          />
        </div>

        {preseededNote && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-solar-amber/30 bg-amber-glow px-3 py-1 font-mono text-[10px] text-solar-amber-soft">
            <Check className="h-3 w-3" aria-hidden="true" />
            {preseededNote}
          </p>
        )}
      </div>

      {/* Sliding Step Content */}
      <div className="p-5 sm:p-8">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              duration: prefersReducedMotion ? 0 : 0.26,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {step === 0 && (
              <div>
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                  What kind of property are we sizing?
                </h2>
                <p className="mt-2 text-sm text-muted-inverse">
                  Helps our model choose the right utility rate, racking style, and tax credit assumptions.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {FUNNEL_PROPERTY_OPTIONS.map((option) => {
                    const selected = propertyType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          setPropertyType(option.value);
                          if (option.value === "commercial") {
                            setRoofCondition("flat-commercial");
                          }
                        }}
                        className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? "border-solar-amber bg-amber-glow/80"
                            : "border-basalt-border bg-basalt/60 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              selected
                                ? "border-solar-amber bg-solar-amber text-basalt"
                                : "border-white/25"
                            }`}
                          >
                            {selected && (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            )}
                          </span>
                          {option.badge && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-solar-amber-soft">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-3.5 text-sm font-semibold text-limestone">
                          {option.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-inverse">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-7 border-t border-basalt-border pt-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-inverse">
                    Roof ownership
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {OWNERSHIP_OPTIONS.map((item) => {
                      const selected = ownership === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setOwnership(item.value)}
                          className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                            selected
                              ? "border-solar-amber bg-solar-amber text-basalt"
                              : "border-basalt-border bg-basalt/60 text-limestone/80 hover:border-white/25"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                  What&apos;s your average monthly electric bill?
                </h2>
                <p className="mt-2 text-sm text-muted-inverse">
                  Pick a tier below or fine-tune the exact monthly figure for a tighter system estimate.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {FUNNEL_BILL_OPTIONS.map((option) => {
                    const selected = billTier === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => handleSelectBillTier(option.value)}
                        className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? "border-solar-amber bg-amber-glow/80"
                            : "border-basalt-border bg-basalt/60 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-base font-medium tabular-nums text-limestone">
                            {option.label}
                          </span>
                          {option.badge && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-solar-amber-soft">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-inverse">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Exact Bill Fine-Tuner */}
                <div className="mt-6 rounded-xl border border-basalt-border bg-basalt/70 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="exact-bill-slider"
                      className="text-xs font-medium text-limestone/90"
                    >
                      Exact monthly bill (optional)
                    </label>
                    <span className="font-mono text-xl font-medium tabular-nums text-solar-amber">
                      {formatUsd(exactBillUsd)} / mo
                    </span>
                  </div>
                  <input
                    id="exact-bill-slider"
                    type="range"
                    min={120}
                    max={1200}
                    step={10}
                    value={exactBillUsd}
                    onChange={(e) => handleExactBillChange(Number(e.target.value))}
                    className="mt-4 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-solar-amber"
                  />
                  <div className="mt-2 flex justify-between font-mono text-[10px] tabular-nums text-muted-inverse">
                    <span>$120</span>
                    <span>Est. {liveEstimate.systemKw} kW array</span>
                    <span>$1,200+</span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                    Roof sunlight, storage goal &amp; timeline
                  </h2>
                  <p className="mt-2 text-sm text-muted-inverse">
                    These three inputs drive your lead score, system sizing, and automated follow-up track.
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-inverse">
                    Roof exposure
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {FUNNEL_ROOF_OPTIONS.map((option) => {
                      const selected = roofCondition === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setRoofCondition(option.value)}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-amber-glow/80"
                              : "border-basalt-border bg-basalt/60 hover:border-white/25"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-limestone">
                              {option.label}
                            </span>
                            {option.badge && (
                              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-solar-amber-soft">
                                {option.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-inverse">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-inverse">
                    Battery &amp; energy goal
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {FUNNEL_STORAGE_OPTIONS.map((option) => {
                      const selected = storageGoal === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setStorageGoal(option.value)}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-amber-glow/80"
                              : "border-basalt-border bg-basalt/60 hover:border-white/25"
                          }`}
                        >
                          <p className="text-sm font-semibold text-limestone">
                            {option.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-inverse">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-inverse">
                    Target timeline
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {FUNNEL_TIMELINE_OPTIONS.map((option) => {
                      const selected = timeline === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setTimeline(option.value)}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-amber-glow/80"
                              : "border-basalt-border bg-basalt/60 hover:border-white/25"
                          }`}
                        >
                          <p className="text-sm font-semibold text-limestone">
                            {option.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-inverse">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <form id="funnel-contact-form" onSubmit={handleSubmit} noValidate>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                      Where should we send your instant estimate?
                    </h2>
                    <p className="mt-2 text-sm text-muted-inverse">
                      Submit to unlock your AI lead score, booking slots, and live speed-to-lead automation trace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrefillSample}
                    className="rounded-full border border-basalt-border bg-basalt px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-solar-amber-soft transition-colors hover:border-solar-amber/50"
                  >
                    Prefill sample lead
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="funnel-name"
                      className="block text-xs font-medium text-limestone/90"
                    >
                      Full name <span className="text-solar-amber">*</span>
                    </label>
                    <input
                      id="funnel-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Jordan Mercer"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (formErrors.fullName)
                          setFormErrors((p) => ({ ...p, fullName: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-basalt px-3.5 py-2.5 text-sm text-limestone placeholder:text-muted-inverse/55 outline-none transition-colors focus:border-solar-amber ${
                        formErrors.fullName
                          ? "border-red-500/80"
                          : "border-basalt-border"
                      }`}
                    />
                    {formErrors.fullName && (
                      <p className="mt-1 text-xs text-red-400">
                        {formErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-zip"
                      className="block text-xs font-medium text-limestone/90"
                    >
                      ZIP code
                    </label>
                    <input
                      id="funnel-zip"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="78746"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-basalt-border bg-basalt px-3.5 py-2.5 font-mono text-[13px] tabular-nums text-limestone placeholder:text-muted-inverse/55 outline-none transition-colors focus:border-solar-amber"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-email"
                      className="block text-xs font-medium text-limestone/90"
                    >
                      Email address <span className="text-solar-amber">*</span>
                    </label>
                    <input
                      id="funnel-email"
                      type="email"
                      autoComplete="email"
                      placeholder="jordan@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formErrors.email)
                          setFormErrors((p) => ({ ...p, email: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-basalt px-3.5 py-2.5 text-sm text-limestone placeholder:text-muted-inverse/55 outline-none transition-colors focus:border-solar-amber ${
                        formErrors.email
                          ? "border-red-500/80"
                          : "border-basalt-border"
                      }`}
                    />
                    {formErrors.email && (
                      <p className="mt-1 text-xs text-red-400">
                        {formErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-phone"
                      className="block text-xs font-medium text-limestone/90"
                    >
                      Mobile phone <span className="text-solar-amber">*</span>
                    </label>
                    <input
                      id="funnel-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="(512) 555-0192"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formErrors.phone)
                          setFormErrors((p) => ({ ...p, phone: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-basalt px-3.5 py-2.5 font-mono text-[13px] tabular-nums text-limestone placeholder:font-sans placeholder:text-muted-inverse/55 outline-none transition-colors focus:border-solar-amber ${
                        formErrors.phone
                          ? "border-red-500/80"
                          : "border-basalt-border"
                      }`}
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-xs text-red-400">
                        {formErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-basalt-border bg-basalt/60 p-3.5 text-xs text-muted-inverse">
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-solar-amber"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-medium text-limestone">
                      Simulated demo submission:
                    </strong>{" "}
                    No real SMS messages, emails, or external CRM webhooks are triggered. Everything runs safely inside your browser.
                  </span>
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between gap-4 border-t border-basalt-border pt-6">
          <button
            type="button"
            onClick={() => goToStep(step - 1)}
            disabled={step === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              step === 0
                ? "cursor-not-allowed text-muted-inverse/40"
                : "text-limestone/80 hover:bg-white/5 hover:text-limestone"
            }`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => goToStep(step + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-solar-amber px-6 py-3 text-sm font-semibold text-basalt transition-colors hover:bg-solar-amber-soft"
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              form="funnel-contact-form"
              className="inline-flex items-center gap-2 rounded-xl bg-solar-amber px-6 py-3 text-sm font-semibold text-basalt transition-colors hover:bg-solar-amber-soft"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              See estimate &amp; run trace
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
