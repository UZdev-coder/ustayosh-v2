"use client";

import { KeyRound, LogIn, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { SegmentedTabs } from "@/components/segmented-tabs";
import { SelectMenu } from "@/components/select-menu";
import { useRouter } from "@/i18n/navigation";
import { REGION_CODES } from "@/lib/regions";
import { trpc } from "@/lib/trpc";
import type { Region } from "@/lib/types";

type AuthMode = "login" | "register";

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  region?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthForm({ nextPath }: { nextPath: string }) {
  const t = useTranslations("auth");
  const tRegions = useTranslations("regions");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [region, setRegion] = useState<Region | "">("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const login = trpc.auth.login.useMutation();
  const register = trpc.auth.register.useMutation();

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrors({});
    setFormError(null);
  }

  function finish() {
    router.push(nextPath);
    router.refresh();
  }

  function validate(isRegister: boolean): FieldErrors {
    const next: FieldErrors = {};
    if (isRegister && name.trim().length < 2) next.name = t("errors.name");
    if (!EMAIL_PATTERN.test(email.trim())) next.email = t("errors.email");
    if (password.length < 8) next.password = t("errors.password");
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const isRegister = mode === "register";
    const nextErrors = validate(isRegister);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      if (isRegister) {
        await register.mutateAsync({
          name: name.trim(),
          email: email.trim(),
          password,
          region: region === "" ? undefined : region,
        });
      } else {
        await login.mutateAsync({ email: email.trim(), password });
      }
      finish();
    } catch (error) {
      setFormError(error instanceof Error && error.message ? error.message : tCommon("error"));
      setBusy(false);
    }
  }

  async function handleDemo(email: string) {
    if (busy) return;
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      await login.mutateAsync({ email, password: "demo1234" });
      finish();
    } catch (error) {
      setFormError(error instanceof Error && error.message ? error.message : tCommon("error"));
      setBusy(false);
    }
  }

  const isRegister = mode === "register";

  return (
    <div className="mx-auto w-full max-w-auth">
      <div className="text-center">
        <p className="eyebrow">{t("tabLogin")}</p>
        <h1 className="display mt-4 text-3xl sm:text-4xl">
          {isRegister ? t("registerTitle") : t("loginTitle")}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted sm:text-body">
          {isRegister ? t("registerSubtitle") : t("loginSubtitle")}
        </p>
      </div>

      <div className="glass-surface mt-7 rounded-panel p-5 sm:p-7">
        <SegmentedTabs<AuthMode>
          options={[
            { value: "login", label: t("tabLogin") },
            { value: "register", label: t("tabRegister") },
          ]}
          value={mode}
          onChange={switchMode}
          ariaLabel={`${t("tabLogin")} / ${t("tabRegister")}`}
          className="w-full"
        />

        <form onSubmit={handleSubmit} noValidate className="mt-6">
          <div className="space-y-4">
            {isRegister ? (
              <div>
                <label htmlFor="auth-name" className="label">
                  {t("nameLabel")}
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("namePlaceholder")}
                  className="field"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "auth-name-error" : undefined}
                  maxLength={80}
                />
                {errors.name ? (
                  <p id="auth-name-error" className="error-text">
                    {errors.name}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="label">
                {t("emailLabel")}
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("emailPlaceholder")}
                className="field"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "auth-email-error" : undefined}
                maxLength={160}
                required
              />
              {errors.email ? (
                <p id="auth-email-error" className="error-text">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="auth-password" className="label">
                {t("passwordLabel")}
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("passwordPlaceholder")}
                className="field"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "auth-password-error" : undefined}
                minLength={8}
                maxLength={200}
                required
              />
              {errors.password ? (
                <p id="auth-password-error" className="error-text">
                  {errors.password}
                </p>
              ) : null}
            </div>

            {isRegister ? (
              <div>
                <label htmlFor="auth-region" className="label">
                  {t("regionLabel")}
                </label>
                <SelectMenu
                  id="auth-region"
                  value={region}
                  onChange={(value) => setRegion(value as Region | "")}
                  options={[
                    { value: "", label: t("regionPlaceholder") },
                    ...REGION_CODES.map((code) => ({ value: code, label: tRegions(code) })),
                  ]}
                />
              </div>
            ) : null}
          </div>

          {formError ? (
            <p
              role="alert"
              className="mt-4 rounded-2xl bg-danger-bg px-4 py-3 text-sm font-semibold text-danger"
            >
              {formError}
            </p>
          ) : null}

          <button type="submit" disabled={busy} className="btn btn-primary btn-block btn-lg mt-6">
            {isRegister ? (
              <UserPlus size={17} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <LogIn size={17} strokeWidth={2.2} aria-hidden="true" />
            )}
            {busy ? t("submitting") : isRegister ? t("submitRegister") : t("submitLogin")}
          </button>
        </form>

        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-meta text-muted">
          <span>{isRegister ? t("haveAccount") : t("noAccount")}</span>
          <button
            type="button"
            onClick={() => switchMode(isRegister ? "login" : "register")}
            className="rounded-sm font-bold text-accent-ink underline decoration-accent-ink/40 underline-offset-4 hover:decoration-accent-ink"
          >
            {isRegister ? t("toLogin") : t("toRegister")}
          </button>
        </p>

        <div className="mt-6 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="text-caption font-bold tracking-[0.14em] text-muted uppercase">
            {tCommon("or")}
          </span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <div className="card-soft mt-5 p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-ink">
              <Sparkles size={17} strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight text-ink">{t("demoTitle")}</p>
              <p className="mt-0.5 text-xs text-muted">{t("demoHint")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleDemo("jasur@ustayosh.uz")}
            disabled={busy}
            className="btn btn-secondary btn-block mt-4"
          >
            <KeyRound size={16} strokeWidth={2.2} aria-hidden="true" />
            {t("demoButton")}
          </button>

          <div className="mt-4 border-t border-line pt-4">
            <p className="text-xs text-muted">{t("demoAdminHint")}</p>
            <button
              type="button"
              onClick={() => void handleDemo("admin@ustayosh.uz")}
              disabled={busy}
              className="btn btn-secondary btn-block mt-2.5"
            >
              <ShieldCheck size={16} strokeWidth={2.2} aria-hidden="true" />
              {t("demoAdminButton")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
