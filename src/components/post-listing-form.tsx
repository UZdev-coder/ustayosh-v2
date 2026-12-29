"use client";

import { ArrowLeftRight, Briefcase, CheckCircle2, Plus, Rocket, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { SelectMenu } from "@/components/select-menu";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import {
  DEFAULT_COMMISSION_BPS,
  calculatePerformerPayout,
  formatUzs,
  somToTiyin,
} from "@/lib/money";
import { REGION_CODES } from "@/lib/regions";
import { trpc } from "@/lib/trpc";
import {
  CATEGORIES,
  createListingInputSchema,
  type Category,
  type ListingType,
  type Region,
} from "@/lib/types";

interface FieldErrors {
  title?: string;
  description?: string;
  category?: string;
  region?: string;
  budget?: string;
  offered?: string;
  wanted?: string;
}

type SkillKind = "offered" | "wanted";

interface SkillEditorProps {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  addLabel: string;
  removeLabel: (skill: string) => string;
  values: string[];
  input: string;
  tone: "accent" | "sand";
  error?: string;
  onInputChange: (value: string) => void;
  onAdd: (raw: string) => void;
  onRemove: (skill: string) => void;
}

function SkillEditor({
  id,
  label,
  hint,
  placeholder,
  addLabel,
  removeLabel,
  values,
  input,
  tone,
  error,
  onInputChange,
  onAdd,
  onRemove,
}: SkillEditorProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      onAdd(input);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (input.trim() !== "") onAdd(input);
          }}
          placeholder={placeholder}
          className="field field-sm"
          maxLength={80}
          enterKeyHint="done"
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-hint`}
        />
        <button
          type="button"
          onClick={() => onAdd(input)}
          className="btn btn-secondary btn-sm h-compact shrink-0 px-3.5"
        >
          <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
          {addLabel}
        </button>
      </div>
      <p id={`${id}-hint`} className="hint">
        {hint}
      </p>

      {values.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {values.map((skill) => (
            <li
              key={skill}
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full py-0.5 pr-1 pl-3 text-meta font-semibold",
                tone === "accent" ? "bg-accent-50 text-accent-ink" : "bg-sand-50 text-sand-ink",
              )}
            >
              {skill}
              <button
                type="button"
                onClick={() => onRemove(skill)}
                aria-label={removeLabel(skill)}
                className="grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]"
              >
                <X size={13} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}

export function PostListingForm({ defaultRegion }: { defaultRegion: Region | null }) {
  const t = useTranslations("post");
  const tCats = useTranslations("categories");
  const tRegions = useTranslations("regions");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const utils = trpc.useUtils();

  const [type, setType] = useState<ListingType>("ISH_BOR");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [region, setRegion] = useState<Region | "">(defaultRegion ?? "");
  const [budget, setBudget] = useState("");
  const [offered, setOffered] = useState<string[]>([]);
  const [wanted, setWanted] = useState<string[]>([]);
  const [offeredInput, setOfferedInput] = useState("");
  const [wantedInput, setWantedInput] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const create = trpc.listing.create.useMutation({
    onSuccess: async (listing) => {
      await Promise.allSettled([
        utils.listing.list.invalidate(),
        utils.listing.my.invalidate(),
        utils.listing.stats.invalidate(),
      ]);
      router.push(`/listing/${listing.id}`);
      router.refresh();
    },
    onError: (error) => setFormError(error.message || t("errors.generic")),
  });

  const isJob = type === "ISH_BOR";
  const budgetDigits = budget.replace(/[\s\u00A0]/g, "");
  const budgetSom = budgetDigits === "" ? Number.NaN : Number(budgetDigits);
  const budgetValid = Number.isFinite(budgetSom) && budgetSom >= 1000;
  const previewPayout = budgetValid
    ? formatUzs(calculatePerformerPayout(somToTiyin(budgetSom), DEFAULT_COMMISSION_BPS))
    : null;

  function clearError(field: keyof FieldErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function switchType(next: ListingType) {
    setType(next);
    setErrors({});
    setFormError(null);
  }

  function addSkill(kind: SkillKind, raw: string) {
    const parts = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const setter = kind === "offered" ? setOffered : setWanted;
    setter((prev) => {
      const next = [...prev];
      for (const part of parts) {
        const value = part.slice(0, 40).trim();
        if (value && !next.includes(value) && next.length < 8) next.push(value);
      }
      return next;
    });

    if (kind === "offered") setOfferedInput("");
    else setWantedInput("");
    clearError(kind);
  }

  function removeSkill(kind: SkillKind, skill: string) {
    const setter = kind === "offered" ? setOffered : setWanted;
    setter((prev) => prev.filter((item) => item !== skill));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    setFormError(null);

    const nextErrors: FieldErrors = {};
    const categoryValue = category === "" ? null : category;

    if (region === "") nextErrors.region = t("regionPlaceholder");
    if (categoryValue === null) nextErrors.category = t("errors.category");
    if (isJob && !budgetValid) nextErrors.budget = t("errors.budget");
    if (!isJob) {
      if (offered.length === 0) nextErrors.offered = t("errors.offered");
      if (wanted.length === 0) nextErrors.wanted = t("errors.wanted");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const candidate = {
      type,
      title: title.trim(),
      description: description.trim(),
      category: categoryValue,
      region: region as Region,
      priceTiyin: isJob ? somToTiyin(budgetSom) : null,
      skillOffered: isJob ? null : offered,
      skillWanted: isJob ? null : wanted,
    };

    const parsed = createListingInputSchema.safeParse(candidate);
    if (!parsed.success) {
      const mapped: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path[0];
        if (path === "title") mapped.title = t("errors.title");
        else if (path === "description") mapped.description = t("errors.description");
        else if (path === "priceTiyin") mapped.budget = t("errors.budget");
        else if (path === "skillOffered") mapped.offered = t("errors.offered");
        else if (path === "skillWanted") mapped.wanted = t("errors.wanted");
        else if (path === "category") mapped.category = t("errors.category");
      }
      setErrors(mapped);
      if (Object.keys(mapped).length === 0) setFormError(t("errors.generic"));
      return;
    }

    setErrors({});
    create.mutate(parsed.data);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7 md:p-8">
      <fieldset>
        <legend className="label">{t("typeLabel")}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={isJob}
            onClick={() => switchType("ISH_BOR")}
            className={cn(
              "rounded-2xl border p-4 text-left transition-colors",
              isJob
                ? "border-accent-700 bg-accent-50 ring-2 ring-[color-mix(in_srgb,var(--emerald)_28%,transparent)]"
                : "border-line-strong bg-surface hover:border-ink",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-extrabold text-ink">
                <Briefcase size={16} strokeWidth={2.2} className="text-accent-ink" aria-hidden="true" />
                {t("typeJob")}
              </span>
              {isJob ? (
                <CheckCircle2 size={19} strokeWidth={2.2} className="text-accent-ink" aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="size-swatch rounded-full border-2 border-line-strong" />
              )}
            </span>
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">
              {t("typeJobDesc")}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={!isJob}
            onClick={() => switchType("ALMASHUV")}
            className={cn(
              "rounded-2xl border p-4 text-left transition-colors",
              !isJob
                ? "border-[var(--sand-ink)] bg-sand-50 ring-2 ring-[color-mix(in_srgb,var(--sand-ink)_22%,transparent)]"
                : "border-line-strong bg-surface hover:border-ink",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-extrabold text-ink">
                <ArrowLeftRight size={16} strokeWidth={2.2} className="text-sand-ink" aria-hidden="true" />
                {t("typeSwap")}
              </span>
              {!isJob ? (
                <CheckCircle2 size={19} strokeWidth={2.2} className="text-sand-ink" aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="size-swatch rounded-full border-2 border-line-strong" />
              )}
            </span>
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">
              {t("typeSwapDesc")}
            </span>
          </button>
        </div>
      </fieldset>

      <div className="mt-6">
        <label htmlFor="post-title" className="label">
          {t("titleLabel")}
        </label>
        <input
          id="post-title"
          type="text"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clearError("title");
          }}
          placeholder={t("titlePlaceholder")}
          className="field"
          maxLength={120}
          required
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "post-title-error" : undefined}
        />
        {errors.title ? (
          <p id="post-title-error" className="error-text">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className="mt-5">
        <label htmlFor="post-description" className="label">
          {t("descriptionLabel")}
        </label>
        <textarea
          id="post-description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            clearError("description");
          }}
          placeholder={t("descriptionPlaceholder")}
          className="field"
          rows={6}
          maxLength={3000}
          required
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "post-description-error" : undefined}
        />
        {errors.description ? (
          <p id="post-description-error" className="error-text">
            {errors.description}
          </p>
        ) : null}
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="post-category" className="label">
            {t("categoryLabel")}
          </label>
          <SelectMenu
            id="post-category"
            value={category}
            onChange={(value) => {
              setCategory(value as Category | "");
              clearError("category");
            }}
            options={[
              { value: "", label: t("categoryPlaceholder") },
              ...CATEGORIES.map((item) => ({ value: item, label: tCats(item) })),
            ]}
            invalid={Boolean(errors.category)}
            describedBy={errors.category ? "post-category-error" : undefined}
          />
          {errors.category ? (
            <p id="post-category-error" className="error-text">
              {errors.category}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="post-region" className="label">
            {t("regionLabel")}
          </label>
          <SelectMenu
            id="post-region"
            value={region}
            onChange={(value) => {
              setRegion(value as Region | "");
              clearError("region");
            }}
            options={[
              { value: "", label: t("regionPlaceholder") },
              ...REGION_CODES.map((code) => ({ value: code, label: tRegions(code) })),
            ]}
            invalid={Boolean(errors.region)}
            describedBy={errors.region ? "post-region-error" : undefined}
          />
          {errors.region ? (
            <p id="post-region-error" className="error-text">
              {errors.region}
            </p>
          ) : null}
        </div>
      </div>

      {isJob ? (
        <div className="mt-5">
          <label htmlFor="post-budget" className="label">
            {t("budgetLabel")}
          </label>
          <div className="relative">
            <input
              id="post-budget"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={budget}
              onChange={(event) => {
                setBudget(event.target.value);
                clearError("budget");
              }}
              placeholder={t("budgetPlaceholder")}
              className="field field-suffix"
              aria-invalid={Boolean(errors.budget)}
              aria-describedby="post-budget-hint"
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-bold text-muted">
              so&apos;m
            </span>
          </div>
          <p id="post-budget-hint" className="hint">
            {previewPayout ? t("budgetHint", { payout: previewPayout }) : t("budgetHintEmpty")}
          </p>
          {errors.budget ? <p className="error-text">{errors.budget}</p> : null}
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <SkillEditor
            id="post-offered"
            label={t("offeredLabel")}
            hint={t("offeredHint")}
            placeholder={t("offeredPlaceholder")}
            addLabel={t("addSkill")}
            removeLabel={(skill) => t("removeSkill", { skill })}
            values={offered}
            input={offeredInput}
            tone="accent"
            error={errors.offered}
            onInputChange={setOfferedInput}
            onAdd={(raw) => addSkill("offered", raw)}
            onRemove={(skill) => removeSkill("offered", skill)}
          />
          <SkillEditor
            id="post-wanted"
            label={t("wantedLabel")}
            hint={t("wantedHint")}
            placeholder={t("wantedPlaceholder")}
            addLabel={t("addSkill")}
            removeLabel={(skill) => t("removeSkill", { skill })}
            values={wanted}
            input={wantedInput}
            tone="sand"
            error={errors.wanted}
            onInputChange={setWantedInput}
            onAdd={(raw) => addSkill("wanted", raw)}
            onRemove={(skill) => removeSkill("wanted", skill)}
          />
        </div>
      )}

      {formError ? (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-danger-bg px-4 py-3 text-sm font-semibold text-danger"
        >
          {formError}
        </p>
      ) : null}

      <div className="mt-7 flex flex-col-reverse gap-2.5 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="btn btn-ghost">
          {tCommon("cancel")}
        </Link>
        <button type="submit" disabled={create.isPending} className="btn btn-primary btn-lg">
          <Rocket size={17} strokeWidth={2.2} aria-hidden="true" />
          {create.isPending ? t("submitting") : t("submit")}
        </button>
      </div>
    </form>
  );
}
