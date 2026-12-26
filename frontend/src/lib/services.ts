import { api, ApiError } from "./api-client";
import { AI_ASSISTANT_LABELS } from "./ui-copy";
import { getToken } from "./storage";
import { getClientSessionId, resetClientSessionId } from "./session-id";
import type {
  AiCallLogQuery,
  AiCallLogVO,
  AiChatHandlers,
  AiChatRequest,
  AiMerchantChatHandlers,
  MerchantProductDraft,
  AiCareGuideRequest,
  AiCareGuideVO,
  AiConversation,
  AiConversationDetail,
  AiHealthVO,
  AiKnowledgeDocument,
  AiMetricsVO,
  AiPromptTag,
  AiPromptTagBulkRequest,
  AiPromptTagBundle,
  AiPromptTagGenerateRequest,
  AiPromptTagGenerateResult,
  AiPromptTagRequest,
  AiPromptTagScope,
  AiReindexVO,
  AiStatusVO,
  AiWeightAdviceApplyRequest,
  AiWeightAdviceRequest,
  AiWeightAdviceVO,
  KnowledgeDocumentRequest,
  RecommendationAdviceHistoryVO,
} from "@/types/api";
import type {
  ActivityEventRequest,
  ActivityHeartbeatRequest,
  ActivityHeartbeatVO,
  AddressSaveRequest,
  AddressVO,
  AdminReviewQuery,
  AdminUserCreateRequest,
  AdminUserQuery,
  AdminUserUpdateRequest,
  AfterSaleHandleRequest,
  AfterSaleRequest,
  AuthBackgroundRequest,
  AuthBackgroundVO,
  BusinessHourBatchRequest,
  BusinessHourVO,
  StoreSaveRequest,
  StoreVO,
  CancelOrderRequest,
  CartAddRequest,
  CartItemVO,
  CartUpdateRequest,
  CategorySalesVO,
  AnnouncementRequest,
  AnnouncementVO,
  ChangePasswordRequest,
  CouponDistributionSaveRequest,
  CouponDistributionVO,
  CouponFestivalSaveRequest,
  CouponFestivalVO,
  CouponIssueRequest,
  CouponQuantityLimitVO,
  CouponSaveRequest,
  CouponStatsVO,
  CouponStatus,
  CouponVO,
  CreateOrderRequest,
  CustomerCouponVO,
  CustomerInsightDetailVO,
  CustomerInsightVO,
  DictOptions,
  EmailCodeLoginRequest,
  EmailCodeRequest,
  FeedbackCreateRequest,
  FeedbackVO,
  AdminFeedbackQuery,
  FileUploadVO,
  FlowerMaterialSaveRequest,
  FlowerMaterialVO,
  FulfillmentRequest,
  FulfillmentVO,
  ImageCategory,
  InsightsCustomerQuery,
  InsightsOverviewVO,
  InsightsQuery,
  InventoryQuery,
  InventoryRecord,
  LoginRequest,
  LoginResponse,
  MapAnnotationSaveRequest,
  MapAnnotationVO,
  MapPreference,
  OperationLog,
  OperationLogQuery,
  OrderQuery,
  OrderStatusVO,
  OrderVO,
  OverviewStatsVO,
  PageResult,
  PaymentVO,
  ProductQuery,
  ProductSaveRequest,
  ProductStatus,
  ProductVO,
  QuickRefundRequest,
  RecommendationEvaluationVO,
  RecommendationLogQuery,
  RecommendationLogVO,
  RetentionArchiveVO,
  RetentionAutoTablesRequest,
  RetentionDaysRequest,
  RetentionEnabledRequest,
  RetentionOverviewVO,
  RetentionPreviewVO,
  RetentionRunRequest,
  RetentionRunVO,
  RecommendationQueryParams,
  RecommendationResponse,
  RecommendationSceneWeightVO,
  RecommendationSceneWeightsRequest,
  RecommendationStatsVO,
  RecommendationWeightRequest,
  RecommendationWeightsVO,
  RegisterRequest,
  ResetPasswordRequest,
  ReviewCreateRequest,
  ReviewPageQuery,
  ThemePreference,
  ThemePreferenceRequest,
  ReviewReplyRequest,
  ReviewStatus,
  MetricConfig,
  MetricDistribution,
  OrderSettingVO,
  TagOptionVO,
  TagOverview,
  TagType,
  ReviewVO,
  SalesTrendVO,
  ServiceContextRequest,
  ServiceConversation,
  ServiceConversationDetail,
  ServiceMessageRequest,
  StaffCompletionVO,
  StaffMenuConfigRequest,
  StaffMenuTemplateSaveRequest,
  StaffMenuTemplateVO,
  StaffMenuActivityQuery,
  StaffMenuUserVO,
  StaffMenuVO,
  StaffOrderQuery,
  StockAdjustRequest,
  TopProductVO,
  UpdateProfileRequest,
  UserVO,
  WrapColorSaveRequest,
  WrapColorVO,
} from "@/types/api";

export const appearanceService = {
  authBackground: () => api.get<AuthBackgroundVO>("/public/appearance/auth-background"),
  updateAuthBackground: (body: AuthBackgroundRequest) =>
    api.put<AuthBackgroundVO>("/admin/appearance/auth-background", body),
};

