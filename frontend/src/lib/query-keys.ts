import { keepPreviousData } from "@tanstack/react-query";

export const queryKeys = {
  dict: ["dict"] as const,
  me: ["auth", "me"] as const,
  mapPreference: (userId?: number) => ["auth", "preferences", "map", userId] as const,
  mapAnnotations: (userId?: number) => ["map-annotations", userId] as const,
  authBackground: ["appearance", "auth-background"] as const,
  flowerMaterials: ["catalog", "flower-materials"] as const,
  wrapColors: ["catalog", "wrap-colors"] as const,
  businessHours: ["catalog", "business-hours"] as const,
  stores: ["stores"] as const,
  products: (params: object) => ["products", params] as const,
  product: (id: number) => ["product", id] as const,
  hotProducts: ["hot-products"] as const,
  recommendations: (params: object) => ["recommendations", params] as const,
  cart: ["cart"] as const,
  addresses: ["addresses"] as const,
  favorites: ["favorites"] as const,
  myCoupons: ["coupons", "my"] as const,
  myCouponsAll: ["coupons", "my", "all"] as const,
  claimableCoupons: ["coupons", "claimable"] as const,
  announcements: ["announcements"] as const,
  orders: (params: object) => ["orders", params] as const,
  order: (id: number) => ["order", id] as const,
  fulfillments: (orderId: number) => ["fulfillments", "my", orderId] as const,
  payment: (orderId: number) => ["payment", orderId] as const,
  reviewsProduct: (productId: number, params: object) =>
    ["reviews", "product", productId, params] as const,
  reviewsMy: (params: object) => ["reviews", "my", params] as const,
  reviewsMyUnread: ["reviews", "my", "unread"] as const,
  staffOrders: (params: object) => ["staff", "orders", params] as const,
  staffOrder: (id: number) => ["staff", "order", id] as const,
  staffFulfillments: (orderId: number) => ["staff", "fulfillments", orderId] as const,
  staffCouponOptions: ["staff", "coupons", "options"] as const,
  staffCouponQuantityLimit: ["staff", "coupons", "quantity-limit"] as const,
  staffCouponDistributions: ["staff", "coupon-distributions"] as const,
  staffCouponCustomers: (keyword?: string) =>
    ["staff", "coupons", "customers", keyword ?? ""] as const,
  staffOrderCoupons: (orderId: number) => ["staff", "orders", orderId, "coupons"] as const,
  staffInsightsOverview: (start = "", end = "") =>
    ["staff", "insights", "overview", start, end] as const,
  staffInsightCustomers: (params: object) =>
    ["staff", "insights", "customers", params] as const,
  staffInsightCustomer: (userId: number, start = "", end = "") =>
    ["staff", "insights", "customer", userId, start, end] as const,
  staffProducts: (params: object) => ["staff", "products", params] as const,
  staffProduct: (id: number) => ["staff", "product", id] as const,
  staffInventory: (params: object) => ["staff", "inventory", params] as const,
  staffFlowerMaterials: ["staff", "catalog", "flower-materials"] as const,
  staffWrapColors: ["staff", "catalog", "wrap-colors"] as const,
  serviceConversation: (userId?: number) => ["service", "conversation", userId] as const,
  serviceUnread: ["service", "unread"] as const,
  staffServiceConversationRoot: ["staff", "service", "conversations"] as const,
  staffServiceConversations: (keyword?: string) =>
    ["staff", "service", "conversations", keyword ?? ""] as const,
  staffServiceConversation: (id: number) =>
    ["staff", "service", "conversation", id] as const,
  staffServiceConversationView: (id: number) =>
    ["staff", "service", "conversation", id, "view"] as const,
  adminOverview: (start = "", end = "") =>
    ["admin", "overview", start, end] as const,
  adminSalesTrend: (days: number, start = "", end = "") =>
    ["admin", "sales-trend", days, start, end] as const,
  adminCategorySales: (start = "", end = "") =>
    ["admin", "category-sales", start, end] as const,
  adminOrderStatus: (start = "", end = "") =>
    ["admin", "order-status", start, end] as const,
  adminTopProducts: (start = "", end = "") =>
    ["admin", "top-products", start, end] as const,
  adminStaffCompletions: (start = "", end = "") =>
    ["admin", "staff-completions", start, end] as const,
  adminProducts: (params: object) => ["admin", "products", params] as const,
  adminProduct: (id: number) => ["admin", "product", id] as const,
  adminCoupons: ["admin", "coupons"] as const,
  adminCouponStats: ["admin", "coupons", "stats"] as const,
  adminCouponFestivals: ["admin", "coupon-festivals"] as const,
  adminAnnouncements: ["admin", "announcements"] as const,
  adminFlowerMaterials: ["admin", "catalog", "flower-materials"] as const,
  adminWrapColors: ["admin", "catalog", "wrap-colors"] as const,
  adminBusinessHours: ["admin", "catalog", "business-hours"] as const,
  adminStores: ["admin", "stores"] as const,
  adminUsers: (params: object) => ["admin", "users", params] as const,
  adminUser: (id: number) => ["admin", "user", id] as const,
  adminReviews: (params: object) => ["admin", "reviews", params] as const,
  adminTags: ["admin", "tags"] as const,
  adminMetrics: ["admin", "metrics"] as const,
  adminMetricDistribution: ["admin", "metrics", "distribution"] as const,
  adminOrderSettings: ["admin", "order-settings"] as const,
  adminLogs: (params: object) => ["admin", "logs", params] as const,
  adminRecommendationWeights: ["admin", "recommendation-weights"] as const,
  adminRecommendationSceneWeights: ["admin", "recommendation-scene-weights"] as const,
  adminRecommendationLogs: (params: object) =>
    ["admin", "recommendation-logs", params] as const,
  adminRecommendationEvaluation: ["admin", "recommendation-evaluation"] as const,
  adminRecommendationStats: ["admin", "recommendation-stats"] as const,
  adminAiHealth: ["admin", "ai", "health"] as const,
  adminAiMetrics: (days: number) => ["admin", "ai", "metrics", days] as const,
  adminAiCalls: (params: object) => ["admin", "ai", "calls", params] as const,
  aiConversations: ["ai", "conversations"] as const,
  aiConversation: (id: number) => ["ai", "conversations", id] as const,
  staffAiConversations: ["staff", "ai", "conversations"] as const,
  staffAiConversation: (id: number) => ["staff", "ai", "conversations", id] as const,
  merchantAiConversations: ["admin", "ai", "merchant", "conversations"] as const,
  merchantAiConversation: (id: number) =>
    ["admin", "ai", "merchant", "conversations", id] as const,
  aiPromptTags: ["ai", "prompt-tags"] as const,
  staffAiPromptTags: ["staff", "ai", "prompt-tags"] as const,
  merchantAiPromptTags: ["admin", "ai", "prompt-tags", "MERCHANT"] as const,
  adminAiPromptTags: (assistantScope: string) =>
    ["admin", "ai", "prompt-tags", assistantScope] as const,
  adminAiKnowledge: (params: object) => ["admin", "ai", "knowledge", params] as const,
};

export const queryPolicy = {
  dict: { staleTime: 30 * 60 * 1000 },
  products: { staleTime: 60 * 1000 },
  cart: { staleTime: 30 * 1000 },
  orders: { staleTime: 30 * 1000 },
  stats: {
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    placeholderData: keepPreviousData,
  },
  recommendations: { staleTime: 5 * 60 * 1000 },
};
