// API Types for MyAmministratore

export interface Session {
  sessionId: string;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
  revokedAt: string | null;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: string;
    username: string;
    role: string;
  };
  accessToken: string;
}

export interface RefreshResponse {
  accessToken: string;
}

export interface ErrorResponse {
  message: string;
}

// Users & Roles
export interface User {
  id: string;
  username: string;
  roleId: string;
  role: {
    id: string;
    name: string;
  };
}

export interface UserRequest {
  username: string;
  password: string;
  roleId: string;
}

export interface Role {
  id: string;
  name: string;
}

// Stations
export interface Station {
  id: string;
  name: string;
  categories?: Category[];
}

export interface StationRequest {
  name: string;
}

// Displays
export type DisplayView = "READY" | "PREPARING" | "HYBRID";

export interface Display {
  id: string;
  name: string;
  description: string | null;
  view: DisplayView;
  showAlert: boolean;
  autoScroll: boolean;
  zoom: number;
  alert: string | null;
  stationIds: string[];
}

export type DisplayRequest = Omit<Display, "id">;

// Categories
export interface Category {
  id: string;
  name: string;
  available: boolean;
  position: number;
  printerId?: string | null;
  image?: string | null;
  stationId?: string | null;
}

export interface CategoryWithFoods extends Category {
  foods: Food[];
}

// Foods
export interface Food {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  printerId?: string | null;
  available: boolean;
  separateTicket: boolean;
  category?: {
    id: string;
    name: string;
    available: boolean;
    position: number;
  };
  ingredients?: Ingredient[];
}

export interface FoodRequest {
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  printerId?: string | null;
  available: boolean;
  separateTicket?: boolean;
  ingredients?: { id: string }[];
}

// Ingredients
export interface Ingredient {
  id: string;
  name: string;
  surcharge: number;
}

// Orders
export type OrderStatus = "PENDING" | "CONFIRMED" | "COMPLETED" | "PICKED_UP" | "CANCELLED" | "PARTIAL";
export type PaymentMethod = "CASH" | "CARD";