export const authService = {
  login: (body: LoginRequest) =>
    api.post<LoginResponse>("/common/auth/login", body, { skipAuthRedirect: true }),
  loginByEmail: (body: EmailCodeLoginRequest) =>
    api.post<LoginResponse>("/common/auth/login/email", body, { skipAuthRedirect: true }),
  sendEmailCode: (body: EmailCodeRequest) =>
    api.post<void>("/common/auth/email-code", body, { skipAuthRedirect: true }),
  register: (body: RegisterRequest) =>
    api.post<LoginResponse>("/common/auth/register", body, { skipAuthRedirect: true }),
  logout: () => api.post<void>("/common/auth/logout", undefined, { skipAuthRedirect: true }),
  me: () => api.get<UserVO>("/common/auth/me", { skipAuthRedirect: true }),
  updateProfile: (body: UpdateProfileRequest) => api.put<UserVO>("/common/auth/me", body),
  changePassword: (body: ChangePasswordRequest) => api.put<void>("/common/auth/password", body),
};

export const fileService = {
  uploadImage: (file: File, category: ImageCategory) => {
    const form = new FormData();
    form.append("file", file);
    form.append("category", category);
    return api.post<FileUploadVO>("/common/files/images", form, { timeout: 30_000 });
  },
};

export const catalogService = {
  flowerMaterials: () => api.get<FlowerMaterialVO[]>("/public/catalog/flower-materials"),
  wrapColors: () => api.get<WrapColorVO[]>("/public/catalog/wrap-colors"),
  businessHours: () => api.get<BusinessHourVO[]>("/public/catalog/business-hours"),
};

export const storeService = {
  list: () => api.get<StoreVO[]>("/public/stores"),
};

export const mapAnnotationService = {
  list: () => api.get<MapAnnotationVO[]>("/common/map-annotations"),
  create: (body: MapAnnotationSaveRequest) =>
    api.post<MapAnnotationVO>("/common/map-annotations", body),
  remove: (id: number) => api.delete<void>(`/common/map-annotations/${id}`),
};

export const dictService = {
  options: () => api.get<DictOptions>("/public/dict/options"),
};

export const preferenceService = {
  get: () => api.get<ThemePreference | null>("/common/preferences"),
  save: (body: ThemePreferenceRequest) =>
    api.put<ThemePreference>("/common/preferences", body),
  getMap: () => api.get<MapPreference>("/common/preferences/map"),
  saveMap: (body: MapPreference) =>
    api.put<MapPreference>("/common/preferences/map", body),
};

export const productService = {
  list: (query: ProductQuery, signal?: AbortSignal) =>
    api.get<PageResult<ProductVO>>("/public/products", { query, signal }),
  hot: () => api.get<ProductVO[]>("/public/products/hot"),
  detail: (id: number) => api.get<ProductVO>(`/public/products/${id}`),
};

export const cartService = {
  list: () => api.get<CartItemVO[]>("/customer/cart"),
  add: (body: CartAddRequest) => api.post<CartItemVO>("/customer/cart/items", body),
  update: (id: number, body: CartUpdateRequest) =>
    api.put<CartItemVO>(`/customer/cart/items/${id}`, body),
  remove: (id: number) => api.delete<void>(`/customer/cart/items/${id}`),
  clear: () => api.delete<void>("/customer/cart"),
};

export const addressService = {
  list: () => api.get<AddressVO[]>("/customer/addresses"),
  detail: (id: number) => api.get<AddressVO>(`/customer/addresses/${id}`),
  create: (body: AddressSaveRequest) => api.post<AddressVO>("/customer/addresses", body),
  update: (id: number, body: AddressSaveRequest) =>
    api.put<AddressVO>(`/customer/addresses/${id}`, body),
  setDefault: (id: number) => api.put<AddressVO>(`/customer/addresses/${id}/default`, undefined),
  remove: (id: number) => api.delete<void>(`/customer/addresses/${id}`),
};

export const favoriteService = {
  list: () => api.get<ProductVO[]>("/customer/favorites"),
  add: (productId: number) => api.post<void>(`/customer/favorites/${productId}`),
  remove: (productId: number) => api.delete<void>(`/customer/favorites/${productId}`),
};

export const couponService = {
  my: () => api.get<CustomerCouponVO[]>("/customer/coupons/my"),
  myAll: () => api.get<CustomerCouponVO[]>("/customer/coupons/my/all"),
  claimable: () => api.get<CustomerCouponVO[]>("/customer/coupons/claimable"),
  claim: (id: number) => api.post<CustomerCouponVO>(`/customer/coupons/${id}/claim`, undefined),
  claimAll: () => api.post<CustomerCouponVO[]>("/customer/coupons/claim-all", undefined),
};

export const announcementService = {
  list: () => api.get<AnnouncementVO[]>("/public/announcements"),
  view: (id: number) => api.post<number>(`/public/announcements/${id}/view`, undefined),
};

export const feedbackService = {
  submit: (body: FeedbackCreateRequest) => api.post<FeedbackVO>("/customer/feedback", body),
};

export const activityService = {
  heartbeat: (body: ActivityHeartbeatRequest) =>
    api.post<ActivityHeartbeatVO>("/customer/activity/heartbeat", body),
  event: (body: ActivityEventRequest) =>
    api.post<void>("/customer/activity/events", body),
  end: (sessionKey?: string) =>
    api.post<void>("/customer/activity/end", { sessionKey }),
};

