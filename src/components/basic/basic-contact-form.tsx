"use client";

import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  propertyType: "residential" | "commercial";
  monthlyBill: string;
  message: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const INITIAL_STATE: FormState = {
  fullName: "",
  email: "",
  phone: "",
  propertyType: "residential",
  monthlyBill: "$200 – $350 / mo",
  message: "",
};

function validateForm(values: FormState): FormErrors {
  const errors: FormErrors = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = "Please enter your full name.";
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(values.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 7) {
    errors.phone = "Please enter a phone number with at least 7 digits.";
  }

  return errors;
}

export function BasicContactForm() {
  const [values, setValues] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  function updateField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmittedAt(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date())
    );
  }

  function handleReset() {
    setValues(INITIAL_STATE);
    setErrors({});
    setSubmittedAt(null);
  }

  if (submittedAt) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-stone-border bg-white p-7 shadow-soft-stone sm:p-9"
      >
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-amber-glow text-solar-amber-deep">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
          Simulated Quote Request Received · {submittedAt}
        </p>

        <h3 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink">
          Thanks, {values.fullName.trim().split(/\s+/)[0]}. We&apos;ll be in touch.
        </h3>

        <p className="mt-3 text-sm leading-relaxed text-muted-ink">
          In a live deployment, this form notifies the estimating team and logs your{" "}
          <span className="font-medium text-ink">{values.propertyType}</span> inquiry ({values.monthlyBill}) for a roof and utility review.
        </p>

        <dl className="mt-6 grid gap-3 rounded-lg border border-stone-border bg-limestone/70 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-ink">
              Email
            </dt>
            <dd className="mt-0.5 truncate font-medium text-ink">{values.email}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-ink">
              Phone
            </dt>
            <dd className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-ink">
              {values.phone}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-muted-ink">
          Demo disclosure: No email or message was actually sent. This static brochure uses a standard contact form with no automated lead scoring or instant SMS follow-up.
        </p>

        <button
          type="button"
          onClick={handleReset}
          className="mt-6 inline-flex items-center gap-2 rounded-lg border border-stone-border bg-limestone px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink/40 hover:bg-warm-stone"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-stone-border bg-white p-7 shadow-soft-stone sm:p-9"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-border pb-4">
        <h3 className="font-serif text-2xl font-normal tracking-[-0.015em] text-ink">
          Request a written quote
        </h3>
        <span className="rounded-full border border-stone-border bg-limestone px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-ink">
          Demo Form
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="basic-name"
            className="block text-xs font-medium text-ink"
          >
            Full name <span className="text-solar-amber-deep">*</span>
          </label>
          <input
            id="basic-name"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="Alex Rivera"
            value={values.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            className={`mt-1.5 w-full rounded-lg border bg-limestone/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/60 outline-none transition-colors focus:border-ink focus:bg-white ${
              errors.fullName ? "border-red-600/70" : "border-stone-border"
            }`}
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="basic-email"
            className="block text-xs font-medium text-ink"
          >
            Email address <span className="text-solar-amber-deep">*</span>
          </label>
          <input
            id="basic-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alex@example.com"
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
            className={`mt-1.5 w-full rounded-lg border bg-limestone/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/60 outline-none transition-colors focus:border-ink focus:bg-white ${
              errors.email ? "border-red-600/70" : "border-stone-border"
            }`}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-700">{errors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="basic-phone"
            className="block text-xs font-medium text-ink"
          >
            Phone number <span className="text-solar-amber-deep">*</span>
          </label>
          <input
            id="basic-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="(512) 555-0148"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            className={`mt-1.5 w-full rounded-lg border bg-limestone/50 px-3.5 py-2.5 font-mono text-[13px] text-ink placeholder:font-sans placeholder:text-muted-ink/60 outline-none transition-colors focus:border-ink focus:bg-white ${
              errors.phone ? "border-red-600/70" : "border-stone-border"
            }`}
          />
          {errors.phone && (
            <p className="mt-1 text-xs text-red-700">{errors.phone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="basic-property"
            className="block text-xs font-medium text-ink"
          >
            Property type
          </label>
          <select
            id="basic-property"
            name="propertyType"
            value={values.propertyType}
            onChange={(e) =>
              updateField(
                "propertyType",
                e.target.value as "residential" | "commercial"
              )
            }
            className="mt-1.5 w-full rounded-lg border border-stone-border bg-limestone/50 px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink focus:bg-white"
          >
            <option value="residential">Residential home</option>
            <option value="commercial">Commercial building</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="basic-bill"
            className="block text-xs font-medium text-ink"
          >
            Avg. monthly electric bill
          </label>
          <select
            id="basic-bill"
            name="monthlyBill"
            value={values.monthlyBill}
            onChange={(e) => updateField("monthlyBill", e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-stone-border bg-limestone/50 px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink focus:bg-white"
          >
            <option value="Under $200 / mo">Under $200 / mo</option>
            <option value="$200 – $350 / mo">$200 – $350 / mo</option>
            <option value="$350 – $600 / mo">$350 – $600 / mo</option>
            <option value="$600+ / mo">$600+ / mo</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="basic-message"
            className="block text-xs font-medium text-ink"
          >
            Project notes <span className="text-muted-ink">(optional)</span>
          </label>
          <textarea
            id="basic-message"
            name="message"
            rows={3}
            placeholder="Roof age, EV charger plans, or backup power priorities..."
            value={values.message}
            onChange={(e) => updateField("message", e.target.value)}
            className="mt-1.5 w-full resize-y rounded-lg border border-stone-border bg-limestone/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/60 outline-none transition-colors focus:border-ink focus:bg-white"
          />
        </div>
      </div>

      <button
        type="submit"
        className="mt-6 w-full rounded-lg bg-basalt px-5 py-3 text-sm font-semibold text-limestone transition-colors hover:bg-basalt-elevated"
      >
        Submit quote request
      </button>

      <p className="mt-3 text-center text-xs text-muted-ink">
        Simulated brochure submission — no real data leaves your browser.
      </p>
    </form>
  );
}
