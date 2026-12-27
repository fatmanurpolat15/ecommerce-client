export const DEFAULT_CURRENCY = "TRY";

export function formatProductPrice(
  price: number,
  currency: string | null | undefined,
  lang: string,
): string {
  const resolvedCurrency = currency?.trim() || DEFAULT_CURRENCY;
  const locale = lang.toLowerCase().startsWith("tr") ? "tr-TR" : "en-US";

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: resolvedCurrency,
    maximumFractionDigits: 2,
  }).format(price);
}