export const orderService = {
  create: (body: CreateOrderRequest) => api.post<OrderVO>("/customer/orders", body),
  list: (query: OrderQuery) => api.get<PageResult<OrderVO>>("/customer/orders", { query }),
  detail: (id: number) => api.get<OrderVO>(`/customer/orders/${id}`),
  cancel: (id: number, body?: CancelOrderRequest) =>
    api.post<OrderVO>(`/customer/orders/${id}/cancel`, body ?? {}),
  quickRefund: (id: number, body?: QuickRefundRequest) =>
    api.post<OrderVO>(`/customer/orders/${id}/quick-refund`, body ?? {}),
  afterSale: (id: number, body: AfterSaleRequest) =>
    api.post<OrderVO>(`/customer/orders/${id}/after-sale`, body),
  fulfillments: (id: number) => api.get<FulfillmentVO[]>(`/customer/orders/${id}/fulfillments`),
};

export const paymentService = {
  create: (orderId: number) => api.post<PaymentVO>(`/customer/payments/orders/${orderId}`, undefined),
  mockCallback: (paymentNo: string) =>
    api.post<PaymentVO>(`/customer/payments/${paymentNo}/mock-callback`, undefined),
  byOrder: (orderId: number) => api.get<PaymentVO | undefined>(`/customer/payments/orders/${orderId}`),
};

export const reviewService = {
  create: (body: ReviewCreateRequest) => api.post<ReviewVO>("/customer/reviews", body),
  productReviews: (productId: number, query: ReviewPageQuery) =>
    api.get<PageResult<ReviewVO>>(`/public/reviews/products/${productId}`, { query }),
  myReviews: (query: ReviewPageQuery) =>
    api.get<PageResult<ReviewVO>>("/customer/reviews/my", { query }),
  myUnread: () => api.get<number>("/customer/reviews/my/unread"),
  markMyRepliesRead: () => api.put<void>("/customer/reviews/my/read", undefined),
};

export const recommendationService = {
  get: (params: RecommendationQueryParams) =>
    api.get<RecommendationResponse>("/public/recommendations", { query: { ...params } }),
};

export const staffService = {
  menus: () => api.get<StaffMenuVO[]>("/staff/menus"),
  orders: (query: StaffOrderQuery) =>
    api.get<PageResult<OrderVO>>("/staff/orders", { query }),
  order: (id: number) => api.get<OrderVO>(`/staff/orders/${id}`),
  products: (query: ProductQuery) =>
    api.get<PageResult<ProductVO>>("/staff/products", { query }),
  product: (id: number) => api.get<ProductVO>(`/staff/products/${id}`),
  createProduct: (body: ProductSaveRequest) =>
    api.post<ProductVO>("/staff/products", body),
  updateProduct: (id: number, body: ProductSaveRequest) =>
    api.put<ProductVO>(`/staff/products/${id}`, body),
  setProductStatus: (id: number, status: ProductStatus) =>
    api.put<ProductVO>(`/staff/products/${id}/status`, undefined, { query: { status } }),
  deleteProduct: (id: number) => api.delete<void>(`/staff/products/${id}`),
  tagOverview: () => api.get<TagOverview>("/staff/tags"),
  createTag: (type: TagType, name: string) =>
    api.post<TagOptionVO>("/staff/tags", { type, name }),
  renameTag: (id: number, name: string) =>
    api.put<TagOptionVO>(`/staff/tags/${id}`, { name }),
  deleteTag: (id: number) => api.delete<void>(`/staff/tags/${id}`),
  updateTagMaxCount: (type: TagType, maxCount: number) =>
    api.put<{ maxCount: number }>("/staff/tags/max-count", { type, maxCount }),
  updateTagHomeDisplay: (
    type: TagType,
    items: Array<{ id: number; visible: boolean }>,
  ) => api.put<void>("/staff/tags/home-display", { type, items }),
  metricConfig: () => api.get<MetricConfig>("/staff/metrics"),
  metricDistribution: () => api.get<MetricDistribution>("/staff/metrics/distribution"),
  updateMetricConfig: (body: Omit<MetricConfig, "updatedAt">) =>
    api.put<MetricConfig>("/staff/metrics", body),
  accept: (id: number) => api.post<FulfillmentVO[]>(`/staff/orders/${id}/accept`, undefined),
  advance: (id: number, body: FulfillmentRequest) =>
    api.post<FulfillmentVO[]>(`/staff/orders/${id}/fulfillment`, body),
  cancel: (id: number, body?: CancelOrderRequest) =>
    api.post<OrderVO>(`/staff/orders/${id}/cancel`, body ?? {}),
  quickRefund: (id: number, body?: QuickRefundRequest) =>
    api.post<OrderVO>(`/staff/orders/${id}/quick-refund`, body ?? {}),
  afterSale: (id: number, body: AfterSaleHandleRequest) =>
    api.post<OrderVO>(`/staff/orders/${id}/after-sale`, body),
  fulfillments: (id: number) => api.get<FulfillmentVO[]>(`/staff/orders/${id}/fulfillments`),
  couponOptions: () => api.get<CouponVO[]>("/staff/coupons/options"),
  couponQuantityLimit: () =>
    api.get<CouponQuantityLimitVO>("/staff/coupons/quantity-limit"),
  orderCoupons: (id: number) =>
    api.get<CustomerCouponVO[]>(`/staff/orders/${id}/coupons`),
  issueCoupon: (id: number, body: CouponIssueRequest) =>
    api.post<CustomerCouponVO[]>(`/staff/orders/${id}/coupons`, body),
  couponDistributions: () =>
    api.get<CouponDistributionVO[]>("/staff/coupons/distributions"),
  createCouponDistribution: (body: CouponDistributionSaveRequest) =>
    api.post<CouponDistributionVO>("/staff/coupons/distributions", body),
  deleteCouponDistribution: (id: number) =>
    api.delete<void>(`/staff/coupons/distributions/${id}`),
  couponCustomers: (keyword?: string) =>
    api.get<UserVO[]>("/staff/coupons/customers", {
      query: keyword ? { keyword } : undefined,
    }),
  insightsOverview: (query: InsightsQuery) =>
    api.get<InsightsOverviewVO>("/staff/insights", { query }),
  insightCustomers: (query: InsightsCustomerQuery) =>
    api.get<PageResult<CustomerInsightVO>>("/staff/insights/customers", { query }),
  insightCustomer: (userId: number, query: InsightsQuery) =>
    api.get<CustomerInsightDetailVO>(`/staff/insights/customers/${userId}`, { query }),
  adjustStock: (productId: number, body: StockAdjustRequest) =>
    api.post<InventoryRecord>(`/staff/products/${productId}/stock`, body),
  inventory: (query: InventoryQuery) =>
    api.get<PageResult<InventoryRecord>>("/staff/inventory", { query }),
  flowerMaterials: () => api.get<FlowerMaterialVO[]>("/staff/catalog/flower-materials"),
  createFlowerMaterial: (body: FlowerMaterialSaveRequest) =>
    api.post<FlowerMaterialVO>("/staff/catalog/flower-materials", body),
  updateFlowerMaterial: (id: number, body: FlowerMaterialSaveRequest) =>
    api.put<FlowerMaterialVO>(`/staff/catalog/flower-materials/${id}`, body),
  deleteFlowerMaterial: (id: number) =>
    api.delete<void>(`/staff/catalog/flower-materials/${id}`),
  wrapColors: () => api.get<WrapColorVO[]>("/staff/catalog/wrap-colors"),
  createWrapColor: (body: WrapColorSaveRequest) =>
    api.post<WrapColorVO>("/staff/catalog/wrap-colors", body),
  updateWrapColor: (id: number, body: WrapColorSaveRequest) =>
    api.put<WrapColorVO>(`/staff/catalog/wrap-colors/${id}`, body),
  deleteWrapColor: (id: number) =>
    api.delete<void>(`/staff/catalog/wrap-colors/${id}`),
};

