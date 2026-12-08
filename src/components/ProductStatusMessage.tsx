import type { TFunction } from "i18next";
import type { Category, PriceRange } from "../types/api";
import { translateCategoryName } from "../utils/categoryLabel";
import { formatProductPrice } from "../utils/currency";

interface ProductStatusMessageProps {
  searching: boolean;
  searchTerm: string;
  activeCategories: Category[];
  priceRange: PriceRange | null;
  currency: string;
  language: string;
  t: TFunction;
}

function buildFilterSummary(
  activeCategories: Category[],
  priceRange: PriceRange | null,
  currency: string,
  language: string,
  t: TFunction,
): string | null {
  const minFormatted =
    priceRange?.min !== null && priceRange?.min !== undefined
      ? formatProductPrice(priceRange.min, currency, language)
      : null;
  const maxFormatted =
    priceRange?.max !== null && priceRange?.max !== undefined
      ? formatProductPrice(priceRange.max, currency, language)
      : null;

  if (activeCategories.length === 1) {
    const category = translateCategoryName(activeCategories[0].name, t);
    if (minFormatted && maxFormatted) {
      return t("productsPage.categoryAndPriceResults", {
        category,
        min: minFormatted,
        max: maxFormatted,
      });
    }
    if (minFormatted) {
      return t("productsPage.categoryAndPriceMinOnly", { category, min: minFormatted });
    }
    if (maxFormatted) {
      return t("productsPage.categoryAndPriceMaxOnly", { category, max: maxFormatted });
    }
    return t("productsPage.categoryResults", { category });
  }

  if (activeCategories.length > 1) {
    const count = activeCategories.length;
    if (minFormatted && maxFormatted) {
      return t("productsPage.multiCategoryAndPriceResults", {
        count,
        min: minFormatted,
        max: maxFormatted,
      });
    }
    if (minFormatted) {
      return t("productsPage.multiCategoryAndPriceMinOnly", { count, min: minFormatted });
    }
    if (maxFormatted) {
      return t("productsPage.multiCategoryAndPriceMaxOnly", { count, max: maxFormatted });
    }
    return t("productsPage.multiCategoryResults", { count });
  }

  if (minFormatted && maxFormatted) {
    return t("productsPage.priceRangeResults", { min: minFormatted, max: maxFormatted });
  }
  if (minFormatted) {
    return t("productsPage.priceRangeMinOnly", { min: minFormatted });
  }
  if (maxFormatted) {
    return t("productsPage.priceRangeMaxOnly", { max: maxFormatted });
  }

  return null;
}

export default function ProductStatusMessage({
  searching,
  searchTerm,
  activeCategories,
  priceRange,
  currency,
  language,
  t,
}: ProductStatusMessageProps) {
  const filterSummary = buildFilterSummary(
    activeCategories,
    priceRange,
    currency,
    language,
    t,
  );

  let statusText: string | null = null;
  if (!searching) {
    if (searchTerm && filterSummary) {
      statusText = t("productsPage.searchWithFiltersResults", {
        query: searchTerm,
        summary: filterSummary,
      });
    } else if (searchTerm) {
      statusText = t("productsPage.searchResults", { query: searchTerm });
    } else if (filterSummary) {
      statusText = filterSummary;
    }
  }

  return (
    <div className="mb-6 min-h-6">
      {searching && (
        <p role="status" className="text-sm text-slate-400">
          {t("productsPage.searching")}
        </p>
      )}

      {statusText && <p className="text-sm text-slate-300">{statusText}</p>}
    </div>
  );
}
