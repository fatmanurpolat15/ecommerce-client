export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  imageUrl: string | null;
  categoryName: string;
  active: boolean;
  availableQuantity: number;
}

export interface StockResponse {
  id: number | null;
  productId: number;
  availableQuantity: number;
  reservedQuantity: number;
}

export interface AddToCartRequest {
  productId: number;
  quantity: number;
}

export interface CartItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string | null;
  categoryName: string;
  currency: string;
  availableQuantity: number;
  active: boolean;
}

export interface CartResponse {
  items: Record<string, CartItem>;
  subtotal: number;
  totalPrice: number;
  currency: string;
  totalItemCount: number;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
}

export interface PriceRange {
  min: number | null;
  max: number | null;
}

export interface ProductQueryParams {
  q?: string;
  categoryIds?: number[];
  minPrice?: number | null;
  maxPrice?: number | null;
  page: number;
  size: number;
}

export type UserRole = "CUSTOMER" | "ADMIN";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  id: number;
  token: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface RefreshResponse {
  token: string;
}