export const customerService = {
  conversation: () => api.get<ServiceConversationDetail>("/customer/service/conversation"),
  unread: () => api.get<number>("/customer/service/unread"),
  sendContext: (body: ServiceContextRequest) =>
    api.post<ServiceConversationDetail>("/customer/service/context", body),
  sendMessage: (body: ServiceMessageRequest) =>
    api.post<ServiceConversationDetail>("/customer/service/messages", body),
  clearConversation: () =>
    api.delete<ServiceConversationDetail>("/customer/service/conversation"),
};

export const staffCustomerService = {
  conversations: (keyword?: string) =>
    api.get<ServiceConversation[]>("/staff/service/conversations", {
      query: keyword ? { keyword } : undefined,
    }),
  conversation: (id: number) =>
    api.get<ServiceConversationDetail>(`/staff/service/conversations/${id}`),
  view: (id: number) =>
    api.get<ServiceConversationDetail>(`/staff/service/conversations/${id}/view`),
  lock: (id: number) =>
    api.post<ServiceConversationDetail>(`/staff/service/conversations/${id}/lock`, undefined),
  takeover: (id: number) =>
    api.post<ServiceConversationDetail>(
      `/staff/service/conversations/${id}/takeover`,
      undefined,
    ),
  heartbeat: (id: number) =>
    api.post<ServiceConversationDetail>(`/staff/service/conversations/${id}/heartbeat`, undefined),
  unlock: (id: number) =>
    api.delete<void>(`/staff/service/conversations/${id}/lock`),
  sendMessage: (id: number, body: ServiceMessageRequest) =>
    api.post<ServiceConversationDetail>(
      `/staff/service/conversations/${id}/messages`,
      body,
    ),
};

