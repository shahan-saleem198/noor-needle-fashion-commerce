"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Info,
  Lock,
  Monitor,
  RotateCcw,
  Smartphone,
  Store,
  Upload,
} from "lucide-react";
import {
  resetStoreBrandingAction,
  saveStoreBrandingAction,
  type BrandingActionState,
} from "@/app/(dashboard)/dashboard/[slug]/branding/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  BODY_FONT_LABELS,
  BODY_FONTS,
  BRANDING_PRESET_IDS,
  BRANDING_PRESETS,
  brandingToCssVars,
  getContrastRatio,
  HEADING_FONT_LABELS,
  HEADING_FONTS,
  RADIUS_STYLES,
  type StoreBrandingConfig,
} from "@/domain/tenant/branding";
import type { Tenant, TenantRole } from "@/domain/tenant/types";

interface StoreBrandingStudioProps {
  tenant: Tenant;
  role: TenantRole;
  canUpdate: boolean;
  publishedBranding: StoreBrandingConfig;
}

const initialState: BrandingActionState = {};

function ColorControl({
  id,
  name,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (next: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#661830"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          disabled={disabled}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-input bg-white p-1 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <Input
          id={id}
          name={name}
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          pattern="^#[0-9A-Fa-f]{6}$"
          maxLength={7}
          required
          disabled={disabled}
          className="font-mono text-xs uppercase"
        />
      </div>
    </div>
  );
}

export function StoreBrandingStudio({
  tenant,
  role,
  canUpdate,
  publishedBranding,
}: StoreBrandingStudioProps) {
  const [persisted, setPersisted] = useState<StoreBrandingConfig>(publishedBranding);
  const [draft, setDraft] = useState<StoreBrandingConfig>(publishedBranding);
  const [logoInput, setLogoInput] = useState(publishedBranding.logoUrl ?? "");
  const [faviconInput, setFaviconInput] = useState(publishedBranding.faviconUrl ?? "");
  const [bannerInput, setBannerInput] = useState(publishedBranding.bannerUrl ?? "");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [logoFailed, setLogoFailed] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  const normalizedDraft: StoreBrandingConfig = useMemo(
    () => ({
      ...draft,
      logoUrl: logoInput.trim() || null,
      faviconUrl: faviconInput.trim() || null,
      bannerUrl: bannerInput.trim() || null,
    }),
    [draft, logoInput, faviconInput, bannerInput],
  );

  const isDirty = useMemo(
    () => JSON.stringify(normalizedDraft) !== JSON.stringify(persisted),
    [normalizedDraft, persisted],
  );

  const [saveState, saveAction, savePending] = useActionState(
    async (prev: BrandingActionState, formData: FormData) => {
      const result = await saveStoreBrandingAction(tenant.slug, prev, formData);
      if (result.message) {
        setPersisted(normalizedDraft);
      }
      return result;
    },
    initialState,
  );

  const [resetState, resetAction, resetPending] = useActionState(
    async (prev: BrandingActionState, formData: FormData) => {
      const result = await resetStoreBrandingAction(tenant.slug, prev, formData);
      if (result.message) {
        const def = BRANDING_PRESETS["shahcart-atelier"].config;
        const resetCfg: StoreBrandingConfig = {
          ...def,
          tagline: "The official store",
          logoUrl: null,
          faviconUrl: null,
          bannerUrl: null,
        };
        setPersisted(resetCfg);
        setDraft(resetCfg);
        setLogoInput("");
        setFaviconInput("");
        setBannerInput("");
      }
      return result;
    },
    initialState,
  );

  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const textBgContrast = useMemo(
    () => getContrastRatio(normalizedDraft.textColor, normalizedDraft.backgroundColor),
    [normalizedDraft.textColor, normalizedDraft.backgroundColor],
  );
  const lowContrastWarning = textBgContrast < 4.5;

  const previewCssVars = useMemo(
    () => brandingToCssVars(normalizedDraft) as React.CSSProperties,
    [normalizedDraft],
  );

  function applyPreset(presetId: (typeof BRANDING_PRESET_IDS)[number]) {
    const preset = BRANDING_PRESETS[presetId].config;
    setDraft((prev) => ({
      ...prev,
      ...preset,
    }));
  }

  return (
    <div className="space-y-6">
      {!canUpdate ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-secondary/45 px-4 py-3.5 text-sm"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium text-foreground">Read-only branding view</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Your role (<span className="capitalize">{role}</span>) can preview branding settings,
              while only store owners and admins may publish updates.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/35 px-4 py-3.5 text-xs leading-5 text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Schema &amp; Storage boundaries</p>
          <p>
            Publishing writes verified branding JSON into{" "}
            <code className="font-mono text-foreground">tenants.theme_config</code>. Saved draft
            persistence (<code className="font-mono text-foreground">draft_theme_config</code>)
            awaits migration 0004, binary Storage uploads await migration 0005, and anonymous
            public visibility on <code className="font-mono text-foreground">/store/{tenant.slug}</code>{" "}
            falls back to the default SHAHCART theme for unauthenticated shoppers until a public
            storefront migration exposes <code className="font-mono text-foreground">theme_config</code>{" "}
            (signed-in store members see saved branding immediately).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        {/* Controls Column */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Theme configuration</p>
                <Badge variant={isDirty ? "default" : "outline"}>
                  {isDirty ? "Unsaved preview" : "Matches published"}
                </Badge>
              </div>
              <CardTitle className="text-2xl">Presets, colors &amp; media</CardTitle>
              <CardDescription className="leading-6">
                Adjust storefront aesthetics below. Preview updates live without touching persisted
                branding until you publish.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Presets */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Luxury presets
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {BRANDING_PRESET_IDS.map((presetId) => {
                    const preset = BRANDING_PRESETS[presetId];
                    const selected = draft.presetId === presetId;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        disabled={!canUpdate}
                        onClick={() => applyPreset(presetId)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-primary bg-accent/55"
                            : "border-border bg-white hover:border-primary/40"
                        } disabled:cursor-not-allowed disabled:opacity-65`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {preset.name}
                          </span>
                          <div className="flex gap-1">
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.config.primaryColor }}
                            />
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.config.backgroundColor }}
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-xs leading-4 text-muted-foreground">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form action={saveAction} className="space-y-5 border-t border-border pt-5">
                <input type="hidden" name="presetId" value={draft.presetId} />

                {/* Colors */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorControl
                    id="brand-primary"
                    name="primaryColor"
                    label="Primary brand color"
                    value={draft.primaryColor}
                    disabled={!canUpdate || savePending}
                    onChange={(primaryColor) => setDraft((prev) => ({ ...prev, primaryColor }))}
                  />
                  <ColorControl
                    id="brand-secondary"
                    name="secondaryColor"
                    label="Secondary surface color"
                    value={draft.secondaryColor}
                    disabled={!canUpdate || savePending}
                    onChange={(secondaryColor) => setDraft((prev) => ({ ...prev, secondaryColor }))}
                  />
                  <ColorControl
                    id="brand-bg"
                    name="backgroundColor"
                    label="Background color"
                    value={draft.backgroundColor}
                    disabled={!canUpdate || savePending}
                    onChange={(backgroundColor) => setDraft((prev) => ({ ...prev, backgroundColor }))}
                  />
                  <ColorControl
                    id="brand-text"
                    name="textColor"
                    label="Body & heading ink"
                    value={draft.textColor}
                    disabled={!canUpdate || savePending}
                    onChange={(textColor) => setDraft((prev) => ({ ...prev, textColor }))}
                  />
                </div>

                {lowContrastWarning ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Text/background contrast ratio is {textBgContrast}:1 (below WCAG AA 4.5:1).
                      Adjust background or ink color for comfortable readability.
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Contrast check: {textBgContrast}:1 text-to-background ratio.
                  </p>
                )}

                {/* Typography & Border Radius */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="brand-heading-font">Heading typography</Label>
                    <Select
                      id="brand-heading-font"
                      name="headingFont"
                      value={draft.headingFont}
                      disabled={!canUpdate || savePending}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          headingFont: event.target.value as StoreBrandingConfig["headingFont"],
                        }))
                      }
                      className="bg-white"
                    >
                      {HEADING_FONTS.map((font) => (
                        <option key={font} value={font}>
                          {HEADING_FONT_LABELS[font]}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brand-body-font">Body typography</Label>
                    <Select
                      id="brand-body-font"
                      name="bodyFont"
                      value={draft.bodyFont}
                      disabled={!canUpdate || savePending}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          bodyFont: event.target.value as StoreBrandingConfig["bodyFont"],
                        }))
                      }
                      className="bg-white"
                    >
                      {BODY_FONTS.map((font) => (
                        <option key={font} value={font}>
                          {BODY_FONT_LABELS[font]}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brand-radius">Corner treatment</Label>
                    <Select
                      id="brand-radius"
                      name="borderRadius"
                      value={draft.borderRadius}
                      disabled={!canUpdate || savePending}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          borderRadius: event.target.value as StoreBrandingConfig["borderRadius"],
                        }))
                      }
                      className="bg-white"
                    >
                      {RADIUS_STYLES.map((style) => (
                        <option key={style} value={style} className="capitalize">
                          {style === "none"
                            ? "Sharp luxury (0px)"
                            : style === "subtle"
                              ? "Tailored (4px)"
                              : "Soft rounded (12px)"}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="brand-tagline">Storefront header subtitle</Label>
                  <Input
                    id="brand-tagline"
                    name="tagline"
                    maxLength={120}
                    value={draft.tagline}
                    disabled={!canUpdate || savePending}
                    onChange={(event) => setDraft((prev) => ({ ...prev, tagline: event.target.value }))}
                    placeholder="The official store"
                  />
                </div>

                {/* HTTPS Brand Assets + Blocked Upload Notice */}
                <div className="space-y-4 rounded-xl border border-border bg-secondary/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Brand media (HTTPS URLs)
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled
                      className="bg-white/60"
                      title="Direct Storage upload requires migration 0005"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Upload file (requires 0005)
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brand-logo-url">Store logo URL (https://)</Label>
                    <Input
                      id="brand-logo-url"
                      name="logoUrl"
                      type="url"
                      value={logoInput}
                      disabled={!canUpdate || savePending}
                      onChange={(event) => {
                        setLogoFailed(false);
                        setLogoInput(event.target.value);
                      }}
                      placeholder="https://cdn.example.com/brand/logo.png"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brand-favicon-url">Favicon URL (https://)</Label>
                    <Input
                      id="brand-favicon-url"
                      name="faviconUrl"
                      type="url"
                      value={faviconInput}
                      disabled={!canUpdate || savePending}
                      onChange={(event) => setFaviconInput(event.target.value)}
                      placeholder="https://cdn.example.com/brand/favicon.png"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brand-banner-url">Hero banner image URL (https://)</Label>
                    <Input
                      id="brand-banner-url"
                      name="bannerUrl"
                      type="url"
                      value={bannerInput}
                      disabled={!canUpdate || savePending}
                      onChange={(event) => {
                        setBannerFailed(false);
                        setBannerInput(event.target.value);
                      }}
                      placeholder="https://cdn.example.com/brand/hero-banner.jpg"
                    />
                  </div>
                </div>

                {saveState.error || resetState.error ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
                  >
                    {saveState.error ?? resetState.error}
                  </p>
                ) : null}
                {saveState.message || resetState.message ? (
                  <p
                    role="status"
                    className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground"
                  >
                    {saveState.message ?? resetState.message}
                  </p>
                ) : null}

                {canUpdate ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button type="submit" disabled={savePending}>
                      {savePending ? "Publishing…" : "Publish branding"}
                    </Button>
                    {isDirty ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="bg-white"
                        onClick={() => {
                          setDraft(persisted);
                          setLogoInput(persisted.logoUrl ?? "");
                          setFaviconInput(persisted.faviconUrl ?? "");
                          setBannerInput(persisted.bannerUrl ?? "");
                          setLogoFailed(false);
                          setBannerFailed(false);
                        }}
                      >
                        Discard preview changes
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </form>

              {canUpdate ? (
                <form
                  action={resetAction}
                  onSubmit={(event) => {
                    if (!window.confirm("Reset published store branding back to the SHAHCART default theme?")) {
                      event.preventDefault();
                    }
                  }}
                  className="border-t border-border pt-4"
                >
                  <Button type="submit" size="sm" variant="ghost" disabled={resetPending}>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {resetPending ? "Resetting…" : "Reset published branding to SHAHCART defaults"}
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Live Storefront Preview Column */}
        <Card className="min-w-0 xl:sticky xl:top-24">
          <CardHeader className="flex flex-col gap-3 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow">Live storefront preview</p>
              <CardTitle className="mt-1 text-xl">
                {isDirty ? "Unsaved preview" : "Published appearance"}
              </CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={previewMode === "desktop" ? "default" : "outline"}
                onClick={() => setPreviewMode("desktop")}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                Desktop
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewMode === "mobile" ? "default" : "outline"}
                onClick={() => setPreviewMode("mobile")}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                Mobile
              </Button>
              {tenant.status === "active" ? (
                <Link href={`/store/${tenant.slug}`} target="_blank" rel="noopener noreferrer">
                  <Button type="button" size="sm" variant="outline" className="bg-white">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Open store
                  </Button>
                </Link>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            <div
              className={`mx-auto overflow-hidden rounded-xl border border-border transition-all ${
                previewMode === "mobile" ? "max-w-[360px]" : "w-full"
              }`}
            >
              <div
                style={{
                  ...previewCssVars,
                  backgroundColor: normalizedDraft.backgroundColor,
                  color: normalizedDraft.textColor,
                  fontFamily: "var(--font-body-store)",
                }}
                className="min-h-[460px]"
              >
                {/* Preview Storefront Header */}
                <div
                  style={{
                    borderColor: "hsl(var(--border))",
                  }}
                  className="flex items-center justify-between gap-3 border-b px-5 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {normalizedDraft.logoUrl && !logoFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={normalizedDraft.logoUrl}
                        alt={`${tenant.name} logo preview`}
                        referrerPolicy="no-referrer"
                        onError={() => setLogoFailed(true)}
                        className="h-8 w-8 shrink-0 object-contain"
                      />
                    ) : (
                      <span
                        style={{
                          backgroundColor: "hsl(var(--primary))",
                          color: "hsl(var(--primary-foreground))",
                          borderRadius: "var(--radius)",
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center"
                      >
                        <Store className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p
                        style={{ fontFamily: "var(--font-editorial)" }}
                        className="truncate text-lg leading-none"
                      >
                        {tenant.name}
                      </p>
                      <p className="mt-1 truncate text-[0.58rem] uppercase tracking-[0.2em] opacity-70">
                        {normalizedDraft.tagline || "The official store"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[0.65rem] font-semibold uppercase tracking-[0.16em]">
                    Bag
                  </span>
                </div>

                {/* Preview Hero */}
                <div className={`grid gap-6 p-5 ${previewMode === "desktop" ? "sm:grid-cols-[1.1fr_0.9fr] sm:p-7" : ""}`}>
                  <div className="flex flex-col justify-center">
                    <span
                      style={{ color: "hsl(var(--primary))" }}
                      className="text-[0.62rem] font-semibold uppercase tracking-[0.2em]"
                    >
                      {tenant.name} · Official edit
                    </span>
                    <h4
                      style={{ fontFamily: "var(--font-editorial)" }}
                      className="mt-3 text-3xl leading-[1.06]"
                    >
                      Style that feels{" "}
                      <span style={{ color: "hsl(var(--primary))" }} className="italic">
                        like you.
                      </span>
                    </h4>
                    <p className="mt-3 text-xs leading-5 opacity-75">
                      Prices shown in {tenant.currency}. Preview uses live typography and brand tokens.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <span
                        style={{
                          backgroundColor: "hsl(var(--primary))",
                          color: "hsl(var(--primary-foreground))",
                          borderRadius: "var(--radius)",
                        }}
                        className="inline-flex items-center px-4 py-2.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em]"
                      >
                        Explore collection
                      </span>
                      <span
                        style={{
                          backgroundColor: "hsl(var(--secondary))",
                          color: "hsl(var(--secondary-foreground))",
                          borderRadius: "var(--radius)",
                        }}
                        className="inline-flex items-center px-4 py-2.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em]"
                      >
                        Your bag
                      </span>
                    </div>
                  </div>

                  {/* Banner or Brand Crest */}
                  <div
                    style={{
                      backgroundColor: "hsl(var(--secondary))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: "var(--radius)",
                    }}
                    className="flex aspect-[4/5] items-center justify-center overflow-hidden border p-4 text-center"
                  >
                    {normalizedDraft.bannerUrl && !bannerFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={normalizedDraft.bannerUrl}
                        alt={`${tenant.name} banner preview`}
                        referrerPolicy="no-referrer"
                        onError={() => setBannerFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div>
                        <p
                          style={{
                            fontFamily: "var(--font-editorial)",
                            color: "hsl(var(--primary))",
                          }}
                          className="text-2xl"
                        >
                          {tenant.name}
                        </p>
                        <p className="mt-2 text-[0.58rem] uppercase tracking-[0.18em] opacity-70">
                          Hero banner placement
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
