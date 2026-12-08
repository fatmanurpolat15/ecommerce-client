import type { TFunction } from "i18next";
import type { Category, PriceRange } from "../types/api";
import { translateCategoryName } from "../utils/categoryLabel";
import { formatProductPrice } from "../utils/currency";

interface ActiveFilterBadgesProps {
  searchTerm: string;
  selectedCategories: Category[];
  priceRange: PriceRange | null;
  currency: string;
  language: string;
  t: TFunction;
  onClearSearch: () => void;
  onRemoveCategory: (id: number) => void;
  onClearPrice: () => void;
  onClearAll: () => void;
}

function formatPriceBadgeLabel(
  priceRange: PriceRange,
  currency: string,
  language: string,
  t: TFunction,
): string | null {
  const { min, max } = priceRange;
  if (min !== null && max !== null) {
    return t("productsPage.priceBadgeRange", {
      min: formatProductPrice(min, currency, language),
      max: formatProductPrice(max, currency, language),
    });
  }
  if (min !== null) {
    return t("productsPage.priceBadgeMinOnly", {
      min: formatProductPrice(min, currency, language),
    });
  }
  if (max !== null) {
    return t("productsPage.priceBadgeMaxOnly", {
      max: formatProductPrice(max, currency, language),
    });
  }
  return null;
}

export default function ActiveFilterBadges({
  searchTerm,
  selectedCategories,
  priceRange,
  currency,
  language,
  t,
  onClearSearch,
  onRemoveCategory,
  onClearPrice,
  onClearAll,
}: ActiveFilterBadgesProps) {
  const hasSearch = searchTerm.length > 0;
  const hasCategories = selectedCategories.length > 0;
  const priceLabel = priceRange ? formatPriceBadgeLabel(priceRange, currency, language, t) : null;

  if (!hasSearch && !hasCategories && !priceLabel) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {t("productsPage.filtersTitle")}:
      </span>

      {hasSearch && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 backdrop-blur">
          {t("productsPage.activeSearchBadge", { query: searchTerm })}
          <button
            type="button"
            onClick={onClearSearch}
            className="rounded hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            aria-label={t("productsPage.removeSearchFilter")}
          >
            <svg
              className="h-3 w-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </span>
      )}

      {selectedCategories.map((category) => {
        const translatedName = translateCategoryName(category.name, t);
        return (
          <span
            key={category.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 backdrop-blur"
          >
            {translatedName}
            <button
              type="button"
              onClick={() => onRemoveCategory(category.id)}
              className="rounded hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              aria-label={t("productsPage.removeCategoryFilter", { category: translatedName })}
            >
              <svg
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </span>
        );
      })}

      {priceLabel && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 backdrop-blur">
          {priceLabel}
          <button
            type="button"
            onClick={onClearPrice}
            className="rounded hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            aria-label={t("productsPage.removePriceFilter")}
          >
            <svg
              className="h-3 w-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </span>
      )}

      <button
        type="button"
        onClick={onClearAll}
        className="text-xs font-medium text-slate-400 underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
      >
        {t("productsPage.clearFilters")}
      </button>
    </div>
  );
}
