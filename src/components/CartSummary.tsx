import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { CartResponse } from "../types/api";
import { formatProductPrice } from "../utils/currency";

export interface CartSummaryProps {
  cart: CartResponse;
  hasBlockingIssues: boolean;
  isAnyMutating: boolean;
  onCheckout: () => void;
}

export default function CartSummary({
  cart,
  hasBlockingIssues,
  isAnyMutating,
  onCheckout,
}: CartSummaryProps) {
  const { t, i18n } = useTranslation();

  const isCheckoutDisabled =
    cart.totalItemCount <= 0 || hasBlockingIssues || isAnyMutating;

  return (
    <aside
      aria-label={t("cartPage.orderSummary")}
      className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl lg:sticky lg:top-24"
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-4">
        <h2 className="text-lg font-semibold tracking-tight text-white">
          {t("cartPage.orderSummary")}
        </h2>
        <span className="text-xs font-medium text-slate-400">
          {t("cartPage.itemCount", { count: cart.totalItemCount })}
        </span>
      </div>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-400">{t("cartPage.subtotal")}</dt>
          <dd className="font-medium tabular-nums text-slate-200">
            {formatProductPrice(cart.subtotal, cart.currency, i18n.language)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4 text-base">
          <dt className="font-semibold text-white">{t("cartPage.grandTotal")}</dt>
          <dd className="text-lg font-bold tabular-nums text-blue-400">
            {formatProductPrice(cart.totalPrice, cart.currency, i18n.language)}
          </dd>
        </div>
      </dl>

      {hasBlockingIssues && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <span>{t("cartPage.checkoutBlockedNotice")}</span>
        </div>
      )}

      <div className="mt-6 space-y-3">
        <button
          type="button"
          onClick={onCheckout}
          disabled={isCheckoutDisabled}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400 disabled:shadow-none"
        >
          <span>{t("cartPage.checkoutButton")}</span>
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
            <path d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
          </svg>
        </button>

        <Link
          to="/products"
          className="inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          {t("cartPage.continueShopping")}
        </Link>
      </div>
    </aside>
  );
}
