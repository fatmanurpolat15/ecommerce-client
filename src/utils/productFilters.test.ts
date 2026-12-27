import { describe, expect, it } from "vitest";
import * as productFilters from "./productFilters";
import {
  PAGE_SIZE,
  buildCatalogSearchParams,
  extractItems,
  parseCategoryIdsFromUrl,
  parsePageFromUrl,
  parsePriceRangeFromUrl,
  parseSearchQueryFromUrl,
  validatePriceInputs,
} from "./productFilters";

describe("productFilters", () => {
  it("exports PAGE_SIZE = 12 and does not export legacy matchCategory", () => {
    expect(PAGE_SIZE).toBe(12);
    expect("matchCategory" in productFilters).toBe(false);
  });

  describe("extractItems", () => {
    it("extracts items from both plain arrays and Spring Page objects", () => {
      expect(extractItems([1, 2, 3])).toEqual([1, 2, 3]);
      expect(
        extractItems({
          content: ["a", "b"],
          totalPages: 1,
          totalElements: 2,
          number: 0,
          size: 12,
          first: true,
          last: true,
          empty: false,
        }),
      ).toEqual(["a", "b"]);
    });
  });

  describe("parseSearchQueryFromUrl", () => {
    it("trims q, omits blank values, and preserves category-like keywords verbatim", () => {
      expect(parseSearchQueryFromUrl(new URLSearchParams("q=%20%20Bilgisayar%20%20"))).toBe(
        "Bilgisayar",
      );
      expect(parseSearchQueryFromUrl(new URLSearchParams("q=%20%20%20"))).toBe("");
      expect(parseSearchQueryFromUrl(new URLSearchParams(""))).toBe("");
    });
  });

  describe("parseCategoryIdsFromUrl", () => {
    it("parses comma-separated categories, deduplicates, and drops non-numeric or <= 0 values", () => {
      expect(
        parseCategoryIdsFromUrl(
          new URLSearchParams("categories=3,1,3,abc,-2,0,2.5, 5 "),
        ),
      ).toEqual([3, 1, 5]);
    });

    it("supports legacy category and categoryId params when categories is absent", () => {
      expect(
        parseCategoryIdsFromUrl(new URLSearchParams("category=2&category=4,2&category=bad")),
      ).toEqual([2, 4]);
      expect(parseCategoryIdsFromUrl(new URLSearchParams("categoryId=7"))).toEqual([7]);
      expect(parseCategoryIdsFromUrl(new URLSearchParams("categoryId=-1"))).toEqual([]);
    });

    it("prioritizes categories over legacy category/categoryId params", () => {
      expect(
        parseCategoryIdsFromUrl(new URLSearchParams("categories=9&category=1&categoryId=2")),
      ).toEqual([9]);
    });
  });

  describe("parsePriceRangeFromUrl", () => {
    it("parses two-sided, min-only, max-only, and zero bounds without MAX_SAFE_INTEGER", () => {
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=100&max=500"))).toEqual({
        min: 100,
        max: 500,
      });
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=250"))).toEqual({
        min: 250,
        max: null,
      });
      expect(parsePriceRangeFromUrl(new URLSearchParams("max=1500"))).toEqual({
        min: null,
        max: 1500,
      });
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=0&max=0"))).toEqual({
        min: 0,
        max: 0,
      });
    });

    it("sanitizes negative, NaN, Infinity, empty, and inverted (min > max) bounds", () => {
      expect(parsePriceRangeFromUrl(new URLSearchParams(""))).toBeNull();
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=-10&max=-5"))).toBeNull();
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=abc&max=Infinity"))).toBeNull();
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=5000&max=1000"))).toBeNull();
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=-50&max=900"))).toEqual({
        min: null,
        max: 900,
      });
      expect(parsePriceRangeFromUrl(new URLSearchParams("min=400&max=NaN"))).toEqual({
        min: 400,
        max: null,
      });
    });
  });

  describe("parsePageFromUrl", () => {
    it("converts valid 1-based URL page to 0-based API page and normalizes invalid values to 0", () => {
      expect(parsePageFromUrl(new URLSearchParams("page=1"))).toBe(0);
      expect(parsePageFromUrl(new URLSearchParams("page=3"))).toBe(2);
      expect(parsePageFromUrl(new URLSearchParams(""))).toBe(0);
      expect(parsePageFromUrl(new URLSearchParams("page=0"))).toBe(0);
      expect(parsePageFromUrl(new URLSearchParams("page=-2"))).toBe(0);
      expect(parsePageFromUrl(new URLSearchParams("page=abc"))).toBe(0);
      expect(parsePageFromUrl(new URLSearchParams("page=2.5"))).toBe(0);
    });
  });

  describe("buildCatalogSearchParams", () => {
    it("builds canonical URLSearchParams for combined filters and 1-based page > 1", () => {
      const params = buildCatalogSearchParams({
        q: "  keyboard ",
        categoryIds: [2, 5, 2, -1],
        priceRange: { min: 500, max: 2500 },
        page: 2,
      });

      expect(params.get("q")).toBe("keyboard");
      expect(params.get("categories")).toBe("2,5");
      expect(params.get("min")).toBe("500");
      expect(params.get("max")).toBe("2500");
      expect(params.get("page")).toBe("3");
    });

    it("omits page when page is 0 and drops blank q, empty categories, and inverted priceRange", () => {
      const params = buildCatalogSearchParams({
        q: "   ",
        categoryIds: [],
        priceRange: { min: 5000, max: 1000 },
        page: 0,
      });

      expect(params.toString()).toBe("");
    });

    it("serializes one-sided min-only and max-only priceRange accurately", () => {
      const minOnly = buildCatalogSearchParams({ priceRange: { min: 100, max: null } });
      expect(minOnly.toString()).toBe("min=100");

      const maxOnly = buildCatalogSearchParams({ priceRange: { min: null, max: 999 } });
      expect(maxOnly.toString()).toBe("max=999");
    });
  });

  describe("validatePriceInputs", () => {
    it("accepts empty inputs, two-sided, min-only, max-only, and equal bounds", () => {
      expect(validatePriceInputs("", "")).toEqual({
        valid: true,
        errorKey: null,
        range: null,
      });
      expect(validatePriceInputs("100", "500")).toEqual({
        valid: true,
        errorKey: null,
        range: { min: 100, max: 500 },
      });
      expect(validatePriceInputs("0", "")).toEqual({
        valid: true,
        errorKey: null,
        range: { min: 0, max: null },
      });
      expect(validatePriceInputs("", "750.5")).toEqual({
        valid: true,
        errorKey: null,
        range: { min: null, max: 750.5 },
      });
      expect(validatePriceInputs("500", "500")).toEqual({
        valid: true,
        errorKey: null,
        range: { min: 500, max: 500 },
      });
    });

    it("rejects negative, non-numeric, Infinity, and inverted min > max inputs", () => {
      expect(validatePriceInputs("-1", "100")).toEqual({
        valid: false,
        errorKey: "productsPage.priceInvalid",
        range: null,
      });
      expect(validatePriceInputs("10", "-5")).toEqual({
        valid: false,
        errorKey: "productsPage.priceInvalid",
        range: null,
      });
      expect(validatePriceInputs("abc", "")).toEqual({
        valid: false,
        errorKey: "productsPage.priceInvalid",
        range: null,
      });
      expect(validatePriceInputs("", "Infinity")).toEqual({
        valid: false,
        errorKey: "productsPage.priceInvalid",
        range: null,
      });
      expect(validatePriceInputs("1000", "500")).toEqual({
        valid: false,
        errorKey: "productsPage.priceMinGreaterThanMax",
        range: null,
      });
    });
  });
});
