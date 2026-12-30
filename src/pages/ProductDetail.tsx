import { useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { apiErrorMessage } from "../api/apiErrorMessage";
import { addCartItem } from "../api/cartApi";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useProductDetail } from "../hooks/useProductDetail";
import { translateCategoryName } from "../utils/categoryLabel";
import { themeFor } from "../utils/categoryTheme";
import { formatProductPrice } from "../utils/currency";

const MAX_ADD_QUANTITY = 10;
const LOW_STOCK_THRESHOLD = 3;

function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { token, user, loading: authLoading, isAdmin } = useAuth();
  const { syncFromCart } = useCart();
  const { product, stock, loading, notFound, error, retry } = useProductDetail(id);

  const [failedImageKey, setFailedImageKey] = useState<string | null>(null);
  const [quantitySelection, setQuantitySelection] = useState<{
    key: string;
    value: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const availableQuantity = stock?.availableQuantity ?? 0;
  const isInactive = product !== null && !product.active;
  const isOutOfStock = product !== null && product.active && availableQuantity <= 0;
  const isPurchaseDisabled = !product || isInactive || isOutOfStock;
  const isLowStock = !isPurchaseDisabled && availableQuantity <= LOW_STOCK_THRESHOLD;
  const maxQuantity = isPurchaseDisabled ? 0 : Math.min(MAX_ADD_QUANTITY, availableQuantity);

  const currentImageKey = product ? `${product.id}:${product.imageUrl ?? ""}` : null;
  const imageFailed = currentImageKey !== null && failedImageKey === currentImageKey;

  const quantityKey = product ? `${product.id}:${maxQuantity}` : "";
  const quantity =
    quantitySelection !== null && quantitySelection.key === quantityKey
      ? Math.min(Math.max(1, quantitySelection.value), Math.max(1, maxQuantity))
      : 1;

  function handleBack() {
    const navState = location.state as { fromProducts?: boolean } | null;
    const historyState = window.history.state as { idx?: number } | null;
    const hasInAppHistory =
      navState?.fromProducts === true ||
      (typeof historyState?.idx === "number" && historyState.idx > 0);

    if (hasInAppHistory) {
      navigate(-1);
    } else {
      navigate("/products");
    }
  }

  function handleDecrement() {
    if (quantity <= 1 || isPurchaseDisabled || isAdmin || authLoading || isSubmitting) {
      return;
    }
    setQuantitySelection({ key: quantityKey, value: quantity - 1 });
  }

  function handleIncrement() {
    if (quantity >= maxQuantity || isPurchaseDisabled || isAdmin || authLoading || isSubmitting) {
      return;
    }
    setQuantitySelection({ key: quantityKey, value: quantity + 1 });
  }

  async function handleAddToCart() {
    if (authLoading || !product || isPurchaseDisabled || isAdmin) {
      return;
    }

    if (!token || !user) {
      toast.info(t("productDetail.loginRequired"));
      navigate("/login", { state: { from: `/products/${product.id}` } });
      return;
    }

    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const updatedCart = await addCartItem({ productId: product.id, quantity });
      syncFromCart(updatedCart);
      toast.success(t("productDetail.addedToCart", { name: product.name }));
    } catch (caught: unknown) {
      toast.error(apiErrorMessage(caught, t));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <div className="mb-6">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 shadow-lg backdrop-blur-xl transition hover:border-blue-500/40 hover:bg-slate-900/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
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
            <path d="M15 19l-7-7 7-7" />
          </svg>
          <span>{t("productDetail.backToProducts")}</span>
        </button>
      </div>

      {loading ? (
        <div
          role="status"
          aria-label={t("productDetail.loading")}
          className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8"
        >
          <span className="sr-only">{t("productDetail.loading")}</span>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <div className="aspect-square max-h-[28rem] w-full animate-pulse rounded-2xl bg-white/5" />
            <div className="flex flex-col space-y-4">
              <div className="flex gap-2">
                <div className="h-6 w-24 animate-pulse rounded-full bg-white/5" />
                <div className="h-6 w-32 animate-pulse rounded-full bg-white/5" />
              </div>
              <div className="h-8 w-3/4 animate-pulse rounded-lg bg-white/5" />
              <div className="h-9 w-1/3 animate-pulse rounded-lg bg-white/5" />
              <div className="space-y-2 border-t border-white/10 pt-6">
                <div className="h-4 w-28 animate-pulse rounded bg-white/5" />
                <div className="h-4 w-full animate-pulse rounded bg-white/5" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-white/5" />
              </div>
              <div className="mt-auto space-y-4 pt-6">
                <div className="h-11 w-36 animate-pulse rounded-xl bg-white/5" />
                <div className="h-12 w-full animate-pulse rounded-xl bg-white/5" />
              </div>
            </div>
          </div>
        </div>
      ) : notFound ? (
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
              <path d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
            {t("productDetail.notFoundTitle")}
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            {t("productDetail.notFoundDescription")}
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            {t("productDetail.browseProducts")}
          </Link>
        </div>
      ) : error ? (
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
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-white">
            {t("productDetail.loadErrorTitle")}
          </h1>
          <p className="mt-2 max-w-md text-sm text-red-200">
            {apiErrorMessage(error, t)}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            {t("productDetail.retry")}
          </button>
        </div>
      ) : product ? (
        (() => {
          const theme = themeFor(product.categoryName);
          const categoryLabel = translateCategoryName(product.categoryName, t);
          const locale = i18n.language.toLowerCase().startsWith("tr") ? "tr" : "en";
          const hasImage = Boolean(product.imageUrl?.trim()) && !imageFailed;

          return (
            <article className="animate-fade-up overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {/* Media Section */}
                <div
                  className={`relative flex aspect-square max-h-[28rem] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${theme.gradient}`}
                >
                  {hasImage && product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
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
                        className="relative select-none text-7xl font-black text-white/35 sm:text-8xl"
                        aria-hidden="true"
                      >
                        {categoryLabel.charAt(0).toLocaleUpperCase(locale)}
                      </span>
                    </>
                  )}
                </div>

                {/* Product Details Section */}
                <div className="flex min-w-0 flex-col">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full border border-white/10 bg-slate-950/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-200 backdrop-blur">
                      {categoryLabel}
                    </span>

                    {isInactive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-800/80 px-3 py-1 text-xs font-semibold text-slate-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-slate-400"
                          aria-hidden="true"
                        />
                        {t("productDetail.unavailable")}
                      </span>
                    ) : isOutOfStock ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-rose-400"
                          aria-hidden="true"
                        />
                        {t("productDetail.outOfStock")}
                      </span>
                    ) : isLowStock ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-amber-400"
                          aria-hidden="true"
                        />
                        {t("productDetail.lowStockCount", { count: availableQuantity })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                          aria-hidden="true"
                        />
                        {t("productDetail.inStock")}
                      </span>
                    )}
                  </div>

                  <h1 className="mt-4 break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {product.name}
                  </h1>

                  <p className={`mt-4 text-2xl font-bold sm:text-3xl ${theme.accent}`}>
                    {formatProductPrice(product.price, product.currency, i18n.language)}
                  </p>

                  <section className="mt-6 border-t border-white/10 pt-6">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t("productDetail.descriptionTitle")}
                    </h2>
                    <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-slate-300">
                      {product.description?.trim()
                        ? product.description
                        : t("productDetail.noDescription")}
                    </p>
                  </section>

                  <div className="mt-auto space-y-4 pt-8">
                    {/* Quantity Selector */}
                    <div className="space-y-2">
                      <span
                        id="product-quantity-label"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                      >
                        {t("productDetail.quantityLabel")}
                      </span>

                      <div className="flex flex-wrap items-center gap-3">
                        <div
                          role="group"
                          aria-labelledby="product-quantity-label"
                          className="inline-flex items-center rounded-xl border border-white/10 bg-slate-950/70 p-1"
                        >
                          <button
                            type="button"
                            onClick={handleDecrement}
                            disabled={
                              quantity <= 1 ||
                              isPurchaseDisabled ||
                              isAdmin ||
                              authLoading ||
                              isSubmitting
                            }
                            aria-label={t("productDetail.decreaseQuantity")}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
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
                            role="status"
                            aria-live="polite"
                            aria-atomic="true"
                            className="min-w-10 px-2 text-center text-sm font-semibold tabular-nums text-white"
                          >
                            <span className="sr-only">
                              {t("productDetail.currentQuantity", { count: quantity })}
                            </span>
                            <span aria-hidden="true">{quantity}</span>
                          </span>

                          <button
                            type="button"
                            onClick={handleIncrement}
                            disabled={
                              quantity >= maxQuantity ||
                              isPurchaseDisabled ||
                              isAdmin ||
                              authLoading ||
                              isSubmitting
                            }
                            aria-label={t("productDetail.increaseQuantity")}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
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

                        {!isPurchaseDisabled && maxQuantity > 0 && (
                          <span className="text-xs text-slate-400">
                            {t("productDetail.maxQuantityHint", { max: maxQuantity })}
                          </span>
                        )}
                      </div>
                    </div>

                    {isAdmin && (
                      <p
                        role="note"
                        className="flex items-start gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-xs text-blue-200"
                      >
                        <svg
                          className="mt-0.5 h-4 w-4 shrink-0 text-blue-300"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                        </svg>
                        <span>{t("productDetail.adminCartRestricted")}</span>
                      </p>
                    )}

                    {/* Add to Cart Button */}
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={isPurchaseDisabled || isAdmin || authLoading || isSubmitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400 disabled:shadow-none"
                    >
                      {isSubmitting ? (
                        <>
                          <svg
                            className="h-4 w-4 animate-spin"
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
                          <span>{t("productDetail.addingToCart")}</span>
                        </>
                      ) : isInactive ? (
                        <span>{t("productDetail.unavailable")}</span>
                      ) : isOutOfStock ? (
                        <span>{t("productDetail.outOfStock")}</span>
                      ) : (
                        <>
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
                            <path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
                          </svg>
                          <span>{t("productDetail.addToCart")}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })()
      ) : null}
    </div>
  );
}

export default ProductDetail;
