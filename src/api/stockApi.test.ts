import axios, { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StockResponse } from "../types/api";
import api from "./axiosInstance";
import { getStockByProductId } from "./stockApi";

vi.mock("./axiosInstance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./axiosInstance")>();
  return {
    ...actual,
    default: {
      get: vi.fn(),
    },
  };
});

function createAxiosStatusError(status: number, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {
      status,
      message,
      timestamp: "2026-12-03T00:00:00Z",
    },
  });
}

describe("getStockByProductId (EARS-09)", () => {
  const mockedGet = vi.mocked(api.get);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns stock payload on 200 and forwards AbortSignal", async () => {
    const stock: StockResponse = {
      id: 1,
      productId: 1,
      availableQuantity: 10,
      reservedQuantity: 2,
    };
    const controller = new AbortController();
    mockedGet.mockResolvedValueOnce({ data: stock });

    const result = await getStockByProductId(1, controller.signal);

    expect(result).toEqual(stock);
    expect(mockedGet).toHaveBeenCalledWith("/stocks/1", { signal: controller.signal });
  });

  it("maps 404 responses gracefully to zero-stock fallback", async () => {
    mockedGet.mockRejectedValueOnce(createAxiosStatusError(404, "Stock not found"));

    const result = await getStockByProductId(42);

    expect(result).toEqual({
      id: null,
      productId: 42,
      availableQuantity: 0,
      reservedQuantity: 0,
    });
  });

  it("re-throws non-404 HTTP errors such as 500", async () => {
    const serverError = createAxiosStatusError(500, "Internal Server Error");
    mockedGet.mockRejectedValueOnce(serverError);

    await expect(getStockByProductId(7)).rejects.toBe(serverError);
  });

  it("re-throws axios cancel errors and DOM AbortErrors without mapping to zero stock", async () => {
    const canceledError = new axios.CanceledError("canceled");
    mockedGet.mockRejectedValueOnce(canceledError);
    await expect(getStockByProductId(7)).rejects.toBe(canceledError);

    const abortError = new DOMException("The operation was aborted.", "AbortError");
    mockedGet.mockRejectedValueOnce(abortError);
    await expect(getStockByProductId(7)).rejects.toBe(abortError);

    const controller = new AbortController();
    controller.abort();
    const errorAfterAbort = createAxiosStatusError(404, "Aborted during response");
    mockedGet.mockRejectedValueOnce(errorAfterAbort);
    await expect(getStockByProductId(7, controller.signal)).rejects.toBe(errorAfterAbort);
  });
});
