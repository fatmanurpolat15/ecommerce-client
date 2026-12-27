import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "../api/apiErrorMessage";
import { getCategories } from "../api/categoryApi";
import { getProducts } from "../api/productApi";
import type { Category, Product } from "../types/api";
import { DEFAULT_CURRENCY } from "../utils/currency";
import {
  PAGE_SIZE,
  buildCatalogSearchParams,
  parseCategoryIdsFromUrl,
  parsePageFromUrl,
  parsePriceRangeFromUrl,
  parseSearchQueryFromUrl,
  validatePriceInputs,
} from "../utils/productFilters";

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted || axios.isCancel(error)) {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

export function useProducts() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Single Source of Truth derived from URL query parameters
  const searchTerm = useMemo(
    () => parseSearchQueryFromUrl(searchParams),
    [searchParams],
  );

  const selectedCategoryIds = useMemo(
    () => parseCategoryIdsFromUrl(searchParams),
    [searchParams],
  );

  const priceRange = useMemo(
    () => parsePriceRangeFromUrl(searchParams),
    [searchParams],
  );

  const page = useMemo(
    () => parsePageFromUrl(searchParams),
    [searchParams],
  );

  const [query, setQuery] = useState(() => parseSearchQueryFromUrl(searchParams));
  const [minPrice, setMinPrice] = useState(() => {
    const initialRange = parsePriceRangeFromUrl(searchParams);
    return initialRange?.min !== null && initialRange?.min !== undefined
      ? String(initialRange.min)
      : "";
  });
  const [maxPrice, setMaxPrice] = useState(() => {
    const initialRange = parsePriceRangeFromUrl(searchParams);
    return initialRange?.max !== null && initialRange?.max !== undefined
      ? String(initialRange.max)
      : "";
  });
  const [priceValidationError, setPriceValidationError] = useState<string | null>(null);

  // Sync controlled inputs whenever URL query string changes (e.g., Back/Forward navigation)
  const searchParamsKey = searchParams.toString();
  const [prevSearchParamsKey, setPrevSearchParamsKey] = useState(searchParamsKey);
  if (prevSearchParamsKey !== searchParamsKey) {
    setPrevSearchParamsKey(searchParamsKey);
    const syncedPrice = parsePriceRangeFromUrl(searchParams);
    setQuery(parseSearchQueryFromUrl(searchParams));
    setMinPrice(
      syncedPrice?.min !== null && syncedPrice?.min !== undefined
        ? String(syncedPrice.min)
        : "",
    );
    setMaxPrice(
      syncedPrice?.max !== null && syncedPrice?.max !== undefined
        ? String(syncedPrice.max)
        : "",
    );
    setPriceValidationError(null);
  }

  const selectedCategories = useMemo(
    () => categories.filter((c) => selectedCategoryIds.includes(c.id)),
    [categories, selectedCategoryIds],
  );

  const activeCategories = selectedCategories;

  const activeCurrency = useMemo(
    () => products[0]?.currency ?? DEFAULT_CURRENCY,
    [products],
  );

  const hasActiveFilters = Boolean(
    searchTerm || selectedCategoryIds.length > 0 || priceRange,
  );

  // Fetch products via unified GET /products
  useEffect(() => {
    const controller = new AbortController();
    let redirectedOutOfBounds = false;

    getProducts(
      {
        q: searchTerm || undefined,
        categoryIds: selectedCategoryIds.length > 0 ? selectedCategoryIds : undefined,
        minPrice: priceRange?.min ?? undefined,
        maxPrice: priceRange?.max ?? undefined,
        page,
        size: PAGE_SIZE,
      },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }

        const nextTotalPages = data.totalPages ?? 0;
        if (nextTotalPages > 0 && page >= nextTotalPages) {
          redirectedOutOfBounds = true;
          const resetParams = buildCatalogSearchParams({
            q: searchTerm,
            categoryIds: selectedCategoryIds,
            priceRange,
            page: 0,
          });
          setSearchParams(resetParams, { replace: true });
          return;
        }

        setProducts(data.content ?? []);
        setTotalPages(nextTotalPages);
        setTotalElements(data.totalElements ?? data.content?.length ?? 0);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (isAbortError(caught, controller.signal)) {
          return;
        }
        setProducts([]);
        setTotalPages(0);
        setTotalElements(0);
        setError(apiErrorMessage(caught, t));
      })
      .finally(() => {
        if (!controller.signal.aborted && !redirectedOutOfBounds) {
          setLoading(false);
          setSearching(false);
        }
      });

    return () => controller.abort();
  }, [searchTerm, selectedCategoryIds, priceRange, page, reloadCount, t, setSearchParams]);

  // Fetch categories via categoryApi
  useEffect(() => {
    const controller = new AbortController();

    getCategories(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setCategories(items);
          setCategoriesError(null);
        }
      })
      .catch((caught: unknown) => {
        if (isAbortError(caught, controller.signal)) {
          return;
        }
        setCategoriesError(t("productsPage.categoryLoadError"));
      });

    return () => controller.abort();
  }, [t]);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadCount((count) => count + 1);
  }, []);

  function updateCatalogUrl(next: {
    q: string;
    categoryIds: number[];
    priceRange: typeof priceRange;
    page: number;
    replace?: boolean;
  }) {
    const nextParams = buildCatalogSearchParams({
      q: next.q,
      categoryIds: next.categoryIds,
      priceRange: next.priceRange,
      page: next.page,
    });
    setSearching(true);
    if (nextParams.toString() === searchParams.toString()) {
      setReloadCount((count) => count + 1);
    } else {
      setSearchParams(nextParams, { replace: next.replace ?? true });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    setQuery(trimmed);
    setPriceValidationError(null);
    updateCatalogUrl({
      q: trimmed,
      categoryIds: selectedCategoryIds,
      priceRange,
      page: 0,
      replace: true,
    });
  }

  function handleClearSearch() {
    setQuery("");
    setPriceValidationError(null);
    updateCatalogUrl({
      q: "",
      categoryIds: selectedCategoryIds,
      priceRange,
      page: 0,
      replace: true,
    });
  }

  function handleToggleCategory(id: number) {
    setPriceValidationError(null);

    const nextIds = selectedCategoryIds.includes(id)
      ? selectedCategoryIds.filter((item) => item !== id)
      : [...selectedCategoryIds, id];

    updateCatalogUrl({
      q: searchTerm,
      categoryIds: nextIds,
      priceRange,
      page: 0,
      replace: true,
    });
  }

  function handleClearCategories() {
    setPriceValidationError(null);
    updateCatalogUrl({
      q: searchTerm,
      categoryIds: [],
      priceRange,
      page: 0,
      replace: true,
    });
  }

  function handleApplyPriceFilter(event: FormEvent<HTMLFormElement>): boolean {
    event.preventDefault();

    const validation = validatePriceInputs(minPrice, maxPrice);
    if (!validation.valid && validation.errorKey) {
      setPriceValidationError(t(validation.errorKey));
      return false;
    }

    setPriceValidationError(null);
    if (validation.range === null) {
      setMinPrice("");
      setMaxPrice("");
    }

    updateCatalogUrl({
      q: searchTerm,
      categoryIds: selectedCategoryIds,
      priceRange: validation.range,
      page: 0,
      replace: true,
    });
    return true;
  }

  function handleClearPriceFilter() {
    setMinPrice("");
    setMaxPrice("");
    setPriceValidationError(null);
    updateCatalogUrl({
      q: searchTerm,
      categoryIds: selectedCategoryIds,
      priceRange: null,
      page: 0,
      replace: true,
    });
  }

  function handleClearAllFilters() {
    setQuery("");
    setMinPrice("");
    setMaxPrice("");
    setPriceValidationError(null);
    updateCatalogUrl({
      q: "",
      categoryIds: [],
      priceRange: null,
      page: 0,
      replace: true,
    });
  }

  function handlePageChange(nextPage: number) {
    const clampedPage = Math.max(0, nextPage);
    updateCatalogUrl({
      q: searchTerm,
      categoryIds: selectedCategoryIds,
      priceRange,
      page: clampedPage,
      replace: false,
    });
  }

  return {
    t,
    i18n,
    products,
    categories,
    categoriesError,
    query,
    setQuery,
    searchTerm,
    page,
    handlePageChange,
    totalPages,
    totalElements,
    loading,
    searching,
    error,
    retry,
    hasActiveFilters,
    mobileFiltersOpen,
    setMobileFiltersOpen,
    minPrice,
    maxPrice,
    priceValidationError,
    selectedCategoryIds,
    priceRange,
    selectedCategories,
    activeCategories,
    activeCurrency,
    setMinPrice,
    setMaxPrice,
    handleSubmit,
    handleClearSearch,
    handleToggleCategory,
    handleClearCategories,
    handleClearAllFilters,
    handleApplyPriceFilter,
    handleClearPriceFilter,
  };
}
