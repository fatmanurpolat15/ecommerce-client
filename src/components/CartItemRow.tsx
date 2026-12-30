import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { CartItem } from "../types/api";
import {
  canDecrementItem,
  canIncrementItem,
  getCartItemIssue,
  getDecrementTarget,
} from "../utils/cartHelpers";
import { translateCategoryName } from "../utils/categoryLabel";
import { themeFor } from "../utils/categoryTheme";
import { formatProductPrice } from "../utils/currency";

export interface CartItemRowProps {
  item: CartItem;
  isMutating: boolean;
  onUpdateQuantity: (productId: number, nextQuantity: number) => void;
  onRequestRemove: (item: CartItem) => void;
}

export default function CartItemRow({
  item,
  isMutating,
  onUpdateQuantity,
  onRequestRemove,
}: CartItemRowProps) {
  const { t, i18n } = useTranslation();
  const [failedImageKey, setFailedImageKey] = useState<string | null>(null);

  const theme = themeFor(item.categoryName);
  const categoryLabel = translateCategoryName(item.categoryName, t);
  const locale = i18n.language.toLowerCase().startsWith("tr") ? "tr" : "en";
  const currentImageKey = `${item.productId}:${item.imageUrl ?? ""}`;
  const hasImage =
    Boolean(item.imageUrl?.trim()) && failedImageKey !== currentImageKey;

  const issue = getCartItemIssue(item);
  const canDecrement = !isMutating && canDecrementItem(item);
  const canIncrement = !isMutating && canIncrementItem(item);

  const cardBorderClass =
    issue === "INACTIVE"
      ? "border-slate-500/40"
      : issue === "OUT_OF_STOCK"
        ? "border-rose-500/35"
        : issue === "INSUFFICIENT_STOCK"
          ? "border-amber-500/35"
          : "border-white/10 hover:border-white/20";

  return (
    <li
      className={`rounded-2xl border bg-slate-900/60 p-4 shadow-xl shadow-black/40 backdrop-blur-xl transition sm:p-5 ${cardBorderClass}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Thumbnail */}
        <Link
          to={`/products/${item.productId}`}
          tabIndex={-1}
          aria-label={t("cartPage.viewProduct", { name: item.name })}
          className={`relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br sm:h-28 sm:w-28 ${theme.gradient}`}
        >
          {hasImage && item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.name}
              loading="lazy"
              onError={() => setFailedImageKey(currentImageKey)}
              className="h-full w-full object-cover"
            />
          ) : (
            <>
              <div
                className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                aria-hidden="true"
              />
              <span
                className="relative select-none text-3xl font-black text-white/35"
                aria-hidden="true"
              >
                {categoryLabel.charAt(0).toLocaleUpperCase(locale)}
              </span>
            </>
          )}
        </Link>

        {/* Item Info & Controls */}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/10 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-200">
              {categoryLabel}
            </span>

            {issue === "INACTIVE" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-800/90 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-hidden="true" />
                {t("cartPage.issueUnavailable")}
              </span>
            )}

            {issue === "OUT_OF_STOCK" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
                {t("cartPage.issueOutOfStock")}
              </span>
            )}

            {issue === "INSUFFICIENT_STOCK" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                {t("cartPage.issueInsufficientStock", { count: item.availableQuantity })}
              </span>
            )}
          </div>

          <h2 className="text-base font-semibold leading-snug text-white sm:text-lg">
            <Link
              to={`/products/${item.productId}`}
              className="break-words rounded transition hover:text-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {item.name}
            </Link>
          </h2>

          <p className="text-xs text-slate-400">
            <span>{t("cartPage.unitPrice")}: </span>
            <span className="font-medium tabular-nums text-slate-200">
              {formatProductPrice(item.price, item.currency, i18n.language)}
            </span>
          </p>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            {/* Quantity Stepper */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label={t("cartPage.quantityLabel")}
                className="inline-flex items-center rounded-xl border border-white/10 bg-slate-950/70 p-1"
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdateQuantity(item.productId, getDecrementTarget(item))
                  }
                  disabled={!canDecrement}
                  aria-label={t("cartPage.decreaseQuantity", { name: item.name })}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                  </svg>
                </button>

                <span
                  aria-live="polite"
                  aria-atomic="true"
                  className="min-w-9 px-1.5 text-center text-sm font-semibold tabular-nums text-white"
                >
                  <span className="sr-only">
                    {t("cartPage.currentQuantity", {
                      name: item.name,
                      count: item.quantity,
                    })}
                  </span>
                  <span aria-hidden="true">{item.quantity}</span>
                </span>

                <button
                  type="button"
                  onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                  disabled={!canIncrement}
                  aria-label={t("cartPage.increaseQuantity", { name: item.name })}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </div>

              {isMutating && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400"
                >
                  <svg
                    className="h-3.5 w-3.5 animate-spin text-blue-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  <span>{t("cartPage.updating")}</span>
                </span>
              )}
            </div>

            {/* Line Total & Remove */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-right">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  {t("cartPage.lineTotal")}
                </p>
                <p className={`text-base font-bold tabular-nums sm:text-lg ${theme.accent}`}>
                  {formatProductPrice(item.lineTotal, item.currency, i18n.language)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onRequestRemove(item)}
                disabled={isMutating}
                aria-label={t("cartPage.removeItemAria", { name: item.name })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/20 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
                <span>{t("cartPage.remove")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
