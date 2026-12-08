"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";

const RESEND_SECONDS = 60;

/** Keeps the 9 national digits; drops a pasted/autofilled +998 or 998 prefix. */
function toNational(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.length > 9 && d.startsWith("998")) d = d.slice(3);
  return d.slice(0, 9);
}

/** 901234567 -> "90 123 45 67" */
function formatNational(d: string) {
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
}

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const t = useTranslations("auth");
  const [digits, setDigits] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const phone = `+998${digits}`;
  const pretty = `+998 ${formatNational(digits)}`;

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  async function sendCode() {
    setError(null);
    if (digits.length !== 9) return setError(t("badPhone"));
    setBusy(true);
    const { error } = await authClient.phoneNumber.sendOtp({ phoneNumber: phone });
    setBusy(false);
    if (error) return setError(t("sendFailed"));
    setSent(true);
    setCode("");
    setLeft(RESEND_SECONDS);
  }

  async function verify(value = code) {
    if (value.length !== 6 || busy) return;
    setError(null);
    setBusy(true);
    const { error } = await authClient.phoneNumber.verify({ phoneNumber: phone, code: value });
    if (error) {
      setBusy(false);
      return setError(t("badCode"));
    }
    window.location.assign("/profillar");
  }

  return (
    <div>
      {!sent ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
          noValidate
        >
          <h2 className="text-title font-extrabold">{t("title")}</h2>
          <p className="mt-1 text-fg-muted">{t("subtitle")}</p>

          <label htmlFor="phone" className="mt-7 block text-sm font-bold">
            {t("phone")}
          </label>
          <div
            className="field mt-2 flex items-center gap-3 focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-soft)]"
            aria-invalid={error ? true : undefined}
          >
            <span className="shrink-0 rounded-lg bg-surface-sunken px-2 py-1 text-base font-bold text-fg-muted">+998</span>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              value={formatNational(digits)}
              onChange={(e) => setDigits(toNational(e.target.value))}
              placeholder="90 123 45 67"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "login-error" : undefined}
              className="min-w-0 flex-1 bg-transparent text-lg font-bold tracking-wide outline-none placeholder:font-semibold placeholder:text-fg-subtle"
            />
          </div>

          <ErrorText error={error} />

          <button type="submit" disabled={busy || digits.length !== 9} className="btn btn-primary mt-6 w-full">
            {busy ? <Spinner /> : t("sendCode")}
          </button>

          {googleEnabled && (
            <>
              <div className="my-6 flex items-center gap-3 text-sm text-fg-subtle">
                <span className="h-px flex-1 bg-line" />
                {t("or")}
                <span className="h-px flex-1 bg-line" />
              </div>
              <button
                type="button"
                onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/profillar" })}
                className="btn btn-secondary w-full"
              >
                <GoogleIcon /> {t("google")}
              </button>
            </>
          )}

          <p className="mt-6 text-center text-caption text-fg-subtle">{t.rich("terms", { link: (chunks) => <Link href="/maxfiylik" target="_blank" className="font-bold underline">{chunks}</Link> })}</p>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
          noValidate
        >
          <h2 className="text-title font-extrabold">{t("codeTitle")}</h2>
          <p className="mt-1 text-fg-muted">
            {t.rich("codeSent", {
              phone: pretty,
              b: (chunks) => <span className="font-bold whitespace-nowrap text-fg">{chunks}</span>,
            })}
          </p>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setError(null);
            }}
            className="mt-1 text-sm font-bold text-primary underline-offset-4 hover:underline"
          >
            {t("changePhone")}
          </button>

          <CodeInput
            value={code}
            label={t("codeLabel")}
            invalid={!!error}
            onChange={(v) => {
              setCode(v);
              setError(null);
              if (v.length === 6) void verify(v);
            }}
          />

          <ErrorText error={error} />

          <button type="submit" disabled={busy || code.length !== 6} className="btn btn-primary mt-6 w-full">
            {busy ? <Spinner /> : t("verify")}
          </button>

          <div className="mt-5 text-center">
            {left > 0 ? (
              <p className="text-sm text-fg-subtle">
                {t("resendIn", { time: `0:${String(left).padStart(2, "0")}` })}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void sendCode()}
                disabled={busy}
                aria-live="polite"
                className="text-sm font-bold text-primary underline-offset-4 hover:underline"
              >
                {t("resend")}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

/**
 * One real input (so paste, SMS autofill and screen readers work — WCAG 3.3.8),
 * drawn as six boxes underneath.
 */
function CodeInput({
  value, label, invalid, onChange,
}: { value: string; label: string; invalid: boolean; onChange: (v: string) => void }) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <div className="relative mt-6">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && (i === value.length || (value.length === 6 && i === 5));
          return (
            <div
              key={i}
              className={`grid h-14 place-items-center rounded-control border-2 bg-surface text-title font-black transition-colors ${
                invalid
                  ? "border-danger"
                  : active
                    ? "border-primary shadow-[0_0_0_3px_var(--primary-soft)]"
                    : value[i]
                      ? "border-line-strong"
                      : "border-line"
              }`}
            >
              {value[i] ?? (active ? <span className="h-6 w-0.5 animate-pulse bg-primary" /> : "")}
            </div>
          );
        })}
      </div>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? "login-error" : undefined}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p id="login-error" role="alert" className="mt-3 flex items-start gap-2 text-sm font-semibold text-danger">
      <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M10 1.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM9 6h2v5H9V6zm0 7h2v2H9v-2z" />
      </svg>
      {error}
    </p>
  );
}

function Spinner() {
  return <span className="size-5 animate-spin rounded-full border-[3px] border-current border-t-transparent" aria-hidden="true" />;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 01-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0012 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 010-4.2V7H2.1a11 11 0 000 10l3.7-2.9z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 002.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}