export const adminService = {
  feedback: (query: AdminFeedbackQuery) =>
    api.get<PageResult<FeedbackVO>>("/admin/feedback", { query }),
  updateFeedbackStatus: (id: number, status: "PENDING" | "HANDLED") =>
    api.put<FeedbackVO>(`/admin/feedback/${id}/status`, { status }),
  deleteFeedback: (id: number) => api.delete<void>(`/admin/feedback/${id}`),
  users: (query: AdminUserQuery) =>
    api.get<PageResult<UserVO>>("/admin/users", { query }),
  user: (id: number) => api.get<UserVO>(`/admin/users/${id}`),
  createUser: (body: AdminUserCreateRequest) => api.post<UserVO>("/admin/users", body),
  updateUser: (id: number, body: AdminUserUpdateRequest) =>
    api.put<UserVO>(`/admin/users/${id}`, body),
  resetPassword: (id: number, body: ResetPasswordRequest) =>
    api.put<void>(`/admin/users/${id}/password`, body),
  staffMenus: () => api.get<StaffMenuUserVO[]>("/admin/staff-menus"),
  staffMenu: (userId: number) =>
    api.get<StaffMenuUserVO>(`/admin/staff-menus/${userId}`),
  saveStaffMenu: (userId: number, body: StaffMenuConfigRequest) =>
    api.put<StaffMenuUserVO>(`/admin/staff-menus/${userId}`, body),
  staffMenuActivity: (query: StaffMenuActivityQuery) =>
    api.get<PageResult<OperationLog>>("/admin/staff-menus/activity", { query }),
  staffMenuTemplates: () =>
    api.get<StaffMenuTemplateVO[]>("/admin/staff-menu-templates"),
  createStaffMenuTemplate: (body: StaffMenuTemplateSaveRequest) =>
    api.post<StaffMenuTemplateVO>("/admin/staff-menu-templates", body),
  updateStaffMenuTemplate: (id: number, body: StaffMenuTemplateSaveRequest) =>
    api.put<StaffMenuTemplateVO>(`/admin/staff-menu-templates/${id}`, body),
  deleteStaffMenuTemplate: (id: number) =>
    api.delete<void>(`/admin/staff-menu-templates/${id}`),

  products: (query: ProductQuery) =>
    api.get<PageResult<ProductVO>>("/admin/products", { query }),
  product: (id: number) => api.get<ProductVO>(`/admin/products/${id}`),
  createProduct: (body: ProductSaveRequest) =>
    api.post<ProductVO>("/admin/products", body),
  updateProduct: (id: number, body: ProductSaveRequest) =>
    api.put<ProductVO>(`/admin/products/${id}`, body),
  setProductStatus: (id: number, status: ProductStatus) =>
    api.put<ProductVO>(`/admin/products/${id}/status`, undefined, { query: { status } }),
  flowerMaterials: () => api.get<FlowerMaterialVO[]>("/admin/catalog/flower-materials"),
  createFlowerMaterial: (body: FlowerMaterialSaveRequest) =>
    api.post<FlowerMaterialVO>("/admin/catalog/flower-materials", body),
  updateFlowerMaterial: (id: number, body: FlowerMaterialSaveRequest) =>
    api.put<FlowerMaterialVO>(`/admin/catalog/flower-materials/${id}`, body),
  deleteFlowerMaterial: (id: number) =>
    api.delete<void>(`/admin/catalog/flower-materials/${id}`),
  wrapColors: () => api.get<WrapColorVO[]>("/admin/catalog/wrap-colors"),
  createWrapColor: (body: WrapColorSaveRequest) =>
    api.post<WrapColorVO>("/admin/catalog/wrap-colors", body),
  updateWrapColor: (id: number, body: WrapColorSaveRequest) =>
    api.put<WrapColorVO>(`/admin/catalog/wrap-colors/${id}`, body),
  deleteWrapColor: (id: number) => api.delete<void>(`/admin/catalog/wrap-colors/${id}`),
  businessHours: () => api.get<BusinessHourVO[]>("/admin/catalog/business-hours"),
  saveBusinessHours: (body: BusinessHourBatchRequest) =>
    api.put<BusinessHourVO[]>("/admin/catalog/business-hours", body),

  stores: () => api.get<StoreVO[]>("/admin/stores"),
  store: (id: number) => api.get<StoreVO>(`/admin/stores/${id}`),
  createStore: (body: StoreSaveRequest) => api.post<StoreVO>("/admin/stores", body),
  updateStore: (id: number, body: StoreSaveRequest) =>
    api.put<StoreVO>(`/admin/stores/${id}`, body),
  deleteStore: (id: number) => api.delete<void>(`/admin/stores/${id}`),
  deleteProduct: (id: number) => api.delete<void>(`/admin/products/${id}`),

  reviews: (query: AdminReviewQuery) =>
    api.get<PageResult<ReviewVO>>("/admin/reviews", { query }),
  setReviewStatus: (id: number, status: ReviewStatus) =>
    api.put<ReviewVO>(`/admin/reviews/${id}/status`, undefined, { query: { status } }),
  replyReview: (id: number, body: ReviewReplyRequest) =>
    api.put<ReviewVO>(`/admin/reviews/${id}/reply`, body),

  logs: (query: OperationLogQuery) =>
    api.get<PageResult<OperationLog>>("/admin/operation-logs", { query }),
  retention: () => api.get<RetentionOverviewVO>("/admin/maintenance/retention"),
  retentionPreview: (table: string, before: string) =>
    api.get<RetentionPreviewVO>("/admin/maintenance/retention/preview", {
      query: { table, before },
    }),
  runRetention: (body: RetentionRunRequest) =>
    api.post<RetentionRunVO>("/admin/maintenance/retention/run", body),
  updateRetentionSchedule: (schedule: string) =>
    api.put<RetentionOverviewVO>("/admin/maintenance/retention/schedule", { schedule }),
  updateRetentionDays: (days: Record<string, number>) =>
    api.put<RetentionOverviewVO>("/admin/maintenance/retention/days", {
      days,
    } satisfies RetentionDaysRequest),
  updateRetentionAutoTables: (tables: string[]) =>
    api.put<RetentionOverviewVO>("/admin/maintenance/retention/auto-tables", {
      tables,
    } satisfies RetentionAutoTablesRequest),
  updateRetentionEnabled: (enabled: boolean) =>
    api.put<RetentionOverviewVO>("/admin/maintenance/retention/enabled", {
      enabled,
    } satisfies RetentionEnabledRequest),
  retentionArchives: () =>
    api.get<RetentionArchiveVO[]>("/admin/maintenance/archives"),

  weights: () => api.get<RecommendationWeightsVO>("/admin/recommendations/weights"),
  saveWeights: (body: RecommendationWeightRequest) =>
    api.put<RecommendationWeightsVO>("/admin/recommendations/weights", body),
  sceneWeights: () =>
    api.get<RecommendationSceneWeightVO[]>("/admin/recommendations/scene-weights"),
  saveSceneWeights: (body: RecommendationSceneWeightsRequest) =>
    api.put<RecommendationSceneWeightVO[]>("/admin/recommendations/scene-weights", body),
  recommendationLogs: (query: RecommendationLogQuery) =>
    api.get<PageResult<RecommendationLogVO>>("/admin/recommendations/logs", { query }),
  evaluation: () =>
    api.get<RecommendationEvaluationVO>("/admin/recommendations/evaluation"),
  recommendationStats: () =>
    api.get<RecommendationStatsVO>("/admin/recommendations/stats"),

  metricConfig: () => api.get<MetricConfig>("/admin/metrics"),
  metricDistribution: () => api.get<MetricDistribution>("/admin/metrics/distribution"),
  updateMetricConfig: (body: Omit<MetricConfig, "updatedAt">) =>
    api.put<MetricConfig>("/admin/metrics", body),

  orderSettings: () => api.get<OrderSettingVO>("/admin/order-settings"),
  updateOrderSettings: (paymentTimeoutMinutes: number) =>
    api.put<OrderSettingVO>("/admin/order-settings", { paymentTimeoutMinutes }),

  coupons: () => api.get<CouponVO[]>("/admin/coupons"),
  createCoupon: (body: CouponSaveRequest) => api.post<CouponVO>("/admin/coupons", body),
  updateCoupon: (id: number, body: CouponSaveRequest) =>
    api.put<CouponVO>(`/admin/coupons/${id}`, body),
  setCouponStatus: (id: number, status: CouponStatus) =>
    api.put<CouponVO>(`/admin/coupons/${id}/status`, undefined, { query: { status } }),
  couponStats: () => api.get<CouponStatsVO>("/admin/coupons/stats"),
  couponFestivals: () => api.get<CouponFestivalVO[]>("/admin/coupons/festivals"),
  createCouponFestival: (body: CouponFestivalSaveRequest) =>
    api.post<CouponFestivalVO>("/admin/coupons/festivals", body),
  updateCouponFestival: (id: number, body: CouponFestivalSaveRequest) =>
    api.put<CouponFestivalVO>(`/admin/coupons/festivals/${id}`, body),
  deleteCouponFestival: (id: number) =>
    api.delete<void>(`/admin/coupons/festivals/${id}`),

  announcements: () => api.get<AnnouncementVO[]>("/admin/announcements"),
  createAnnouncement: (body: AnnouncementRequest) =>
    api.post<AnnouncementVO>("/admin/announcements", body),
  updateAnnouncement: (id: number, body: AnnouncementRequest) =>
    api.put<AnnouncementVO>(`/admin/announcements/${id}`, body),
  deleteAnnouncement: (id: number) =>
    api.delete<void>(`/admin/announcements/${id}`),

  tagOverview: () => api.get<TagOverview>("/admin/tags"),
  createTag: (type: TagType, name: string) =>
    api.post<TagOptionVO>("/admin/tags", { type, name }),
  renameTag: (id: number, name: string) =>
    api.put<TagOptionVO>(`/admin/tags/${id}`, { name }),
  deleteTag: (id: number) => api.delete<void>(`/admin/tags/${id}`),
  updateTagMaxCount: (type: TagType, maxCount: number) =>
    api.put<{ maxCount: number }>("/admin/tags/max-count", { type, maxCount }),
  updateTagHomeDisplay: (
    type: TagType,
    items: Array<{ id: number; visible: boolean }>,
  ) => api.put<void>("/admin/tags/home-display", { type, items }),

  overview: (start?: string, end?: string) =>
    api.get<OverviewStatsVO>("/admin/stats/overview", { query: { start, end } }),
  salesTrend: (days: number, start?: string, end?: string) =>
    api.get<SalesTrendVO[]>("/admin/stats/sales-trend", {
      query: { days, start, end },
    }),
  categorySales: (start?: string, end?: string) =>
    api.get<CategorySalesVO[]>("/admin/stats/category-sales", { query: { start, end } }),
  orderStatus: (start?: string, end?: string) =>
    api.get<OrderStatusVO[]>("/admin/stats/order-status", { query: { start, end } }),
  topProducts: (start?: string, end?: string) =>
    api.get<TopProductVO[]>("/admin/stats/top-products", { query: { start, end } }),
  staffCompletions: (start?: string, end?: string) =>
    api.get<StaffCompletionVO[]>("/admin/stats/staff-completions", {
      query: { start, end },
    }),
};