export interface OrderListResponse {
  id: string;
  displayCode: string;
  ticketNumber?: number | null;
  table: string | null;
  customer: string | null;
  subTotal: string;
  total: string;
  discount: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderStationState {
  id: string;
  status: string;
  orderId: string;
  stationId: string;
  station?: { name: string };
}

export interface OrderDetailResponse {
  id: string;
  displayCode: string;
  table: string | null;
  customer: string | null;
  subTotal: string;
  total?: string;
  status: OrderStatus;
  paymentMethod?: PaymentMethod | null;
  discount?: number;
  surcharge?: number;
  ticketNumber?: number | null;
  confirmedAt?: string | null;
  completedAt?: string | null;
  user?: { username: string } | null;
  cashRegister?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt?: string;
  categorizedItems: CategorizedItems[];
  orderStationStates?: OrderStationState[];
}

export interface CategorizedItems {
  category: {
    id: string;
    name: string;
  };
  items: OrderItemDetailed[];
}

export interface OrderItemDetailed {
  id: string;
  quantity: number;
  notes?: string;
  unitPrice: number;
  unitSurcharge: number;
  total: number;
  food: FoodWithIngredients;
}

export interface FoodWithIngredients {
  id: string;
  name: string;
  description?: string;
  price: string;
  available: boolean;
  ingredients?: Ingredient[];
}

export interface PaginatedOrders {
  data: OrderListResponse[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
  };
}

// Printers
export interface Printer {
  id: string;
  name: string;
  ip?: string | null;
  port: number;
  description?: string | null;
  status: "ONLINE" | "OFFLINE" | "ERROR";
}

export interface PrinterRequest {
  name: string;
  ip?: string | null;
  port: number;
  description?: string;
  status?: "ONLINE" | "OFFLINE" | "ERROR";
}

// Cash Registers
export interface CashRegister {
  id: string;
  name: string;
  enabled: boolean;
  defaultPrinterId: string | null;
  defaultPrinter?: Printer;
}

export interface CashRegisterRequest {
  name: string;
  enabled: boolean;
  defaultPrinterId: string | null;
}

// API Keys
export type ApiKeyType = "PRINTER" | "WEBAPP" | "DISPLAY";
export type ApiKeyPrefix = "ms_pt_" | "ms_wb_" | "ms_ds_";

export interface ApiKey {
  id: string;
  lastDigits: string;
  type: ApiKeyType;
  prefix: ApiKeyPrefix;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}

export interface CreateApiKeyRequest {
  name: string;
  type: ApiKeyType;
}

export interface CreateApiKeyResponse {
  id: string;
  type: ApiKeyType;
  apiKey: string;
  createdAt: string;
}

// Banners
export type BannerType = "EVENT" | "SPONSOR" | "FOOD";

export interface Banner {
  id: string;
  label: string;
  type: BannerType;
  position: number;
  title?: string | null;
  description?: string | null;
  website?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  telephone?: string | null;
  color?: string;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  visibleFrom: Date | string;
  foodId?: string | null;
  image: string | null;
}

// Discount campaigns
export type DiscountType = "FIXED" | "PERCENT";

export interface DiscountCampaignRequest {
  name: string;
  description: string | null;
  validFrom: string | null;
  validTo: string | null;
  active: boolean;
}

// type and value can be set only on creation
export interface CreateDiscountCampaignRequest extends DiscountCampaignRequest {
  type: DiscountType;
  value: number;
  codesQuantity: number;
}

// Order Instructions
export interface OrderInstruction {
  id: string;
  text: string;
  position: number;
}

// API Endpoints
export const API_ENDPOINTS = {
  SETUP: {
    STATUS: "/v1/setup/status",
    CREATE: "/v1/setup",
  },
  SETTINGS: "/v1/settings",
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    REFRESH: "/auth/refresh",
    SESSIONS: "/auth/sessions",
    SESSION_BY_ID: (id: string) => `/auth/session/${id}`,
  },
  STATIONS: {
    ALL: "/v1/stations",
    BY_ID: (id: string) => `/v1/stations/${id}`,
  },
  DISPLAYS: {
    ALL: "/v1/displays",
    BY_ID: (id: string) => `/v1/displays/${id}`,
  },
  DISCOUNT_CAMPAIGNS: {
    ALL: "/v1/discount-campaigns",
    BY_ID: (id: string) => `/v1/discount-campaigns/${id}`,
    PRINT: (id: string) => `/v1/discount-campaigns/${id}/print`,
  },
  CATEGORIES: {
    ALL: "/v1/categories",
    ORDER: "/v1/categories/order",
    BY_ID: (id: string) => `/v1/categories/${id}`,
    IMAGE: (id: string) => `/v1/categories/${id}/image`,
    FOODS: (id: string) => `/v1/categories/${id}/foods`,
  },
  FOODS: {
    ALL: "/v1/foods",
    BY_ID: (id: string) => `/v1/foods/${id}`,
  },
  INGREDIENTS: {
    ALL: "/v1/ingredients",
    BY_ID: (id: string) => `/v1/ingredients/${id}`,
  },
  ORDERS: {
    ALL: "/v1/orders",
    BY_ID: (id: string) => `/v1/orders/${id}`,
    CONFIRM: (id: string) => `/v1/orders/${id}/confirm`,
  },
  PRINTERS: {
    ALL: "/v1/printers",
    BY_ID: (id: string) => `/v1/printers/${id}`,
  },
  CASH_REGISTERS: {
    ALL: "/v1/cash-registers",
    BY_ID: (id: string) => `/v1/cash-registers/${id}`,
  },
  USERS: {
    ALL: "/v1/users",
    BY_ID: (id: string) => `/v1/users/${id}`,
  },
  ROLES: {
    ALL: "/v1/roles",
    BY_ID: (id: string) => `/v1/roles/${id}`,
  },
  API_KEYS: {
    ALL: "/v1/api-keys",
    BY_ID: (id: string) => `/v1/api-keys/${id}`,
  },
  BANNERS: {
    ALL: "/v1/banners",
    BY_ID: (id: string) => `/v1/banners/${id}`,
    IMAGE: (id: string) => `/v1/banners/${id}/image`,
  },
  ORDER_INSTRUCTIONS: {
    ALL: "/v1/order-instructions",
    BY_ID: (id: string) => `/v1/order-instructions/${id}`,
  },
  REPORTS: {
    ALL: "/v1/reports",
    GENERAL_CLOSURE: "/v1/reports/general-closure",
  },
} as const;
