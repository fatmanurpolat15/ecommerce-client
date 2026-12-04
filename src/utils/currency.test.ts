import { describe, expect, it } from "vitest";
import { DEFAULT_CURRENCY, formatProductPrice } from "./currency";

function expectedFormatted(price: number, currency: string, locale: "tr-TR" | "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(price);
}

describe("formatProductPrice (EARS-07, EARS-15)", () => {
  it("exports TRY as DEFAULT_CURRENCY", () => {
    expect(DEFAULT_CURRENCY).toBe("TRY");
  });

  it("formats TRY using tr-TR locale when language starts with tr", () => {
    expect(formatProductPrice(59999.99, "TRY", "tr")).toBe(
      expectedFormatted(59999.99, "TRY", "tr-TR"),
    );
    expect(formatProductPrice(1250, "TRY", "tr-TR")).toBe(
      expectedFormatted(1250, "TRY", "tr-TR"),
    );
  });

  it("formats TRY using en-US locale for English and other non-tr languages", () => {
    expect(formatProductPrice(59999.99, "TRY", "en")).toBe(
      expectedFormatted(59999.99, "TRY", "en-US"),
    );
    expect(formatProductPrice(1250, "TRY", "en-US")).toBe(
      expectedFormatted(1250, "TRY", "en-US"),
    );
  });

  it("respects explicit non-default currencies and trims whitespace", () => {
    expect(formatProductPrice(1999.5, "USD", "en")).toBe(
      expectedFormatted(1999.5, "USD", "en-US"),
    );
    expect(formatProductPrice(1999.5, "USD", "tr")).toBe(
      expectedFormatted(1999.5, "USD", "tr-TR"),
    );
    expect(formatProductPrice(49.9, " EUR ", "en")).toBe(
      expectedFormatted(49.9, "EUR", "en-US"),
    );
  });

  it("falls back to DEFAULT_CURRENCY (TRY) when currency is null, undefined, or empty", () => {
    const expectedTr = expectedFormatted(999.9, DEFAULT_CURRENCY, "tr-TR");
    const expectedEn = expectedFormatted(999.9, DEFAULT_CURRENCY, "en-US");

    expect(formatProductPrice(999.9, null, "tr")).toBe(expectedTr);
    expect(formatProductPrice(999.9, undefined, "tr")).toBe(expectedTr);
    expect(formatProductPrice(999.9, "", "tr")).toBe(expectedTr);
    expect(formatProductPrice(999.9, "   ", "tr")).toBe(expectedTr);

    expect(formatProductPrice(999.9, null, "en")).toBe(expectedEn);
    expect(formatProductPrice(999.9, undefined, "en")).toBe(expectedEn);
    expect(formatProductPrice(999.9, "", "en")).toBe(expectedEn);
  });
});