const AI_SESSION_INVALID_CODE = 10006;

async function withAiSession<T>(
  request: (headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  let sessionId = await getClientSessionId();
  try {
    return await request({ "X-Session-Id": sessionId });
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== AI_SESSION_INVALID_CODE) {
      throw error;
    }
    resetClientSessionId();
    sessionId = await getClientSessionId();
    return request({ "X-Session-Id": sessionId });
  }
}

async function streamAiChat(
  path: string,
  body: AiChatRequest,
  handlers: AiChatHandlers = {},
  signal?: AbortSignal,
  retried = false,
): Promise<void> {
  const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
  const sessionId = await getClientSessionId();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
    "X-Session-Id": sessionId,
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const requestBody = { ...body };
  delete requestBody.sessionId;

  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(requestBody),
    signal,
  });
  const assistantLabel = path.includes("/staff/")
    ? AI_ASSISTANT_LABELS.fulfillment
    : AI_ASSISTANT_LABELS.shop;
  const unavailableMessage = `${assistantLabel}暂时无法回答，请稍后重试。`;
  if (!response.ok) {
    const message = unavailableMessage;
    let code = response.status;
    try {
      const payload = (await response.json()) as { code?: number };
      if (typeof payload?.code === "number") code = payload.code;
    } catch {
      // ignore non-JSON error body
    }
    if (!retried && !token && (code === AI_SESSION_INVALID_CODE || response.status === 401)) {
      resetClientSessionId();
      return streamAiChat(path, body, handlers, signal, true);
    }
    throw new ApiError(message, code, response.status);
  }
  if (!response.body) {
    throw new ApiError(unavailableMessage, 0, 0);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    handlers.onDone?.();
    void reader.cancel().catch(() => {});
  };

  const dispatch = (block: string) => {
    let eventName = "message";
    const dataLines: string[] = [];
    block.split(/\r?\n/).forEach((line) => {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    });
    if (dataLines.length === 0) return;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
    } catch {
      return;
    }
    if (eventName === "meta") {
      handlers.onMeta?.(payload as never);
    } else if (eventName === "delta") {
      const content = typeof payload.content === "string" ? payload.content : "";
      if (content) handlers.onDelta?.(content);
    } else if (eventName === "products") {
      const items = Array.isArray(payload.items) ? payload.items : [];
      handlers.onProducts?.(items as never);
    } else if (eventName === "citations") {
      const items = Array.isArray(payload.items) ? payload.items : [];
      handlers.onCitations?.(items as never);
    } else if (eventName === "suggestions") {
      const items = Array.isArray(payload.items)
        ? payload.items.filter((item): item is string => typeof item === "string")
        : [];
      handlers.onSuggestions?.(items);
    } else if (eventName === "usage") {
      handlers.onUsage?.(payload as never);
    } else if (eventName === "error") {
      handlers.onError?.(unavailableMessage);
    } else if (eventName === "done") {
      finish();
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (block.trim()) dispatch(block);
      boundary = buffer.indexOf("\n\n");
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) dispatch(buffer);
  finish();
}

