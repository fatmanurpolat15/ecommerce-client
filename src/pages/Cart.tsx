import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "../api/apiErrorMessage";
import CartItemRow from "../components/CartItemRow";
import CartSummary from "../components/CartSummary";
import ConfirmDialog from "../components/ConfirmDialog";
import { useCartPage } from "../hooks/useCartPage";
import { getCartBlockingIssues, getCartItemsList } from "../utils/cartHelpers";

const SKELETON_ROWS = [0, 1, 2];

function Cart() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    cart,
    loading,
    error,
    mutatingProductIds,
    isAnyMutating,
    pendingRemovalItem,
    isConfirmingRemoval,
    retry,
    updateQuantity,
    openRemoveDialog,
    closeRemoveDialog,
    confirmRemove,
  } = useCartPage();

  const items = getCartItemsList(cart);
  const blockingIssues = getCartBlockingIssues(items);
  const hasBlockingIssues = blockingIssues.length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {t("cartPage.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t("cartPage.subtitle")}</p>
        </div>

        {!loading && cart && items.length > 0 && (
          <span className="rounded-full border border-white/10 bg-slate-900/70 px-3.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur">
            {t("cartPage.itemCount", { count: cart.totalItemCount })}
          </span>
        )}
      </div>

      {loading ? (
        <div
          role="status"
          aria-label={t("cartPage.loading")}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          <span className="sr-only">{t("cartPage.loading")}</span>
          <div className="space-y-4 lg:col-span-8">
            {SKELETON_ROWS.map((index) => (
              <div
                key={index}
                className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl sm:flex-row sm:p-5"
              >
                <div className="h-24 w-24 shrink-0 animate-pulse rounded-xl bg-white/5 sm:h-28 sm:w-28" />
                <div className="flex flex-1 flex-col gap-3">
                  <div className="h-5 w-24 animate-pulse rounded-full bg-white/5" />
                  <div className="h-6 w-2/3 animate-pulse rounded-lg bg-white/5" />
                  <div className="h-4 w-32 animate-pulse rounded bg-white/5" />
                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3">
                    <div className="h-10 w-28 animate-pulse rounded-xl bg-white/5" />
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-24 animate-pulse rounded-lg bg-white/5" />
                      <div className="h-9 w-20 animate-pulse rounded-xl bg-white/5" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl lg:col-span-4">
            <div className="h-6 w-36 animate-pulse rounded-lg bg-white/5" />
            <div className="mt-6 space-y-3">
              <div className="h-5 w-full animate-pulse rounded bg-white/5" />
              <div className="h-6 w-full animate-pulse rounded bg-white/5" />
            </div>
            <div className="mt-6 space-y-3">
              <div className="h-11 w-full animate-pulse rounded-xl bg-white/5" />
              <div className="h-10 w-full animate-pulse rounded-xl bg-white/5" />
            </div>
          </div>
        </div>
      ) : error && !cart ? (
        <div
          role="alert"
          className="animate-fade-up flex flex-col items-center rounded-2xl border border-red-500/30 bg-red-500/10 px-6 py-12 text-center shadow-2xl shadow-black/40 backdrop-blur-xl sm:px-10"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/15 text-red-300">
            <svg
              className="h-7 w-7"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-white">
            {t("cartPage.loadErrorTitle")}
          </h2>
          <p className="mt-2 max-w-md text-sm text-red-200">
            {apiErrorMessage(error, t)}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            {t("cartPage.retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="animate-fade-up flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/60 px-6 py-14 text-center shadow-2xl shadow-black/50 backdrop-blur-xl sm:px-10">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-slate-950/70 text-slate-400">
            <svg
              className="h-8 w-8"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
            </svg>
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-white">
            {t("cartPage.emptyTitle")}
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            {t("cartPage.emptyDescription")}
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            {t("cartPage.startShopping")}
          </Link>
        </div>
      ) : cart ? (
        <div className="animate-fade-up grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <section
            aria-label={t("cartPage.itemsHeading")}
            className="lg:col-span-8"
          >
            <ul className="space-y-4">
              {items.map((item) => (
                <CartItemRow
                  key={item.productId}
                  item={item}
                  isMutating={mutatingProductIds.has(item.productId)}
                  onUpdateQuantity={(productId, nextQuantity) => {
                    void updateQuantity(productId, nextQuantity);
                  }}
                  onRequestRemove={openRemoveDialog}
                />
              ))}
            </ul>
          </section>

          <div className="lg:col-span-4">
            <CartSummary
              cart={cart}
              hasBlockingIssues={hasBlockingIssues}
              isAnyMutating={isAnyMutating}
              onCheckout={() => navigate("/checkout")}
            />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={pendingRemovalItem !== null}
        title={t("cartPage.confirmRemoveTitle")}
        description={
          pendingRemovalItem
            ? t("cartPage.confirmRemoveMessage", { name: pendingRemovalItem.name })
            : ""
        }
        confirmLabel={t("cartPage.confirmRemoveConfirm")}
        cancelLabel={t("cartPage.confirmRemoveCancel")}
        confirmingLabel={t("cartPage.removing")}
        isConfirming={isConfirmingRemoval}
        variant="danger"
        onConfirm={() => {
          void confirmRemove();
        }}
        onCancel={closeRemoveDialog}
      />
    </div>
  );
}

export default Cart;
