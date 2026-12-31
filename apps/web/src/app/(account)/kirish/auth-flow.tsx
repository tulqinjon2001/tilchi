"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { BrandLogo } from "@/components/brand";
import { icons } from "@/components/icons";
import { IconTile } from "@/components/icon-tile";
import { LoginForm } from "./login-form";

/**
 * Phone: welcome screen first, then the phone/SMS form (one tap, no carousel).
 * Desktop: welcome on the left, form on the right, both visible.
 */
export function AuthFlow({ googleEnabled }: { googleEnabled: boolean }) {
  const t = useTranslations("welcome");
  const [step, setStep] = useState<"welcome" | "form">("welcome");

  return (
    <div className="bg-app min-h-dvh lg:grid lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <section
        className={`${step === "welcome" ? "flex" : "hidden"} min-h-dvh flex-col px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:flex lg:h-dvh lg:min-h-0 lg:justify-center lg:px-16 lg:py-8 xl:px-24`}
      >
        {/* On phones `contents` keeps the flex column (button pinned to the bottom); on desktop it centers the block. */}
        <div className="contents lg:mx-auto lg:block lg:w-full lg:max-w-md fit-height">
          <BrandLogo />
          <h1 className="mt-7 text-[2.25rem] leading-[1.1] font-black tracking-tight lg:mt-6 lg:text-5xl">
            <span className="text-primary">{t("line1")}</span>
            <br />
            {t("line2")}
          </h1>
          <p className="mt-3 max-w-sm font-medium text-fg-muted">{t("text")}</p>

          <Showcase />
        </div>

        <div className="mt-auto space-y-3 lg:hidden">
          <button onClick={() => setStep("form")} className="btn btn-primary w-full text-lg">
            {t("start")}
          </button>
          <p className="text-center text-sm font-semibold text-fg-muted">
            {t("haveAccount")}{" "}
            <button onClick={() => setStep("form")} className="font-extrabold text-primary underline-offset-4 hover:underline">
              {t("signIn")}
            </button>
          </p>
        </div>
      </section>

      <section
        className={`${step === "form" ? "flex" : "hidden"} min-h-dvh flex-col lg:h-dvh lg:min-h-0 px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:flex lg:items-center lg:justify-center lg:bg-surface/60 lg:backdrop-blur`}
      >
        <div className="flex items-center gap-3 lg:hidden">
          <button
            onClick={() => setStep("welcome")}
            aria-label={t("back")}
            className="grid size-11 place-items-center rounded-full bg-surface shadow-card"
          >
            <icons.arrowLeft />
          </button>
        </div>
        <div className="mx-auto mt-6 w-full max-w-sm lg:mt-0 fit-height">
          <div className="card p-6 lg:shadow-none lg:bg-transparent lg:p-0">
            <LoginForm googleEnabled={googleEnabled} />
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * The reference's illustration + floating stat cards, made from the product itself:
 * a flashcard in the middle, three small cards around it. Decorative.
 */
function Showcase() {
  const t = useTranslations("welcome");
  return (
    <div aria-hidden="true" className="relative mx-auto my-7 h-[19rem] w-full max-w-sm shrink-0 select-none lg:mx-0 lg:mt-8 lg:mb-0">
      {/* flashcard */}
      <div className="absolute top-8 left-1 w-[13.5rem] rotate-[-4deg] rounded-[1.75rem] bg-hero p-5 text-white shadow-[0_24px_50px_-20px_oklch(0.44_0.074_206.4/0.8)]">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-caption font-bold">EN</span>
          <span className="grid size-9 place-items-center rounded-full bg-white text-primary">
            <icons.headphones width={18} height={18} />
          </span>
        </div>
        <p className="mt-6 text-[2.5rem] leading-none font-black">apple</p>
        <p className="mt-1 text-sm text-brand-100">/ˈæp.əl/</p>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/12 px-3 py-2.5">
          <span className="font-extrabold">olma</span>
          <span className="rounded-full bg-sun-400 px-2.5 py-0.5 text-caption font-black text-ink-900">{t("know")}</span>
        </div>
      </div>

      {/* floating cards */}
      <div className="absolute top-0 right-0 flex items-center gap-2.5 rounded-2xl border border-line bg-surface py-2 pr-3.5 pl-2 shadow-card">
        <IconTile icon="kitoblar" size="sm" />
        <div className="leading-tight">
          <p className="text-sm font-extrabold">{t("cardBook")}</p>
          <p className="text-caption text-fg-muted">{t("cardBookSub")}</p>
        </div>
      </div>
      <div className="absolute top-[40%] right-0 flex items-center gap-2.5 rounded-2xl border border-line bg-surface py-2 pr-3.5 pl-2 shadow-card">
        <IconTile icon="target" size="sm" />
        <div className="leading-tight">
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            65% <span className="h-1.5 w-8 rounded-full bg-sun-400" />
          </p>
          <p className="text-caption text-fg-muted">{t("cardGoal")}</p>
        </div>
      </div>
      <div className="absolute right-3 bottom-10 flex items-center gap-2.5 rounded-2xl border border-line bg-surface py-2 pr-3.5 pl-2 shadow-card">
        <IconTile icon="lugat" size="sm" />
        <div className="leading-tight">
          <p className="text-sm font-extrabold">{t("cardWords")}</p>
          <p className="text-caption text-fg-muted">{t("cardWordsSub")}</p>
        </div>
      </div>
      <div className="absolute bottom-0 left-8 flex items-center gap-2 rounded-2xl border border-line bg-surface py-2 pr-3.5 pl-2 shadow-card">
        <IconTile icon="flame" size="sm" />
        <p className="text-sm font-extrabold">{t("cardStreak")}</p>
      </div>
    </div>
  );
}