export const aiService = {
  status: () => api.get<AiStatusVO>("/public/ai/status"),

  promptTags: () => api.get<AiPromptTagBundle>("/public/ai/prompt-tags"),

  conversations: () =>
    withAiSession((headers) =>
      api.get<AiConversation[]>("/public/ai/conversations", { headers }),
    ),

  createConversation: () =>
    withAiSession((headers) =>
      api.post<AiConversation>("/public/ai/conversations", undefined, { headers }),
    ),

  conversation: (id: number) =>
    withAiSession((headers) =>
      api.get<AiConversationDetail>(`/public/ai/conversations/${id}`, { headers }),
    ),

  renameConversation: (id: number, title: string) =>
    withAiSession((headers) =>
      api.put<AiConversation>(`/public/ai/conversations/${id}`, { title }, { headers }),
    ),

  deleteConversation: (id: number) =>
    withAiSession((headers) =>
      api.delete<void>(`/public/ai/conversations/${id}`, { headers }),
    ),

  batchDeleteConversations: (ids: number[]) =>
    withAiSession((headers) =>
      api.post<{ count: number }>("/public/ai/conversations/batch-delete", { ids }, { headers }),
    ),

  batchPinConversations: (ids: number[], pinned = true) =>
    withAiSession((headers) =>
      api.post<{ count: number }>(
        "/public/ai/conversations/batch-pin",
        { ids, pinned },
        { headers },
      ),
    ),

  chat: (body: AiChatRequest, handlers: AiChatHandlers = {}, signal?: AbortSignal) =>
    streamAiChat("/public/ai/chat", body, handlers, signal),

  adminHealth: () => api.get<AiHealthVO>("/admin/ai/health"),
  adminMetrics: (days = 30) =>
    api.get<AiMetricsVO>("/admin/ai/metrics", { query: { days } }),
  adminCalls: (query: AiCallLogQuery) =>
    api.get<PageResult<AiCallLogVO>>("/admin/ai/calls", { query }),
  adminReindex: () => api.post<AiReindexVO>("/admin/ai/reindex", undefined, { timeout: 60_000 }),
  adminPromptTags: (assistantScope: AiPromptTagScope = "MALL") =>
    api.get<AiPromptTag[]>("/admin/ai/prompt-tags", { query: { assistantScope } }),
  createPromptTag: (body: AiPromptTagRequest) =>
    api.post<AiPromptTag>("/admin/ai/prompt-tags", body),
  updatePromptTag: (id: number, body: AiPromptTagRequest) =>
    api.put<AiPromptTag>(`/admin/ai/prompt-tags/${id}`, body),
  deletePromptTag: (id: number) =>
    api.delete<void>(`/admin/ai/prompt-tags/${id}`),
  bulkPromptTags: (body: AiPromptTagBulkRequest) =>
    api.post<AiPromptTag[]>("/admin/ai/prompt-tags/bulk", body),
  generatePromptTags: (body: AiPromptTagGenerateRequest) =>
    api.post<AiPromptTagGenerateResult>("/admin/ai/prompt-tags/generate", body, {
      timeout: 30_000,
    }),
  adminKnowledge: (query: { keyword?: string; category?: string; enabled?: boolean } = {}) =>
    api.get<AiKnowledgeDocument[]>("/admin/ai/knowledge", { query }),
  createKnowledge: (body: KnowledgeDocumentRequest) =>
    api.post<AiKnowledgeDocument>("/admin/ai/knowledge", body),
  updateKnowledge: (id: number, body: KnowledgeDocumentRequest) =>
    api.put<AiKnowledgeDocument>(`/admin/ai/knowledge/${id}`, body),
  deleteKnowledge: (id: number) => api.delete<void>(`/admin/ai/knowledge/${id}`),
  careGuide: (body: AiCareGuideRequest) =>
    api.post<AiCareGuideVO>("/admin/ai/care-guide", body, { timeout: 30_000 }),
  recommendationAdvice: (body: AiWeightAdviceRequest) =>
    api.post<AiWeightAdviceVO>("/admin/ai/recommendation-advice", body, { timeout: 30_000 }),
  applyRecommendationAdvice: (body: AiWeightAdviceApplyRequest) =>
    api.post<RecommendationSceneWeightVO[]>("/admin/ai/recommendation-advice/apply", body),
  recommendationAdviceHistory: (query: {
    page?: number;
    size?: number;
    scene?: string;
    start?: string;
    end?: string;
  }) =>
    api.get<PageResult<RecommendationAdviceHistoryVO>>(
      "/admin/ai/recommendation-advice/history",
      { query },
    ),
  clearRecommendationAdviceHistory: (query?: {
    scene?: string;
    start?: string;
    end?: string;
  }) =>
    api.delete<number>("/admin/ai/recommendation-advice/history", { query }),
};

