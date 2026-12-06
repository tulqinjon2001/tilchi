"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const t = useTranslations("auth");
  const [digits, setDigits] = useState(""); // 9 digits after +998
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const phone = `+998${digits}`;

  async function sendCode() {
    setError(null);
    if (!/^\d{9}$/.test(digits)) return setError(t("badPhone"));
    setBusy(true);
    const { error } = await authClient.phoneNumber.sendOtp({ phoneNumber: phone });
    setBusy(false);
    if (error) return setError(t("sendFailed"));
    setSent(true);
  }

  async function verify() {
    setError(null);
    setBusy(true);
    const { error } = await authClient.phoneNumber.verify({ phoneNumber: phone, code });
    setBusy(false);
    if (error) return setError(t("badCode"));
    window.location.assign("/profillar");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {!sent ? (
        <>
          <label className="block text-sm">{t("phone")}</label>
          <div className="flex items-center gap-2">
            <span className="text-neutral-600">+998</span>
            <input
              inputMode="numeric"
              maxLength={9}
              value={digits}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, ""))}
              className="w-full rounded border p-2"
              placeholder="901234567"
            />
          </div>
          <button onClick={sendCode} disabled={busy} className="w-full rounded bg-black p-2 text-white disabled:opacity-50">
            {t("sendCode")}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-neutral-600">{t("codeSent", { phone })}</p>
          <input
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded border p-2 text-center tracking-widest"
          />
          <button onClick={verify} disabled={busy || code.length !== 6} className="w-full rounded bg-black p-2 text-white disabled:opacity-50">
            {t("verify")}
          </button>
          <button onClick={() => setSent(false)} className="text-sm underline">{t("changePhone")}</button>
        </>
      )}
      {googleEnabled && (
        <button
          onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/profillar" })}
          className="w-full rounded border p-2"
        >
          {t("google")}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
