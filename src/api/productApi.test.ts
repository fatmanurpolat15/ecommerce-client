import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, Page, Product } from "../types/api";
import api from "./axiosInstance";
import { getCategories } from "./categoryApi";
import { getProductById, getProducts } from "./productApi";

vi.mock("./axiosInstance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./axiosInstance")>();
  return {
    ...actual,
    default: {
      get: vi.fn(),
    },
  };
});

const SAMPLE_PRODUCT: Product = {
  id: 1,
  name: "MacBook Pro 14",
  description: "M3 Pro",
  price: 59999.99,
  currency: "TRY",
  imageUrl: "https://cdn.example.com/macbook.jpg",
  categoryName: "Bilgisayar",
  active: true,
  availableQuantity: 8,
};

const SAMPLE_PAGE: Page<Product> = {
  content: [SAMPLE_PRODUCT],
  totalPages: 2,
  totalElements: 15,
  number: 0,
  size: 12,
  first: true,
  last: false,
  empty: false,
};

describe("productApi and categoryApi", () => {
  const mockedGet = vi.mocked(api.get);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getProducts", () => {
    it("serializes trimmed q, repeated categoryIds, optional minPrice/maxPrice, page, size, and forwards AbortSignal", async () => {
      const controller = new AbortController();
      mockedGet.mockResolvedValueOnce({ data: SAMPLE_PAGE });

      const result = await getProducts(
        {
          q: "  macbook pro  ",
          categoryIds: [1, 3],
          minPrice: 1000,
          maxPrice: 65000,
          page: 1,
          size: 12,
        },
        controller.signal,
      );

      expect(result).toEqual(SAMPLE_PAGE);
      expect(mockedGet).toHaveBeenCalledTimes(1);

      const [url, config] = mockedGet.mock.calls[0]!;
      expect(url).toBe("/products");
      expect(config?.signal).toBe(controller.signal);

      const params = config?.params as URLSearchParams;
      expect(params).toBeInstanceOf(URLSearchParams);
      expect(params.get("q")).toBe("macbook pro");
      expect(params.getAll("categoryIds")).toEqual(["1", "3"]);
      expect(params.get("minPrice")).toBe("1000");
      expect(params.get("maxPrice")).toBe("65000");
      expect(params.get("page")).toBe("1");
      expect(params.get("size")).toBe("12");
      expect(params.toString()).not.toContain(String(Number.MAX_SAFE_INTEGER));
    });

    it("omits blank q, empty/invalid categoryIds, and null/undefined/negative/non-finite prices without MAX_SAFE_INTEGER", async () => {
      mockedGet.mockResolvedValueOnce({ data: SAMPLE_PAGE });

      await getProducts({
        q: "   ",
        categoryIds: [0, -2, 1.5],
        minPrice: null,
        maxPrice: undefined,
        page: -3,
        size: 12,
      });

      const [, config] = mockedGet.mock.calls[0]!;
      const params = config?.params as URLSearchParams;
      expect(params.has("q")).toBe(false);
      expect(params.has("categoryIds")).toBe(false);
      expect(params.has("minPrice")).toBe(false);
      expect(params.has("maxPrice")).toBe(false);
      expect(params.get("page")).toBe("0");
      expect(params.get("size")).toBe("12");
    });

    it("supports one-sided minPrice (including 0) and maxPrice filters cleanly", async () => {
      mockedGet
        .mockResolvedValueOnce({ data: SAMPLE_PAGE })
        .mockResolvedValueOnce({ data: SAMPLE_PAGE });

      await getProducts({ minPrice: 0, maxPrice: null, page: 0, size: 12 });
      const minOnlyParams = mockedGet.mock.calls[0]?.[1]?.params as URLSearchParams;
      expect(minOnlyParams.get("minPrice")).toBe("0");
      expect(minOnlyParams.has("maxPrice")).toBe(false);

      await getProducts({ minPrice: null, maxPrice: 2500, page: 0, size: 12 });
      const maxOnlyParams = mockedGet.mock.calls[1]?.[1]?.params as URLSearchParams;
      expect(maxOnlyParams.has("minPrice")).toBe(false);
      expect(maxOnlyParams.get("maxPrice")).toBe("2500");
    });
  });

  describe("getProductById", () => {
    it("requests GET /products/:id forwarding AbortSignal", async () => {
      const controller = new AbortController();
      mockedGet.mockResolvedValueOnce({ data: SAMPLE_PRODUCT });

      const result = await getProductById(1, controller.signal);

      expect(result).toEqual(SAMPLE_PRODUCT);
      expect(mockedGet).toHaveBeenCalledWith("/products/1", { signal: controller.signal });
    });
  });

  describe("getCategories", () => {
    const categories: Category[] = [
      { id: 1, name: "Bilgisayar", description: "Dizüstü ve masaüstü" },
      { id: 2, name: "Telefon", description: null },
    ];

    it("returns array payloads directly and forwards AbortSignal", async () => {
      const controller = new AbortController();
      mockedGet.mockResolvedValueOnce({ data: categories });

      const result = await getCategories(controller.signal);

      expect(result).toEqual(categories);
      expect(mockedGet).toHaveBeenCalledWith("/categories", { signal: controller.signal });
    });

    it("normalizes paginated Page<Category> payloads via extractItems", async () => {
      const paged: Page<Category> = {
        content: categories,
        totalPages: 1,
        totalElements: 2,
        number: 0,
        size: 20,
        first: true,
        last: true,
        empty: false,
      };
      mockedGet.mockResolvedValueOnce({ data: paged });

      const result = await getCategories();

      expect(result).toEqual(categories);
    });
  });
});
