import type { Page, PriceRange } from "../types/api";

export const PAGE_SIZE = 12;

export function extractItems<T>(data: T[] | Page<T>): T[] {
  return Array.isArray(data) ? data : data.content;
}

export function parseSearchQueryFromUrl(searchParams: URLSearchParams): string {
  return (searchParams.get("q") ?? "").trim();
}

function parsePositiveIntegerIds(rawValues: string[]): number[] {
  const seen = new Set<number>();
  const result: number[] = [];

  for (const raw of rawValues) {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      continue;
    }
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && parsed > 0 && !seen.has(parsed)) {
      seen.add(parsed);
      result.push(parsed);
    }
  }

  return result;
}

export function parseCategoryIdsFromUrl(searchParams: URLSearchParams): number[] {
  if (searchParams.has("categories")) {
    const categoriesParam = searchParams.get("categories") ?? "";
    return parsePositiveIntegerIds(categoriesParam.split(","));
  }

  const allCategoryParams = searchParams.getAll("category");
  if (allCategoryParams.length > 0) {
    return parsePositiveIntegerIds(
      allCategoryParams.flatMap((value) => value.split(",")),
    );
  }

  const single = searchParams.get("categoryId");
  if (single !== null) {
    return parsePositiveIntegerIds([single]);
  }

  return [];
}

export function parsePriceRangeFromUrl(searchParams: URLSearchParams): PriceRange | null {
  const rawMin = searchParams.get("min");
  const rawMax = searchParams.get("max");

  const parsedMin = rawMin !== null && rawMin.trim() !== "" ? Number(rawMin.trim()) : null;
  const parsedMax = rawMax !== null && rawMax.trim() !== "" ? Number(rawMax.trim()) : null;

  const validMin =
    parsedMin !== null && Number.isFinite(parsedMin) && parsedMin >= 0 ? parsedMin : null;
  const validMax =
    parsedMax !== null && Number.isFinite(parsedMax) && parsedMax >= 0 ? parsedMax : null;

  if (validMin === null && validMax === null) {
    return null;
  }

  if (validMin !== null && validMax !== null && validMin > validMax) {
    return null;
  }

  return { min: validMin, max: validMax };
}

export function parsePageFromUrl(searchParams: URLSearchParams): number {
  const rawPage = searchParams.get("page")?.trim();
  if (!rawPage || !/^\d+$/.test(rawPage)) {
    return 0;
  }

  const parsed = Number(rawPage);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return 0;
  }

  return parsed - 1;
}

export interface CatalogUrlState {
  q?: string;
  categoryIds?: number[];
  priceRange?: PriceRange | null;
  page?: number;
}

export function buildCatalogSearchParams(state: CatalogUrlState): URLSearchParams {
  const params = new URLSearchParams();

  const trimmedQuery = state.q?.trim();
  if (trimmedQuery) {
    params.set("q", trimmedQuery);
  }

  if (state.categoryIds && state.categoryIds.length > 0) {
    const validIds = parsePositiveIntegerIds(state.categoryIds.map(String));
    if (validIds.length > 0) {
      params.set("categories", validIds.join(","));
    }
  }

  if (state.priceRange) {
    const { min, max } = state.priceRange;
    const validMin = min !== null && Number.isFinite(min) && min >= 0 ? min : null;
    const validMax = max !== null && Number.isFinite(max) && max >= 0 ? max : null;

    if (!(validMin !== null && validMax !== null && validMin > validMax)) {
      if (validMin !== null) {
        params.set("min", String(validMin));
      }
      if (validMax !== null) {
        params.set("max", String(validMax));
      }
    }
  }

  if (typeof state.page === "number" && Number.isInteger(state.page) && state.page > 0) {
    params.set("page", String(state.page + 1));
  }

  return params;
}

export type PriceValidationErrorKey =
  | "productsPage.priceInvalid"
  | "productsPage.priceMinGreaterThanMax";

export interface PriceValidationResult {
  valid: boolean;
  errorKey: PriceValidationErrorKey | null;
  range: PriceRange | null;
}

export function validatePriceInputs(
  minInput: string,
  maxInput: string,
): PriceValidationResult {
  const minTrimmed = minInput.trim();
  const maxTrimmed = maxInput.trim();

  if (minTrimmed === "" && maxTrimmed === "") {
    return { valid: true, errorKey: null, range: null };
  }

  const parsedMin = minTrimmed !== "" ? Number(minTrimmed) : null;
  const parsedMax = maxTrimmed !== "" ? Number(maxTrimmed) : null;

  if (parsedMin !== null && (!Number.isFinite(parsedMin) || parsedMin < 0)) {
    return { valid: false, errorKey: "productsPage.priceInvalid", range: null };
  }

  if (parsedMax !== null && (!Number.isFinite(parsedMax) || parsedMax < 0)) {
    return { valid: false, errorKey: "productsPage.priceInvalid", range: null };
  }

  if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
    return { valid: false, errorKey: "productsPage.priceMinGreaterThanMax", range: null };
  }

  return {
    valid: true,
    errorKey: null,
    range: { min: parsedMin, max: parsedMax },
  };
}
