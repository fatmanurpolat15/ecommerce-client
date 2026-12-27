import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import type { Product } from "../types/api";
import { formatProductPrice } from "../utils/currency";
import ProductCard from "./ProductCard";

const SAMPLE_PRODUCT: Product = {
  id: 1,
  name: "MacBook Pro 14",
  description: "M3 Pro, 18GB RAM, 512GB SSD",
  price: 59999.99,
  currency: "TRY",
  imageUrl: "https://cdn.example.com/macbook-pro-14.jpg",
  categoryName: "Bilgisayar",
  active: true,
  availableQuantity: 10,
};

function ProductDetailProbe() {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
      <span data-testid="probe-state">{JSON.stringify(location.state)}</span>
    </div>
  );
}

function renderProductCard(product: Product, language: "tr" | "en" = "tr") {
  const fixedT = i18n.getFixedT(language);
  return render(
    <MemoryRouter initialEntries={["/products"]}>
      <Routes>
        <Route
          path="/products"
          element={
            <ul>
              <ProductCard product={product} t={fixedT} language={language} />
            </ul>
          }
        />
        <Route path="/products/:id" element={<ProductDetailProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProductCard (EARS-01, EARS-15)", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("tr");
  });

  it("renders semantic Link to /products/:id with fromProducts state, name, category, and formatted price", async () => {
    const user = userEvent.setup();
    renderProductCard(SAMPLE_PRODUCT, "tr");

    const link = screen.getByRole("link", { name: /MacBook Pro 14/i });
    expect(link).toHaveAttribute("href", "/products/1");

    expect(screen.getByRole("heading", { level: 2, name: "MacBook Pro 14" })).toBeInTheDocument();
    expect(screen.getByText("Bilgisayar")).toBeInTheDocument();
    expect(screen.getByText("M3 Pro, 18GB RAM, 512GB SSD")).toBeInTheDocument();
    expect(
      screen.getByText(formatProductPrice(SAMPLE_PRODUCT.price, SAMPLE_PRODUCT.currency, "tr")),
    ).toBeInTheDocument();

    const image = screen.getByRole("img", { name: "MacBook Pro 14" });
    expect(image).toHaveAttribute("src", SAMPLE_PRODUCT.imageUrl);

    await user.click(link);

    expect(screen.getByTestId("probe-pathname")).toHaveTextContent("/products/1");
    expect(screen.getByTestId("probe-state")).toHaveTextContent(
      JSON.stringify({ fromProducts: true }),
    );
  });

  it("localizes category and price formatting for English locale", () => {
    renderProductCard(SAMPLE_PRODUCT, "en");

    expect(screen.getByText("Computers")).toBeInTheDocument();
    const expectedPrice = formatProductPrice(SAMPLE_PRODUCT.price, SAMPLE_PRODUCT.currency, "en");
    expect(
      screen.getByText(expectedPrice, { normalizer: (text) => text.trim() }),
    ).toBeInTheDocument();
  });

  it("renders category fallback visual without img when imageUrl is null", () => {
    renderProductCard({ ...SAMPLE_PRODUCT, imageUrl: null }, "tr");

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("B")).toHaveAttribute("aria-hidden", "true");
  });

  it("uppercases category fallback initial using the active locale (tr vs en)", () => {
    const product = { ...SAMPLE_PRODUCT, categoryName: "internet", imageUrl: null };

    const { unmount } = renderProductCard(product, "tr");
    expect(screen.getByText("İ")).toHaveAttribute("aria-hidden", "true");
    unmount();

    renderProductCard(product, "en");
    expect(screen.getByText("I")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders prominent localized Out of Stock badge when availableQuantity === 0 and hides it when > 0", () => {
    const inStock = renderProductCard({ ...SAMPLE_PRODUCT, availableQuantity: 5 }, "tr");
    expect(screen.queryByText("Tükendi")).not.toBeInTheDocument();
    inStock.unmount();

    const outTr = renderProductCard({ ...SAMPLE_PRODUCT, availableQuantity: 0 }, "tr");
    expect(screen.getByText("Tükendi")).toBeInTheDocument();
    outTr.unmount();

    renderProductCard({ ...SAMPLE_PRODUCT, availableQuantity: 0 }, "en");
    expect(screen.getByText("Out of Stock")).toBeInTheDocument();
  });

  it("switches to category-themed placeholder when img fires onError", () => {
    renderProductCard(SAMPLE_PRODUCT, "tr");

    const image = screen.getByRole("img", { name: "MacBook Pro 14" });
    fireEvent.error(image);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("B")).toHaveAttribute("aria-hidden", "true");
  });
});
