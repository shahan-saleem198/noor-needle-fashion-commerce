/**
 * Authoritative ISO 3166-1 alpha-2 country list matching migration 0004
 * `public.supported_countries`. Used to avoid accepting arbitrary unverified codes.
 */
export const SUPPORTED_CHECKOUT_COUNTRIES = [
  { code: "PK", name: "Pakistan" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
  { code: "NL", name: "Netherlands" },
  { code: "SE", name: "Sweden" },
  { code: "CH", name: "Switzerland" },
  { code: "TR", name: "Turkey" },
  { code: "SG", name: "Singapore" },
  { code: "MY", name: "Malaysia" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "NZ", name: "New Zealand" },
] as const;

const SUPPORTED_COUNTRY_SET = new Set<string>(
  SUPPORTED_CHECKOUT_COUNTRIES.map((country) => country.code),
);

export function isSupportedCheckoutCountry(code: string): boolean {
  return SUPPORTED_COUNTRY_SET.has(code.trim().toUpperCase());
}
