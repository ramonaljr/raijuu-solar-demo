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
  Sun,
} from "lucide-react";
import {
  StepHeading,
  StepPrompt,
  focusFirstInvalid,
  useStepGuide,
} from "@/components/funnel/step-guide";
import { NextSteps } from "@/components/crm/next-steps";
import { CRM_LOOK } from "@/components/funnel/crm-dashboard";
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

    const weekday = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
    }).format(cursor);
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

/** What each step needs before the homeowner can move on */
const STEP_QUESTIONS: Record<string, string>[] = [
  { property: "a property type", ownership: "who owns the roof" },
  { bill: "your monthly bill" },
  { roof: "your roof exposure", storage: "an energy goal", timeline: "a timeline" },
];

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

  const guide = useStepGuide();
  const { pick } = guide;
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
  const [zipCode, setZipCode] = useState("");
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

    if (["commercial", "new-construction", "residential"].includes(rawType?.toLowerCase() ?? "")) pick("property");
    if (seededParts.some((part) => part.endsWith("/mo bill"))) pick("bill");
    if (seededParts.includes("mixed shade") || seededParts.includes("full sun")) pick("roof");
    if (rawBattery === "0" || rawBattery === "1") pick("storage");

    if (seededParts.length > 0) {
      setPreseededNote(
        `Pre-filled from calculator: ${seededParts.join(" · ")}`,
      );
    }
  }, [searchParams, pick]);

  const liveEstimate = useMemo(
    () =>
      estimateSolarSystem({
        monthlyBillUsd: exactBillUsd,
        propertyType:
          propertyType === "commercial" ? "commercial" : "residential",
        roofShade:
          roofCondition === "partial-shade" ? "partial-shade" : "full-sun",
        includeBattery: storageGoal !== "bill-offset-only",
      }),
    [exactBillUsd, propertyType, roofCondition, storageGoal],
  );

  function goToStep(nextStep: number) {
    setDirection(nextStep >= step ? 1 : -1);
    setStep(Math.max(0, Math.min(3, nextStep)));
  }

  function handleSelectBillTier(tier: FunnelBillTier) {
    setBillTier(tier);
    guide.pick("bill");
    setExactBillUsd(BILL_MIDPOINTS[tier]);
  }

  function handleExactBillChange(value: number) {
    setExactBillUsd(value);
    guide.pick("bill");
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

    if (!/^\d{5}(-\d{4})?$/.test(zipCode.trim())) {
      errors.zipCode = "Please enter a 5-digit ZIP code.";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      focusFirstInvalid(event.currentTarget);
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
      zipCode: zipCode.trim(),
    };

    const scoring = scoreSolarLead(answers);
    const estimate = estimateSolarSystem({
      monthlyBillUsd: exactBillUsd,
      propertyType:
        propertyType === "commercial" ? "commercial" : "residential",
      roofShade:
        roofCondition === "partial-shade" ? "partial-shade" : "full-sun",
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
    setPreseededNote(null);
    guide.reset();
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
    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-8"
      >
        {/* Top Estimate & AI Score Banner */}
        <section className="overflow-hidden rounded-2xl border border-solar-amber/30 bg-pure p-6 shadow-amber-halo sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-line bg-canvas px-3 py-1 text-[12px] text-muted-ink">
                  Demo Result
                </span>
              </div>

              <StepHeading ready={guide.ready} className="mt-4 text-2xl font-semibold tracking-[-0.025em] text-obsidian sm:text-3xl">
                {firstName}, your roof qualifies for a{" "}
                <span className="text-[#00693f]">
                  {submission.scoring.recommendedSystem}
                </span>
                .
              </StepHeading>

              <p className="mt-2.5 text-sm leading-relaxed text-muted-ink">
                Estimated savings below are calculated from your{" "}
                <span className="tabular-nums text-obsidian">
                  {formatUsd(submission.estimate.monthlyBillUsd)}/mo
                </span>{" "}
                bill in ZIP{" "}
                <span className="tabular-nums text-obsidian">
                  {submission.answers.zipCode}
                </span>
                .
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:self-center">
              {onOpenCrm && (
                <button
                  type="button"
                  onClick={onOpenCrm}
                  className="inline-flex items-center gap-2 rounded-[4px] bg-mint px-4 py-2.5 text-xs font-semibold text-obsidian transition-colors hover:bg-mint-hover"
                >
                  <span>See it in the CRM</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[4px] border border-line bg-obsidian px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-obsidian-elevated hover:text-[#00693f]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Start again
              </button>
            </div>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-3 border-t border-line pt-6 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-canvas p-4">
              <dt className="text-[12px] text-muted-ink">
                Est. Annual Savings
              </dt>
              <dd className="mt-1 text-2xl font-medium tabular-nums text-[#00693f]">
                {formatUsd(submission.estimate.estimatedAnnualSavingsUsd)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-4">
              <dt className="text-[12px] text-muted-ink">25-Yr Net Value</dt>
              <dd className="mt-1 text-2xl font-medium tabular-nums text-obsidian">
                {formatUsd(submission.estimate.twentyFiveYearSavingsUsd)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-4">
              <dt className="text-[12px] text-muted-ink">System Offset</dt>
              <dd className="mt-1 text-2xl font-medium tabular-nums text-obsidian">
                {submission.estimate.offsetPct}%
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-4">
              <dt className="text-[12px] text-muted-ink">Est. Payback</dt>
              <dd className="mt-1 text-2xl font-medium tabular-nums text-obsidian">
                {submission.estimate.paybackYears} yrs
              </dd>
            </div>
          </dl>

        </section>

        {/* Booking Picker + Live Automation Trace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Interactive 15-Minute Slot Picker */}
          <section className="flex flex-col rounded-2xl border border-line bg-pure p-6 shadow-basalt-float lg:col-span-5 sm:p-7">
            <div className="inline-flex items-center gap-2 text-[12px] text-[#00693f]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Step 2 · Book a visit
            </div>
            <h3 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-obsidian sm:text-2xl">
              Reserve a 15-minute LiDAR review
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-ink">
              Choose a day and time for a designer to go over your roof. This is a
              demo, so nothing is really booked.
            </p>

            {bookedSlotLabel ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-6 flex flex-1 flex-col justify-between rounded-xl border border-emerald-400/35 bg-emerald-400/10 p-5"
              >
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400/20 text-[#00693f]">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-[12px] text-[#00693f]">
                    Slot Reserved (Simulated)
                  </p>
                  <p className="mt-1.5 text-xl font-semibold text-obsidian">
                    {bookedSlotLabel}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-obsidian">
                    In production, calendar invites, SMS reminders, and a custom
                    shade layout packet are sent automatically to{" "}
                    <span className="">{submission.answers.email}</span>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setBookedSlotLabel(null)}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-canvas px-4 py-2 text-xs font-medium text-obsidian transition-colors hover:bg-canvas"
                >
                  Choose another time
                </button>
              </div>
            ) : (
              <div className="mt-6 flex flex-1 flex-col">
                <p className="text-[12px] text-muted-ink">Select day</p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {slotDays.map((day) => {
                    const isActive = day.id === (activeDay?.id ?? "day-0");
                    return (
                      <button
                        key={day.id}
                        type="button" aria-pressed={isActive}
                        onClick={() => {
                          setSelectedDayId(day.id);
                          setSelectedTime("");
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${
                          isActive
                            ? "border-solar-amber bg-[#d6f9e9] text-obsidian"
                            : "border-line bg-canvas text-muted-ink hover:border-line hover:text-obsidian"
                        }`}
                      >
                        <span className="block text-[12px] ">
                          {day.weekday}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold tabular-nums">
                          {day.dateLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-5 text-[12px] text-muted-ink">
                  Available slots (CT)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {(activeDay?.times ?? ["10:00 AM", "1:30 PM", "4:00 PM"]).map(
                    (time) => {
                      const isSelected = selectedTime === time;
                      return (
                        <button
                          key={time}
                          type="button" aria-pressed={isSelected}
                          onClick={() => setSelectedTime(time)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs tabular-nums transition-colors ${
                            isSelected
                              ? "border-solar-amber bg-solar-amber font-semibold text-basalt"
                              : "border-line bg-canvas text-obsidian hover:border-solar-amber/50"
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {time}
                        </button>
                      );
                    },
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
                        : "cursor-not-allowed border border-line bg-canvas text-muted-ink"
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

            <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs text-muted-ink">
              <span>Want this funnel built for your team?</span>
              <a
                href={hostBrand.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#00693f] transition-colors hover:text-[#00693f]"
              >
                Book build →
              </a>
            </div>
          </section>

          <div className="lg:col-span-7">
            <NextSteps
              {...CRM_LOOK}
              name={firstName}
              message={submission.sms.body}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  const progressPct = ((step + 1) / 4) * 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-pure shadow-basalt-float">
      {/* Progress Header */}
      <div className="border-b border-line bg-canvas px-5 py-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-[12px] font-medium text-[#00693f]">
              Step {step + 1} of 4
            </span>
            <span className="text-muted-ink">·</span>
            <span className="text-xs font-medium text-obsidian">
              {STEP_LABELS[step]}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-ink">
            <span className={guide.picked("bill") ? "hidden items-center gap-1.5 text-[12px] tabular-nums sm:inline-flex" : "hidden"}>
              <Sun className="h-3.5 w-3.5 text-[#00693f]" aria-hidden="true" />
              Est. {liveEstimate.systemKw} kW ·{" "}
              {formatUsd(liveEstimate.estimatedAnnualSavingsUsd)}/yr saved
            </span>
          </div>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface">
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
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-solar-amber/30 bg-[#d6f9e9] px-3 py-1 text-[12px] text-[#00693f]">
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
                <StepHeading ready={guide.ready} className="text-2xl font-semibold tracking-[-0.025em] text-obsidian sm:text-3xl">
                  What kind of property are we sizing?
                </StepHeading>
                <p className="mt-2 text-sm text-muted-ink">
                  This sets the electricity rate and the type of mounting we plan
                  for.
                </p>

                <div role="group" aria-label="Property type" className="mt-6 grid gap-3 sm:grid-cols-3">
                  {FUNNEL_PROPERTY_OPTIONS.map((option) => {
                    const selected = guide.picked("property") && propertyType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button" aria-pressed={selected}
                        onClick={() => {
                          setPropertyType(option.value);
                          guide.pick("property");
                          if (option.value === "commercial") {
                            setRoofCondition("flat-commercial");
                          }
                        }}
                        className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? "border-solar-amber bg-[#d6f9e9]"
                            : "border-line bg-canvas hover:border-line"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              selected
                                ? "border-solar-amber bg-solar-amber text-basalt"
                                : "border-line"
                            }`}
                          >
                            {selected && (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            )}
                          </span>
                          {option.badge && (
                            <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] text-[#00693f]">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-3.5 text-sm font-semibold text-obsidian">
                          {option.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-ink">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-7 border-t border-line pt-6">
                  <p className="text-[12px] text-muted-ink">Roof ownership</p>
                  <div role="group" aria-label="Roof ownership" className="mt-3 flex flex-wrap gap-2">
                    {OWNERSHIP_OPTIONS.map((item) => {
                      const selected = guide.picked("ownership") && ownership === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button" aria-pressed={selected}
                          onClick={() => { setOwnership(item.value); guide.pick("ownership"); }}
                          className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                            selected
                              ? "border-solar-amber bg-solar-amber text-basalt"
                              : "border-line bg-canvas text-obsidian hover:border-line"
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
                <StepHeading ready={guide.ready} className="text-2xl font-semibold tracking-[-0.025em] text-obsidian sm:text-3xl">
                  What&apos;s your average monthly electric bill?
                </StepHeading>
                <p className="mt-2 text-sm text-muted-ink">
                  Pick a range below or fine-tune the exact monthly figure for a
                  tighter system estimate.
                </p>

                <div role="group" aria-label="Monthly bill" className="mt-6 grid gap-3 sm:grid-cols-2">
                  {FUNNEL_BILL_OPTIONS.map((option) => {
                    const selected = guide.picked("bill") && billTier === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button" aria-pressed={selected}
                        onClick={() => handleSelectBillTier(option.value)}
                        className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? "border-solar-amber bg-[#d6f9e9]"
                            : "border-line bg-canvas hover:border-line"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-medium tabular-nums text-obsidian">
                            {option.label}
                          </span>
                          {option.badge && (
                            <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] text-[#00693f]">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-ink">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Exact Bill Fine-Tuner */}
                <div className="mt-6 rounded-xl border border-line bg-canvas p-5">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="exact-bill-slider"
                      className="text-xs font-medium text-obsidian"
                    >
                      Exact monthly bill (optional)
                    </label>
                    <span className="text-xl font-medium tabular-nums text-[#00693f]">
                      {guide.picked("bill") ? `${formatUsd(exactBillUsd)} / mo` : "Not set"}
                    </span>
                  </div>
                  <input
                    id="exact-bill-slider"
                    type="range"
                    min={120}
                    max={1200}
                    step={10}
                    value={exactBillUsd}
                    onChange={(e) =>
                      handleExactBillChange(Number(e.target.value))
                    }
                    className="mt-4 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface accent-solar-amber"
                  />
                  <div className="mt-2 flex justify-between text-[12px] tabular-nums text-muted-ink">
                    <span>$120</span>
                    <span>{guide.picked("bill") ? `Est. ${liveEstimate.systemKw} kW array` : "Drag to set"}</span>
                    <span>$1,200+</span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <StepHeading ready={guide.ready} className="text-2xl font-semibold tracking-[-0.025em] text-obsidian sm:text-3xl">
                    Roof sunlight, storage goal &amp; timeline
                  </StepHeading>
                  <p className="mt-2 text-sm text-muted-ink">
                    These answers set your system size and your estimate.
                  </p>
                </div>

                <div>
                  <p className="text-[12px] text-muted-ink">Roof exposure</p>
                  <div role="group" aria-label="Roof exposure" className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {FUNNEL_ROOF_OPTIONS.map((option) => {
                      const selected = guide.picked("roof") && roofCondition === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button" aria-pressed={selected}
                          onClick={() => { setRoofCondition(option.value); guide.pick("roof"); }}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-[#d6f9e9]"
                              : "border-line bg-canvas hover:border-line"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-obsidian">
                              {option.label}
                            </span>
                            {option.badge && (
                              <span className="text-[12px] text-[#00693f]">
                                {option.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-ink">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[12px] text-muted-ink">
                    Battery &amp; energy goal
                  </p>
                  <div role="group" aria-label="Battery and energy goal" className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {FUNNEL_STORAGE_OPTIONS.map((option) => {
                      const selected = guide.picked("storage") && storageGoal === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button" aria-pressed={selected}
                          onClick={() => { setStorageGoal(option.value); guide.pick("storage"); }}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-[#d6f9e9]"
                              : "border-line bg-canvas hover:border-line"
                          }`}
                        >
                          <p className="text-sm font-semibold text-obsidian">
                            {option.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-ink">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[12px] text-muted-ink">Target timeline</p>
                  <div role="group" aria-label="Target timeline" className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {FUNNEL_TIMELINE_OPTIONS.map((option) => {
                      const selected = guide.picked("timeline") && timeline === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button" aria-pressed={selected}
                          onClick={() => { setTimeline(option.value); guide.pick("timeline"); }}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? "border-solar-amber bg-[#d6f9e9]"
                              : "border-line bg-canvas hover:border-line"
                          }`}
                        >
                          <p className="text-sm font-semibold text-obsidian">
                            {option.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-ink">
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
                    <StepHeading ready={guide.ready} className="text-2xl font-semibold tracking-[-0.025em] text-obsidian sm:text-3xl">
                      Where should we send your instant estimate?
                    </StepHeading>
                    <p className="mt-2 text-sm text-muted-ink">
                      See your savings, then pick a time to talk it through.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrefillSample}
                    className="rounded-full border border-line bg-canvas px-3 py-1.5 text-[12px] text-[#00693f] transition-colors hover:border-solar-amber/50"
                  >
                    Prefill sample lead
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="funnel-name"
                      className="block text-xs font-medium text-obsidian"
                    >
                      Full name <span className="text-[#00693f]">*</span>
                    </label>
                    <input
                      id="funnel-name"
 aria-invalid={Boolean(formErrors.fullName)}
 aria-describedby={Boolean(formErrors.fullName) ? "funnel-name-error" : undefined}
                      type="text"
                      autoComplete="name"
                      placeholder="Jordan Mercer"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (formErrors.fullName)
                          setFormErrors((p) => ({ ...p, fullName: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-obsidian placeholder:text-muted-ink outline-none transition-colors focus:border-solar-amber ${
                        formErrors.fullName
                          ? "border-red-500/80"
                          : "border-line"
                      }`}
                    />
                    {formErrors.fullName && (
                      <p id="funnel-name-error" role="alert" className="mt-1 text-xs text-red-700">
                        {formErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-zip"
                      className="block text-xs font-medium text-obsidian"
                    >
                      ZIP code <span className="text-[#00693f]">*</span>
                    </label>
                    <input
                      id="funnel-zip"
 aria-invalid={Boolean(formErrors.zipCode)}
 aria-describedby={Boolean(formErrors.zipCode) ? "funnel-zip-error" : undefined}
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="78746"
                      value={zipCode}
                      onChange={(e) => {
                        setZipCode(e.target.value);
                        if (formErrors.zipCode)
                          setFormErrors((p) => ({ ...p, zipCode: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-[13px] tabular-nums text-obsidian placeholder:text-muted-ink outline-none transition-colors focus:border-solar-amber ${formErrors.zipCode ? "border-red-500/80" : "border-line"}`}
                    />
                    {formErrors.zipCode && (
                      <p id="funnel-zip-error" role="alert" className="mt-1 text-xs text-red-700">
                        {formErrors.zipCode}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-email"
                      className="block text-xs font-medium text-obsidian"
                    >
                      Email address <span className="text-[#00693f]">*</span>
                    </label>
                    <input
                      id="funnel-email"
 aria-invalid={Boolean(formErrors.email)}
 aria-describedby={Boolean(formErrors.email) ? "funnel-email-error" : undefined}
                      type="email"
                      autoComplete="email"
                      placeholder="jordan@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formErrors.email)
                          setFormErrors((p) => ({ ...p, email: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-obsidian placeholder:text-muted-ink outline-none transition-colors focus:border-solar-amber ${
                        formErrors.email ? "border-red-500/80" : "border-line"
                      }`}
                    />
                    {formErrors.email && (
                      <p id="funnel-email-error" role="alert" className="mt-1 text-xs text-red-700">
                        {formErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="funnel-phone"
                      className="block text-xs font-medium text-obsidian"
                    >
                      Mobile phone <span className="text-[#00693f]">*</span>
                    </label>
                    <input
                      id="funnel-phone"
 aria-invalid={Boolean(formErrors.phone)}
 aria-describedby={Boolean(formErrors.phone) ? "funnel-phone-error" : undefined}
                      type="tel"
                      autoComplete="tel"
                      placeholder="(512) 555-0192"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formErrors.phone)
                          setFormErrors((p) => ({ ...p, phone: "" }));
                      }}
                      className={`mt-1.5 w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-[13px] tabular-nums text-obsidian placeholder:font-sans placeholder:text-muted-ink outline-none transition-colors focus:border-solar-amber ${
                        formErrors.phone ? "border-red-500/80" : "border-line"
                      }`}
                    />
                    {formErrors.phone && (
                      <p id="funnel-phone-error" role="alert" className="mt-1 text-xs text-red-700">
                        {formErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-line bg-canvas p-3.5 text-xs text-muted-ink">
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00693f]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-medium text-obsidian">
                      Simulated demo submission:
                    </strong>{" "}
                    No real SMS messages, emails, or CRM updates are sent.
                    Everything runs safely inside your browser.
                  </span>
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>

        <StepPrompt className="mt-5 text-red-700">{guide.prompt}</StepPrompt>

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-6">
          <button
            type="button"
            onClick={() => goToStep(step - 1)}
            disabled={step === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              step === 0
                ? "cursor-not-allowed text-muted-ink"
                : "text-obsidian hover:bg-surface hover:text-obsidian"
            }`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (guide.check(STEP_QUESTIONS[step])) goToStep(step + 1);
              }}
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
              See my estimate
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
