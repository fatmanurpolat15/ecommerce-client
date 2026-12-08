import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCategories } from "../api/categoryApi";
import { getProducts } from "../api/productApi";
import i18n from "../i18n";
import type { Category, Page, Product } from "../types/api";
import { formatProductPrice } from "../utils/currency";
import Products from "./Products";

vi.mock("../api/productApi", () => ({
  getProducts: vi.fn(),
}));

vi.mock("../api/categoryApi", () => ({
  getCategories: vi.fn(),
}));

const mockedGetProducts = vi.mocked(getProducts);
const mockedGetCategories = vi.mocked(getCategories);

const SAMPLE_CATEGORIES: Category[] = [
  { id: 1, name: "Bilgisayar", description: "Laptop ve masaüstü" },
  { id: 2, name: "Telefon", description: null },
  { id: 3, name: "Kulaklık", description: "Ses ürünleri" },
];

const MANY_CATEGORIES: Category[] = [
  ...SAMPLE_CATEGORIES,
  { id: 4, name: "Klavye", description: null },
  { id: 5, name: "Mouse", description: null },
  { id: 6, name: "Monitör", description: null },
];

const IN_STOCK_PRODUCT: Product = {
  id: 1,
  name: "MacBook Pro 14",
  description: "M3 Pro, 18GB RAM",
  price: 59999.99,
  currency: "TRY",
  imageUrl: "https://cdn.example.com/macbook.jpg",
  categoryName: "Bilgisayar",
  active: true,
  availableQuantity: 8,
};

const OUT_OF_STOCK_PRODUCT: Product = {
  id: 2,
  name: "AirPods Max",
  description: "Active Noise Cancellation",
  price: 19999,
  currency: "TRY",
  imageUrl: null,
  categoryName: "Kulaklık",
  active: true,
  availableQuantity: 0,
};

function makePage(
  content: Product[],
  overrides: Partial<Page<Product>> = {},
): Page<Product> {
  return {
    content,
    totalPages: content.length > 0 ? 1 : 0,
    totalElements: content.length,
    number: 0,
    size: 12,
    first: true,
    last: true,
    empty: content.length === 0,
    ...overrides,
  };
}

function createAxiosError(status?: number, message = "Failed"): AxiosError {
  const config = { headers: new AxiosHeaders() };
  if (status === undefined) {
    return new AxiosError("Network Error", "ERR_NETWORK", config);
  }
  return new AxiosError(message, "ERR_BAD_RESPONSE", config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {
      status,
      message,
      timestamp: "2026-12-07T00:00:00Z",
    },
  });
}

function UrlProbe() {
  const location = useLocation();
  return <span data-testid="url-search">{location.search}</span>;
}

