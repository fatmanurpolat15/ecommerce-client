import { useState } from "react";
import { Link } from "react-router-dom";
import type { TFunction } from "i18next";
import type { Product } from "../types/api";
import { translateCategoryName } from "../utils/categoryLabel";
import { themeFor } from "../utils/categoryTheme";
import { formatProductPrice } from "../utils/currency";

interface ProductCardProps {
  product: Product;
  t: TFunction;
  language: string;
}

export default function ProductCard({ product, t, language }: ProductCardProps) {
  const [failedImageKey, setFailedImageKey] = useState<string | null>(null);
  const theme = themeFor(product.categoryName);
  const categoryLabel = translateCategoryName(product.categoryName, t);
  const locale = language.toLowerCase().startsWith("tr") ? "tr" : "en";
  const currentImageKey = `${product.id}:${product.imageUrl ?? ""}`;
  const hasImage = Boolean(product.imageUrl?.trim()) && failedImageKey !== currentImageKey;
  const isOutOfStock = product.availableQuantity <= 0;

  return (
    <li className="flex">
      <Link
        to={`/products/${product.id}`}
        state={{ fromProducts: true }}
        className={`group flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 shadow-lg shadow-black/30 backdrop-blur-xl transition duration-300 hover:-translate-y-1.5 hover:border-blue-500/40 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${theme.glow}`}
      >
        <div
          className={`relative flex h-36 items-center justify-center bg-gradient-to-br ${theme.gradient}`}
        >
          {hasImage && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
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
                className="relative text-4xl font-black text-white/35 transition duration-300 group-hover:scale-110"
                aria-hidden="true"
              >
                {categoryLabel.charAt(0).toLocaleUpperCase(locale)}
              </span>
            </>
          )}

          <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-200 backdrop-blur">
            {categoryLabel}
          </span>

          {isOutOfStock && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-950/85 px-2.5 py-1 text-[11px] font-semibold text-rose-200 backdrop-blur">
              <span
                className="h-1.5 w-1.5 rounded-full bg-rose-400"
                aria-hidden="true"
              />
              {t("productsPage.outOfStock")}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h2 className="text-sm font-semibold leading-snug text-slate-100 transition group-hover:text-blue-300">
            {product.name}
          </h2>
          {product.description && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-400">
              {product.description}
            </p>
          )}

          <div className="mt-auto pt-3">
            <p className={`text-lg font-bold ${theme.accent}`}>
              {formatProductPrice(product.price, product.currency, language)}
            </p>
          </div>
        </div>
      </Link>
    </li>
  );
}