export const staffAiService = {
  conversations: () => api.get<AiConversation[]>("/staff/ai/conversations"),

  createConversation: () =>
    api.post<AiConversation>("/staff/ai/conversations", undefined),

  conversation: (id: number) =>
    api.get<AiConversationDetail>(`/staff/ai/conversations/${id}`),

  renameConversation: (id: number, title: string) =>
    api.put<AiConversation>(`/staff/ai/conversations/${id}`, { title }),

  deleteConversation: (id: number) =>
    api.delete<void>(`/staff/ai/conversations/${id}`),

  batchDeleteConversations: (ids: number[]) =>
    api.post<{ count: number }>("/staff/ai/conversations/batch-delete", { ids }),

  batchPinConversations: (ids: number[], pinned = true) =>
    api.post<{ count: number }>("/staff/ai/conversations/batch-pin", { ids, pinned }),

  promptTags: () => api.get<AiPromptTagBundle>("/staff/ai/prompt-tags"),

  chat: (body: AiChatRequest, handlers: AiChatHandlers = {}, signal?: AbortSignal) =>
    streamAiChat("/staff/ai/chat", body, handlers, signal),
};

export const merchantAiService = {
  promptTags: () =>
    api.get<AiPromptTag[]>("/admin/ai/prompt-tags", { query: { assistantScope: "MERCHANT" } }),

  conversations: () =>
    api.get<AiConversation[]>("/admin/ai/merchant/conversations"),

  createConversation: () =>
    api.post<AiConversation>("/admin/ai/merchant/conversations", undefined),

  conversation: (id: number) =>
    api.get<AiConversationDetail>(`/admin/ai/merchant/conversations/${id}`),

  renameConversation: (id: number, title: string) =>
    api.put<AiConversation>(`/admin/ai/merchant/conversations/${id}`, { title }),

  deleteConversation: (id: number) =>
    api.delete<void>(`/admin/ai/merchant/conversations/${id}`),

  batchDeleteConversations: (ids: number[]) =>
    api.post<{ count: number }>("/admin/ai/merchant/conversations/batch-delete", { ids }),

  batchPinConversations: (ids: number[], pinned = true) =>
    api.post<{ count: number }>("/admin/ai/merchant/conversations/batch-pin", { ids, pinned }),

  confirmProduct: (messageId: number, body: ProductSaveRequest) =>
    api.post<ProductVO>(`/admin/ai/merchant/messages/${messageId}/confirm-product`, body),

  discardProductDraft: (messageId: number) =>
    api.post<void>(`/admin/ai/merchant/messages/${messageId}/discard-draft`),

  chat: async (
    body: { message: string; conversationId?: number },
    handlers: AiMerchantChatHandlers = {},
    signal?: AbortSignal,
  ) => {
    const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${base}/admin/ai/merchant/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal,
    });
    const merchantUnavailableMessage = `${AI_ASSISTANT_LABELS.merchant}暂时不可用，请稍后重试。`;
    if (!response.ok) {
      throw new ApiError(merchantUnavailableMessage, response.status, response.status);
    }
    if (!response.body) {
      throw new ApiError(merchantUnavailableMessage, 0, 0);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      handlers.onDone?.();
      void reader.cancel().catch(() => {});
    };

    const dispatch = (block: string) => {
      let eventName = "message";
      const dataLines: string[] = [];
      block.split(/\r?\n/).forEach((line) => {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      });
      if (dataLines.length === 0) return;
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
      } catch {
        return;
      }
      if (eventName === "meta") {
        handlers.onMeta?.(payload as never);
      } else if (eventName === "delta") {
        const content = typeof payload.content === "string" ? payload.content : "";
        if (content) handlers.onDelta?.(content);
      } else if (eventName === "draft") {
        const messageId = Number(payload.messageId);
        const draft = payload.draft as MerchantProductDraft | undefined;
        if (Number.isFinite(messageId) && draft) {
          handlers.onDraft?.({ messageId, draft });
        }
      } else if (eventName === "suggestions") {
        const items = Array.isArray(payload.items)
          ? payload.items.filter((item): item is string => typeof item === "string")
          : [];
        handlers.onSuggestions?.(items);
      } else if (eventName === "usage") {
        handlers.onUsage?.(payload as never);
      } else if (eventName === "error") {
        handlers.onError?.(merchantUnavailableMessage);
      } else if (eventName === "done") {
        finish();
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        if (block.trim()) dispatch(block);
        boundary = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) dispatch(buffer);
    finish();
  },
};
