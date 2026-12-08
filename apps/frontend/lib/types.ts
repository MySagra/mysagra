import type * as S from "@mysagra/schemas";

/** JSON on the wire: Date fields of the schema types arrive as ISO strings. */
export type Wire<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Wire<U>[]
    : T extends object
      ? { [K in keyof T]: Wire<T[K]> }
      : T;

export type AppRole = "admin" | "maintainer" | "operator";

export type Food = Wire<S.FoodResponse>;
export type Category = Wire<S.CategoryResponse>;
export type Ingredient = Wire<S.IngredientResponse>;
export type Station = Wire<S.StationResponse>;
export type Printer = Wire<S.PrinterResponse>;
export type CashRegister = Wire<S.CashRegisterResponse>;
export type Display = Wire<S.DisplayResponse>;
export type Banner = Wire<S.BannerResponse>;
export type OrderInstruction = Wire<S.OrderInstructionResponse>;
export type DiscountCampaign = Wire<S.DiscountCampaignResponse>;
export type DiscountCampaignWithCodes = Wire<S.DiscountCampaignWithCodesResponse>;
export type User = Wire<S.UserResponse>;
export type Role = Wire<S.RoleResponse>;
export type ApiKey = Wire<S.ApiKeyResponse>;
export type CreatedApiKey = Wire<S.CreateApiKeyResponse>;
export type Order = Wire<Omit<S.OrderResponse, "orderItems">>;
export type OrderDetail = Wire<S.OrderDetailResponse>;
export type OrderStatus = S.OrderStatus;
export type Report = Wire<S.Report>;
export type SettingsData = S.SettingsData;

export interface SagraSettings {
  sagra: { name: string; receiptLogo: string | null };
  settings: S.SettingsData;
  updatedAt: string | null;
}

export interface Paginated<T> {
  data: T[];
  pagination: { currentPage: number; totalPages: number; totalItems: number };
}

export interface BackendSession {
  sessionId: string;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
  revokedAt: string | null;
}