function renderProducts(initialEntry = "/products") {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/products"
            element={
              <>
                <Products />
                <UrlProbe />
              </>
            }
          />
          <Route path="/products/:id" element={<div data-testid="detail-route" />} />
        </Routes>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe("Products Page", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
    mockedGetCategories.mockResolvedValue(SAMPLE_CATEGORIES);
    mockedGetProducts.mockResolvedValue(makePage([IN_STOCK_PRODUCT, OUT_OF_STOCK_PRODUCT]));
  });

  describe("US1: Loading skeleton, product grid, pagination, error recovery, and empty states", () => {
    it("renders role='status' skeleton while fetching, then product grid with count badge and out-of-stock badge", async () => {
      let resolveProducts!: (value: Page<Product>) => void;
      mockedGetProducts.mockImplementationOnce(
        () =>
          new Promise<Page<Product>>((resolve) => {
            resolveProducts = resolve;
          }),
      );

      renderProducts();

      expect(screen.getByRole("status", { name: "Ürünler yükleniyor..." })).toBeInTheDocument();

      resolveProducts(
        makePage([IN_STOCK_PRODUCT, OUT_OF_STOCK_PRODUCT], {
          totalElements: 2,
          totalPages: 1,
        }),
      );

      expect(await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2, name: "AirPods Max" })).toBeInTheDocument();
      expect(screen.getByText("2 ürün listeleniyor")).toBeInTheDocument();
      expect(screen.getByText("Tükendi")).toBeInTheDocument();
      // Pagination hidden when totalPages <= 1
      expect(screen.queryByRole("navigation", { name: "Sayfalama" })).not.toBeInTheDocument();
    });

    it("syncs pagination with URL ?page=2, enforces Previous/Next disabled bounds, and auto-recovers out-of-bounds pages", async () => {
      const user = userEvent.setup();
      mockedGetProducts
        .mockResolvedValueOnce(
          makePage([IN_STOCK_PRODUCT], { totalPages: 2, totalElements: 15, number: 0 }),
        )
        .mockResolvedValueOnce(
          makePage([OUT_OF_STOCK_PRODUCT], { totalPages: 2, totalElements: 15, number: 1 }),
        );

      const first = renderProducts("/products");

      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });
      const nav = screen.getByRole("navigation", { name: "Sayfalama" });
      const prevBtn = within(nav).getByRole("button", { name: "Önceki" });
      const nextBtn = within(nav).getByRole("button", { name: "Sonraki" });

      expect(prevBtn).toBeDisabled();
      expect(nextBtn).toBeEnabled();
      expect(within(nav).getByText("Sayfa 1 / 2")).toBeInTheDocument();

      await user.click(nextBtn);

      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?page=2");
      });
      expect(await screen.findByRole("heading", { level: 2, name: "AirPods Max" })).toBeInTheDocument();
      expect(mockedGetProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, size: 12 }),
        expect.any(AbortSignal),
      );
      expect(within(nav).getByRole("button", { name: "Önceki" })).toBeEnabled();
      expect(within(nav).getByRole("button", { name: "Sonraki" })).toBeDisabled();
      first.unmount();

      // Out-of-bounds page (?page=5 when totalPages === 2) auto-recovers back to page 1
      mockedGetProducts.mockReset();
      mockedGetProducts
        .mockResolvedValueOnce(
          makePage([], { totalPages: 2, totalElements: 15, number: 4, empty: true }),
        )
        .mockResolvedValueOnce(
          makePage([IN_STOCK_PRODUCT], { totalPages: 2, totalElements: 15, number: 0 }),
        );

      renderProducts("/products?page=5");

      expect(await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.getByTestId("url-search")).toHaveTextContent("");
    });

    it("renders strictly mutually-exclusive error alert with working Retry (never empty state on error)", async () => {
      const user = userEvent.setup();
      mockedGetProducts
        .mockRejectedValueOnce(createAxiosError(500, "Server error"))
        .mockResolvedValueOnce(makePage([IN_STOCK_PRODUCT]));

      renderProducts();

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Ürünler yüklenemedi.");
      expect(alert).toHaveTextContent("Sunucuda bir hata oluştu. Lütfen tekrar deneyin.");
      expect(screen.queryByText("Ürün bulunamadı.")).not.toBeInTheDocument();
      expect(screen.queryByText(/ürün listeleniyor/)).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Tekrar Dene" }));

      expect(await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("renders empty state with Clear Filters only when filters are active", async () => {
      const user = userEvent.setup();
      mockedGetProducts.mockResolvedValue(makePage([], { totalElements: 0, totalPages: 0 }));

      const plain = renderProducts("/products");
      await waitFor(() => {
        expect(
          screen.queryByRole("status", { name: "Ürünler yükleniyor..." }),
        ).not.toBeInTheDocument();
      });
      expect(screen.getByText("Ürün bulunamadı.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Filtreleri Temizle" })).not.toBeInTheDocument();
      plain.unmount();

      mockedGetProducts
        .mockResolvedValueOnce(makePage([], { totalElements: 0, totalPages: 0 }))
        .mockResolvedValueOnce(makePage([IN_STOCK_PRODUCT]));

      renderProducts("/products?q=nonexistent");
      await waitFor(() => {
        expect(
          screen.queryByRole("status", { name: "Ürünler yükleniyor..." }),
        ).not.toBeInTheDocument();
      });
      expect(screen.getByText("Ürün bulunamadı.")).toBeInTheDocument();

      // Click empty-state Clear Filters button
      const clearButtons = screen.getAllByRole("button", { name: "Filtreleri Temizle" });
      await user.click(clearButtons[clearButtons.length - 1]!);

      expect(await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.getByTestId("url-search")).toHaveTextContent("");
    });
  });

  describe("US3: URL-persisted keyword search and AbortController cancellation", () => {
    it("persists trimmed q in URL preserving categories/price, resets page, aborts superseded calls, and supports removable search badge", async () => {
      const user = userEvent.setup();
      const signals: AbortSignal[] = [];

      mockedGetProducts.mockImplementation((_params, signal) => {
        if (signal) signals.push(signal);
        return Promise.resolve(makePage([IN_STOCK_PRODUCT]));
      });

      renderProducts("/products?categories=1&min=1000&page=2");

      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });

      // Simulate pending request that gets superseded on next search
      let resolvePending!: (value: Page<Product>) => void;
      mockedGetProducts.mockImplementationOnce((_params, signal) => {
        if (signal) signals.push(signal);
        return new Promise<Page<Product>>((resolve) => {
          resolvePending = resolve;
        });
      });

      const searchInput = screen.getByLabelText("Ürün ara...");
      await user.type(searchInput, "  macbook  ");
      await user.click(screen.getByRole("button", { name: "Ara" }));

      expect(screen.getByTestId("url-search")).toHaveTextContent("?q=macbook&categories=1&min=1000");

      const supersededSignal = signals[signals.length - 1];
      expect(supersededSignal?.aborted).toBe(false);

      // Submit new search while previous is in flight -> previous signal aborted
      await user.clear(searchInput);
      await user.type(searchInput, "iphone");
      fireEvent.submit(searchInput.closest("form")!);

      expect(supersededSignal?.aborted).toBe(true);
      resolvePending(makePage([]));

      expect(await screen.findByText('Arama: "iphone"')).toBeInTheDocument();
      expect(screen.getByTestId("url-search")).toHaveTextContent("?q=iphone&categories=1&min=1000");

      // Removing search badge clears only q, preserving categories and min
      await user.click(screen.getByRole("button", { name: "Arama filtresini kaldır" }));

      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?categories=1&min=1000");
      });
      expect(screen.queryByText('Arama: "iphone"')).not.toBeInTheDocument();
    });

    it("restores search input value from direct URL ?q=macbook", async () => {
      renderProducts("/products?q=macbook");

      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });
      expect(screen.getByLabelText("Ürün ara...")).toHaveValue("macbook");
      expect(mockedGetProducts).toHaveBeenCalledWith(
        expect.objectContaining({ q: "macbook", page: 0, size: 12 }),
        expect.any(AbortSignal),
      );
    });
  });

  describe("US4: Multi-category desktop sidebar, mobile drawer, unique IDs, and non-blocking categoriesError", () => {
    it("toggles multiple categories preserving q and price, supports local category search (>5), individual badge removal, and Clear Categories", async () => {
      const user = userEvent.setup();
      mockedGetCategories.mockResolvedValueOnce(MANY_CATEGORIES);

      renderProducts("/products?q=pro&min=500");

      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });

      // >5 categories shows local category search input
      const categorySearch = screen.getByLabelText("Kategori ara...");
      await user.type(categorySearch, "Monitör");
      expect(screen.getByLabelText("Monitör")).toBeInTheDocument();
      expect(screen.queryByLabelText("Telefon")).not.toBeInTheDocument();
      await user.clear(categorySearch);

      // Toggle two categories
      await user.click(screen.getByLabelText("Bilgisayar"));
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=pro&categories=1&min=500");
      });

      await user.click(screen.getByLabelText("Telefon"));
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=pro&categories=1%2C2&min=500");
      });

      // Remove one category via localized badge button
      await user.click(screen.getByRole("button", { name: "Bilgisayar filtresini kaldır" }));
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=pro&categories=2&min=500");
      });

      // Clear Categories preserves q and min
      await user.click(screen.getByRole("button", { name: "Seçimleri Temizle" }));
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=pro&min=500");
      });
    });

    it("opens mobile filter drawer with active filter badge, unique desktop/mobile IDs, and closes on Escape or backdrop click", async () => {
      const user = userEvent.setup();

      renderProducts("/products?categories=1,2&min=100");
      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });

      const mobileTrigger = screen.getByRole("button", { name: /^Filtreler\s*\d*$/ });
      // Active mobile filter count = 2 categories + 1 price range = 3
      expect(within(mobileTrigger).getByText("3")).toBeInTheDocument();

      await user.click(mobileTrigger);

      const dialog = screen.getByRole("dialog", { name: "Filtreler" });
      expect(dialog).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Filtreleri kapat" })).toBeInTheDocument();

      // Verify unique desktop vs mobile input IDs (zero duplicate IDs in document)
      expect(document.querySelectorAll("#desktop-minPrice")).toHaveLength(1);
      expect(document.querySelectorAll("#mobile-minPrice")).toHaveLength(1);
      expect(document.querySelectorAll("#desktop-maxPrice")).toHaveLength(1);
      expect(document.querySelectorAll("#mobile-maxPrice")).toHaveLength(1);

      // Escape closes drawer
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // Re-open and close via backdrop click
      await user.click(mobileTrigger);
      const reopened = screen.getByRole("dialog", { name: "Filtreler" });
      const backdrop = reopened.querySelector('[aria-hidden="true"]');
      expect(backdrop).not.toBeNull();
      fireEvent.click(backdrop!);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders non-blocking categoriesError notice while products still load and render", async () => {
      mockedGetCategories.mockRejectedValueOnce(createAxiosError(500, "Categories down"));

      renderProducts();

      expect(await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.getByText("Kategoriler yüklenemedi.")).toBeInTheDocument();
    });
  });

  describe("US5: Price range filtering, mobile drawer validation persistence, and malformed URL sanitization", () => {
    it("applies two-sided, min-only, and max-only price filters with formatProductPrice and zero MAX_SAFE_INTEGER", async () => {
      const user = userEvent.setup();
      renderProducts("/products?q=mac&categories=1");
      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });

      const minInput = document.getElementById("desktop-minPrice") as HTMLInputElement;
      const maxInput = document.getElementById("desktop-maxPrice") as HTMLInputElement;
      const applyBtn = screen.getByRole("button", { name: "Filtrele" });

      // Two-sided
      await user.type(minInput, "1000");
      await user.type(maxInput, "5000");
      await user.click(applyBtn);

      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent(
          "?q=mac&categories=1&min=1000&max=5000",
        );
      });
      const minFmt = formatProductPrice(1000, "TRY", "tr");
      const maxFmt = formatProductPrice(5000, "TRY", "tr");
      expect(screen.getByText(`${minFmt} - ${maxFmt}`)).toBeInTheDocument();
      expect(document.body.textContent).not.toContain(String(Number.MAX_SAFE_INTEGER));

      // Min-only
      await user.clear(maxInput);
      await user.click(applyBtn);
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=mac&categories=1&min=1000");
      });
      expect(screen.getByText(`${minFmt} ve üzeri`)).toBeInTheDocument();

      // Max-only
      await user.clear(minInput);
      await user.type(maxInput, "5000");
      await user.click(applyBtn);
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=mac&categories=1&max=5000");
      });
      expect(screen.getByText(`${maxFmt} ve altı`)).toBeInTheDocument();

      // Independent price clear preserves q and categories
      await user.click(screen.getByRole("button", { name: "Fiyat filtresini kaldır" }));
      await waitFor(() => {
        expect(screen.getByTestId("url-search")).toHaveTextContent("?q=mac&categories=1");
      });
    });

    it("shows inline role='alert' blocking API call on invalid/inverted prices and keeps MobileFilterDrawer open until valid apply", async () => {
      const user = userEvent.setup();
      renderProducts();
      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });
      const initialCalls = mockedGetProducts.mock.calls.length;

      // Open mobile filter drawer
      await user.click(screen.getByRole("button", { name: /Filtreler/i }));
      const dialog = screen.getByRole("dialog", { name: "Filtreler" });

      const mobileMin = document.getElementById("mobile-minPrice") as HTMLInputElement;
      const mobileMax = document.getElementById("mobile-maxPrice") as HTMLInputElement;
      const mobileApply = within(dialog).getByRole("button", { name: "Filtrele" });

      // Negative price -> blocked & drawer stays open
      await user.type(mobileMin, "-10");
      await user.click(mobileApply);

      expect(within(dialog).getByRole("alert")).toHaveTextContent("Lütfen geçerli bir fiyat girin.");
      expect(mobileMin).toHaveAttribute("aria-invalid", "true");
      expect(mobileMin).toHaveAttribute("aria-describedby", "mobile-price-error");
      expect(screen.getByRole("dialog", { name: "Filtreler" })).toBeInTheDocument();
      expect(mockedGetProducts).toHaveBeenCalledTimes(initialCalls);

      // Inverted min > max -> blocked & drawer stays open
      await user.clear(mobileMin);
      await user.type(mobileMin, "5000");
      await user.type(mobileMax, "1000");
      await user.click(mobileApply);

      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Minimum fiyat maksimum fiyattan büyük olamaz.",
      );
      expect(screen.getByRole("dialog", { name: "Filtreler" })).toBeInTheDocument();
      expect(mockedGetProducts).toHaveBeenCalledTimes(initialCalls);

      // Valid range -> closes drawer and updates URL
      await user.clear(mobileMin);
      await user.type(mobileMin, "500");
      await user.click(mobileApply);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(screen.getByTestId("url-search")).toHaveTextContent("?min=500&max=1000");
    });

    it("sanitizes malformed direct URLs gracefully without crashing", async () => {
      renderProducts("/products?min=5000&max=1000&categories=abc,-1,2&page=-2");

      await screen.findByRole("heading", { level: 2, name: "MacBook Pro 14" });
      expect(mockedGetProducts).toHaveBeenCalledWith(
        {
          q: undefined,
          categoryIds: [2],
          minPrice: undefined,
          maxPrice: undefined,
          page: 0,
          size: 12,
        },
        expect.any(AbortSignal),
      );
    });
  });

  describe("Polish (T048): Bilingual tr/en parity for productsPage resources", () => {
    it("maintains 100% key and {{placeholder}} parity between tr and en productsPage bundles", () => {
      const trBundle = i18n.getResourceBundle("tr", "translation") as {
        productsPage?: Record<string, string>;
      };
      const enBundle = i18n.getResourceBundle("en", "translation") as {
        productsPage?: Record<string, string>;
      };

      const trPages = trBundle.productsPage ?? {};
      const enPages = enBundle.productsPage ?? {};
      const trKeys = Object.keys(trPages).sort();
      const enKeys = Object.keys(enPages).sort();

      expect(trKeys.length).toBeGreaterThan(0);
      expect(trKeys).toEqual(enKeys);

      const placeholderRegex = /\{\{[^}]+\}\}/g;
      for (const key of trKeys) {
        expect(trPages[key].trim().length, `tr.productsPage.${key}`).toBeGreaterThan(0);
        expect(enPages[key].trim().length, `en.productsPage.${key}`).toBeGreaterThan(0);

        const trPlaceholders = (trPages[key].match(placeholderRegex) ?? []).sort();
        const enPlaceholders = (enPages[key].match(placeholderRegex) ?? []).sort();
        expect(trPlaceholders, `productsPage.${key}`).toEqual(enPlaceholders);
      }
    });
  });
});
