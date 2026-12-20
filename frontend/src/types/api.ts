import type { AccentId, FontFamilyId, PaletteId } from "@/stores/theme";

export interface ApiResponse<T> {
  code: number;
  message: string;
  data?: T;
  timestamp: number;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export type UserRole = "CUSTOMER" | "STAFF" | "ADMIN";
export type UserStatus = "ENABLED" | "DISABLED";
export type ProductStatus = "ON_SALE" | "OFF_SHELF";
export type SeasonSuitability = "SPRING" | "SUMMER" | "AUTUMN" | "WINTER" | "ALL";
export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "FULFILLING"
  | "COMPLETED"
  | "CANCELLED"
  | "AFTER_SALE"
  | "REFUNDED";
export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
export type FulfillmentNode = "ACCEPTED" | "PREPARING" | "DELIVERING" | "SIGNED";
export type ReviewStatus = "VISIBLE" | "HIDDEN";
export type InventoryChangeType =
  | "STOCK_IN"
  | "ORDER_DEDUCT"
  | "ORDER_CANCEL"
  | "MANUAL_ADJUST"
  | "AFTER_SALE_RESTORE";

export type ProductSort =
  | "recommend"
  | "sales_desc"
  | "price_asc"
  | "price_desc"
  | "newest"
  | "rating_desc"
  | "stock_asc"
  | "stock_desc";

export type RecommendationScene =
  | "home"
  | "catalog"
  | "recommendations"
  | "product";

export type RecommendationMode =
  | "PERSONALIZED"
  | "CONTEXT_COLD_START"
  | "SEED_SIMILAR"
  | "CATALOG_POPULAR";

export type StockLevel = "ALL" | "LOW" | "SUFFICIENT" | "OVERSTOCK";

export type StaffMenuKey =
  | "staff.products"
  | "staff.catalog"
  | "staff.tags"
  | "staff.metrics"
  | "staff.orders"
  | "staff.inventory"
  | "staff.service"
  | "staff.insights"
  | "staff.coupons"
  | "staff.store"
  | "staff.ai";

export type StaffMenuScope = "READ_ONLY" | "MAINTAIN" | "FULL";

export type StaffMenuAction = "VIEW" | "CREATE" | "UPDATE" | "DELETE" | "EXECUTE";

export interface StaffMenuVO {
  key: StaffMenuKey;
  label: string;
  description: string;
  path: string;
  group: string;
  scope: StaffMenuScope;
  scopeLabel: string;
  defaultScope: StaffMenuScope;
  maxScope: StaffMenuScope;
  enabled: boolean;
  required: boolean;
  actions: StaffMenuAction[];
  availableActions: StaffMenuAction[];
}

export interface StaffMenuUserVO {
  userId: number;
  username: string;
  nickname?: string;
  avatarUrl?: string;
  storeId?: number;
  storeName?: string;
  menus: StaffMenuVO[];
  updatedAt?: string;
}

export interface StaffMenuConfigItem {
  key: StaffMenuKey;
  enabled: boolean;
  scope: StaffMenuScope;
}

export interface StaffMenuConfigRequest {
  menus: StaffMenuConfigItem[];
}

export type StaffMenuTemplateIcon =
  | "shield"
  | "flower"
  | "headset"
  | "truck"
  | "package"
  | "leaf"
  | "tags"
  | "sliders"
  | "clipboard"
  | "chart"
  | "ticket"
  | "sparkles"
  | "store"
  | "users";

export type StaffMenuTemplateTone = "sage" | "sand" | "lavender" | "rose" | "blue";

export interface StaffMenuTemplateVO {
  id: number;
  name: string;
  description: string;
  icon: StaffMenuTemplateIcon;
  tone: StaffMenuTemplateTone;
  menus: StaffMenuConfigItem[];
  updatedAt?: string;
}

export interface StaffMenuTemplateSaveRequest {
  name: string;
  description: string;
  icon: StaffMenuTemplateIcon;
  tone: StaffMenuTemplateTone;
  menus: StaffMenuConfigItem[];
}

export interface MetricConfig {
  priceMidThreshold: number;
  priceHighThreshold: number;
  stockLowThreshold: number;
  stockHighThreshold: number;
  updatedAt?: string;
}

export interface MetricDistribution {
  totalProducts: number;
  priceLow: number;
  priceMid: number;
  priceHigh: number;
  stockLow: number;
  stockSufficient: number;
  stockOverstock: number;
}

export interface OrderSettingVO {
  paymentTimeoutMinutes: number;
  updatedAt?: string;
}

export interface UserVO {
  id: number;
  username: string;
  nickname?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string;
  role: UserRole;
  roleLabel: string;
  status: UserStatus;
  statusLabel: string;
  storeId?: number;
  storeName?: string;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: UserVO;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export type EmailCodeScene = "LOGIN" | "REGISTER" | "CHANGE_PASSWORD" | "CHANGE_EMAIL";

export interface EmailCodeRequest {
  email: string;
  scene: EmailCodeScene;
}

export interface EmailCodeLoginRequest {
  email: string;
  code: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email: string;
  emailCode: string;
}

export interface UpdateProfileRequest {
  nickname?: string;
  phone?: string;
  email?: string;
  /** 修改为新邮箱时必填，验证码发送到新邮箱�?*/
  emailCode?: string;
  avatarUrl?: string;
}

export type ImageCategory =
  | "avatar"
  | "product"
  | "background"
  | "review"
  | "flower"
  | "service";

export interface FileUploadVO {
  url: string;
  objectName: string;
  originalName?: string;
  contentType: string;
  size: number;
}

export type AuthBackgroundType = "NONE" | "GRADIENT" | "IMAGE" | "ANIMATED";

export interface AuthBackgroundVO {
  backgroundType?: AuthBackgroundType;
  imageUrl?: string;
  backgroundOpacity?: number;
  backgroundBlur?: number;
  componentOpacity?: number;
  /** 登录页表面配�?*/
  palette?: PaletteId;
  /** 登录页强调色 */
  accent?: AccentId;
  /** 自定义强调色 #RRGGBB */
  customAccent?: string;
  /** 登录页字体风�?*/
  fontFamily?: FontFamilyId;
  /** 登录页字体大小（px�?*/
  fontSize?: number;
  /** 登录页是否显示看板娘 */
  showMascot?: boolean;
  /** 登录页是否显示装饰置顶按钮 */
  showBackToTop?: boolean;
  updatedAt?: string;
}

export interface AuthBackgroundRequest {
  backgroundType?: AuthBackgroundType;
  imageUrl: string;
  backgroundOpacity?: number;
  backgroundBlur?: number;
  componentOpacity?: number;
  palette?: PaletteId;
  accent?: AccentId;
  customAccent?: string;
  fontFamily?: FontFamilyId;
  fontSize?: number;
  /** 登录页是否显示看板娘 */
  showMascot?: boolean;
  /** 登录页是否显示装饰置顶按钮 */
  showBackToTop?: boolean;
}

export interface ChangePasswordRequest {
  /** 原密码；与邮箱验证码二选一�?*/
  oldPassword?: string;
  /** 发送到当前账号绑定邮箱的验证码；与原密码二选一�?*/
  emailCode?: string;
  newPassword: string;
}

export interface AdminUserCreateRequest {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email?: string;
  role: UserRole;
  storeId?: number;
}

export interface AdminUserUpdateRequest {
  nickname?: string;
  phone?: string;
  email?: string;
  role?: UserRole;
  status?: UserStatus;
  /** 0 表示解除店铺绑定，缺省表示不修改 */
  storeId?: number;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface OptionItem {
  value: string;
  label: string;
}

export type TagType = "CATEGORY" | "OCCASION" | "FESTIVAL" | "MEANING";

export interface TagOptionVO {
  id: number;
  name: string;
  homeVisible: boolean;
  homeSortOrder: number;
}

export interface TagOverview {
  categories: TagOptionVO[];
  occasions: TagOptionVO[];
  festivals: TagOptionVO[];
  flowerMeanings: TagOptionVO[];
  maxCounts: {
    occasions: number;
    festivals: number;
    flowerMeanings: number;
  };
}

export interface DictOptions {
  categories: string[];
  homeCategories: string[];
  homeOccasions: string[];
  occasions: string[];
  festivals: string[];
  flowerMeanings: string[];
  tagMaxCounts: {
    occasions: number;
    festivals: number;
    flowerMeanings: number;
  };
  metrics: MetricConfig;
  priceBands: string[];
  seasons: OptionItem[];
  roles: OptionItem[];
  orderStatuses: OptionItem[];
  paymentStatuses: OptionItem[];
  reviewStatuses: OptionItem[];
  fulfillmentNodes: OptionItem[];
  inventoryChangeTypes: OptionItem[];
}

export interface ThemePreference {
  mode: "light" | "dark" | "system";
  palette: "default" | "rose-pine-dawn" | "catppuccin-latte" | "everforest-light" | "rose-pine";
  accent: "sky" | "blue" | "violet" | "rose" | "emerald" | "amber" | "orange" | "custom";
  customAccent: string;
  fontFamily: FontFamilyId;
  fontSize: number;
  radius: "compact" | "default" | "comfortable" | "round";
  density: "compact" | "comfortable";
  sidebarStyle: "follow" | "panel" | "accent";
  scale: number;
  reduceMotion: boolean;
  highContrast: boolean;
  background: "solid" | "gradient" | "animated" | "image";
  backgroundImage?: string | null;
  backgroundOpacity: number;
  backgroundBlur: number;
  componentOpacity: number;
    sidebarPinned: boolean;
    sidebarLocked: boolean;
    topbarVisible: boolean;
    navLayout: "sidebar" | "top";
    mascotModel: "Diana" | "Ava";
    mascotCollapsed: boolean;
    couponAdminOverviewChart: boolean;
    couponAdminVisualStats: boolean;
    couponStaffOverview: boolean;
    couponStaffCardChart: boolean;
    updatedAt?: string;
  }

export type ThemePreferenceRequest = Omit<ThemePreference, "updatedAt">;

export interface MapPreference {
  snapToLandmark: boolean;
  showDeliveryRadius: boolean;
}

export interface MapAnnotationVO {
  id: number;
  name: string;
  note?: string;
  longitude: number;
  latitude: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MapAnnotationSaveRequest {
  name: string;
  note?: string;
  longitude: number;
  latitude: number;
}

export interface FlowerMaterialVO {
  id: number;
  name: string;
  latinName?: string;
  note?: string;
  colorHex?: string;
  imageUrl?: string;
  enabled: boolean;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface FlowerMaterialSaveRequest {
  name: string;
  latinName?: string;
  note?: string;
  colorHex?: string;
  imageUrl?: string;
  enabled?: number;
  sortOrder?: number;
}

export interface WrapColorVO {
  id: number;
  name: string;
  hex: string;
  ringHex?: string;
  description?: string;
  enabled: boolean;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface WrapColorSaveRequest {
  name: string;
  hex: string;
  ringHex?: string;
  description?: string;
  enabled?: number;
  sortOrder?: number;
}

export interface BusinessHourVO {
  dayOfWeek: number;
  dayLabel: string;
  openTime: string;
  closeTime: string;
  enabled: boolean;
  note?: string;
}

export interface BusinessHourSaveRequest {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  enabled?: number;
  note?: string;
}

export interface BusinessHourBatchRequest {
  hours: BusinessHourSaveRequest[];
}

export interface StoreVO {
  id: number;
  name: string;
  phone?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  fullAddress?: string;
  longitude: number;
  latitude: number;
  deliveryRadiusKm: number;
  enabled: number;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreSaveRequest {
  name: string;
  phone: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  longitude: number;
  latitude: number;
  deliveryRadiusKm?: number;
  enabled?: number;
  sortOrder?: number;
}

export interface ProductSpecFlowerVO {
  materialId: number;
  name: string;
  latinName?: string;
  colorHex?: string;
  imageUrl?: string;
  quantity: number;
}

export interface ProductSpecVO {
  id: number;
  name: string;
  description?: string;
  price?: number;
  originalPrice?: number;
  effectivePrice: number;
  totalStems: number;
  enabled: boolean;
  sortOrder?: number;
  flowers: ProductSpecFlowerVO[];
}

export interface ProductSpecFlowerSaveRequest {
  materialId: number;
  quantity: number;
}

export interface ProductSpecSaveRequest {
  id?: number;
  name: string;
  description?: string;
  price?: number;
  originalPrice?: number;
  sortOrder?: number;
  enabled?: number;
  flowers?: ProductSpecFlowerSaveRequest[];
}

export interface ProductVO {
  id: number;
  name: string;
  category: string;
  flowerMeaning?: string;
  occasionTags?: string;
  festivalTags?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  imageUrls?: string[];
  flowerMaterials?: FlowerMaterialVO[];
  specs?: ProductSpecVO[];
  description?: string;
  giftAccessories?: string;
  careGuide?: string;
  seasonSuitability: SeasonSuitability;
  seasonLabel: string;
  priceBand: string;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  status: ProductStatus;
  statusLabel: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ProductQuery {
  page?: number;
  size?: number;
  keyword?: string;
  category?: string;
  occasion?: string;
  festival?: string;
  season?: SeasonSuitability;
  status?: ProductStatus;
  lowStock?: boolean;
  stockLevel?: StockLevel;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSort;
}

export interface ProductSaveRequest {
  name: string;
  category: string;
  flowerMeaning?: string;
  occasionTags?: string;
  festivalTags?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  imageUrls?: string[];
  flowerMaterialIds?: number[];
  specs?: ProductSpecSaveRequest[];
  description?: string;
  giftAccessories?: string;
  careGuide?: string;
  seasonSuitability: SeasonSuitability;
  status?: ProductStatus;
}

export interface CartItemVO {
  id: number;
  productId: number;
  productName: string;
  productImage?: string;
  specId?: number;
  specName?: string;
  wrapId?: number;
  wrapName?: string;
  price: number;
  quantity: number;
  subtotal: number;
  stock: number;
  status: ProductStatus;
  statusLabel: string;
  available: boolean;
}

export interface CartAddRequest {
  productId: number;
  quantity: number;
  specId?: number;
  wrapId?: number;
}

export interface CartUpdateRequest {
  quantity: number;
}

export interface OrderItemVO {
  id: number;
  productId: number;
  productName: string;
  productImage?: string;
  category: string;
  specId?: number;
  specName?: string;
  wrapId?: number;
  wrapName?: string;
  flowerSummary?: string;
  giftAccessories?: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  reviewed: boolean;
}

export type DeliveryType = "DELIVERY" | "EXPRESS";

export interface OrderVO {
  id: number;
  orderNo: string;
  userId: number;
  buyerUsername?: string;
  buyerNickname?: string;
  buyerPhone?: string;
  totalAmount: number;
  discountAmount: number;
  payAmount: number;
  couponName?: string;
  userCouponId?: number;
  status: OrderStatus;
  statusLabel: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverLongitude?: number;
  receiverLatitude?: number;
  storeId?: number;
  storeName?: string;
  storeAddress?: string;
  storeLongitude?: number;
  storeLatitude?: number;
  deliveryType: DeliveryType;
  deliveryTypeLabel: string;
  deliveryDistanceKm?: number;
  trackingNo?: string;
  remark?: string;
  greetingCard?: string;
  deliveryAt?: string;
  cancelReason?: string;
  afterSaleReason?: string;
  paymentExpireAt?: string;
  paidAt?: string;
  completedAt?: string;
  createdAt: string;
  items: OrderItemVO[];
}

export interface BuyNowItemRequest {
  productId: number;
  quantity: number;
  specId?: number;
  wrapId?: number;
}

export interface CreateOrderRequest {
  cartItemIds?: number[];
  buyNow?: BuyNowItemRequest;
  addressId?: number;
  storeId?: number;
  userCouponId?: number;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverLongitude?: number;
  receiverLatitude?: number;
  greetingCard?: string;
  deliveryAt?: string;
  remark?: string;
}

export type CouponScopeType = "ALL" | "PRODUCT";
export type CouponStatus = "ENABLED" | "DISABLED";
export type CouponValidityType = "FIXED" | "REGISTRATION" | "FESTIVAL";
export type UserCouponStatus = "UNCLAIMED" | "UNUSED" | "USED" | "EXPIRED";

export interface CouponVO {
  id: number;
  name: string;
  thresholdAmount: number;
  discountAmount: number;
  scopeType: CouponScopeType;
  scopeTypeLabel: string;
  status: CouponStatus;
  statusLabel: string;
  validityType: CouponValidityType;
  validityTypeLabel: string;
  festivalId?: number;
  festivalName?: string;
  registrationValidDays?: number;
  validFrom?: string;
  validTo?: string;
  effectiveValidFrom?: string;
  effectiveValidTo?: string;
  productIds: number[];
  productNames: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerCouponVO {
  id: number;
  couponId: number;
  name: string;
  thresholdAmount: number;
  discountAmount: number;
  scopeType: CouponScopeType;
  scopeTypeLabel: string;
  status: UserCouponStatus;
  statusLabel: string;
  validFrom?: string;
  validTo?: string;
  claimExpireAt?: string;
  claimedAt?: string;
  sourceType?: string;
  distributionId?: number;
  claimable?: boolean;
  totalQuantity: number;
  remainingQuantity: number;
  productIds: number[];
  productNames: string[];
  sourceOrderId?: number;
  issuedAt: string;
}

export interface CouponSaveRequest {
  name: string;
  thresholdAmount: number;
  discountAmount: number;
  scopeType: CouponScopeType;
  status: CouponStatus;
  validityType: CouponValidityType;
  festivalId?: number;
  registrationValidDays?: number;
  validFrom?: string;
  validTo?: string;
  productIds?: number[];
}

export interface CouponFestivalSaveRequest {
  name: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

export interface CouponFestivalVO extends CouponFestivalSaveRequest {
  id: number;
  dateRangeLabel: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CouponIssueRequest {
  couponId: number;
  quantity?: number;
  claimExpireMinutes?: number;
}

export type CouponDistributionAudience = "ALL" | "NEW" | "SPECIFIED";

export interface CouponDistributionSaveRequest {
  couponId: number;
  title?: string;
  audienceType: CouponDistributionAudience;
  claimExpireMinutes: number;
  quantity?: number;
  userIds?: number[];
  remark?: string;
}

export interface CouponDistributionUserVO {
  id: number;
  username: string;
  nickname?: string;
  phone?: string;
}

export interface CouponDistributionVO {
  id: number;
  couponId: number;
  couponName: string;
  couponScopeType: CouponScopeType;
  couponScopeTypeLabel: string;
  thresholdAmount?: number;
  discountAmount?: number;
  validFrom?: string;
  validTo?: string;
  title?: string;
  audienceType: CouponDistributionAudience;
  audienceTypeLabel: string;
  specifiedUsers?: CouponDistributionUserVO[];
  claimExpireMinutes: number;
  quantity: number;
  remark?: string;
  createdBy?: number;
  createdByName?: string;
  createdAt: string;
  recipientCount: number;
  issuedCount: number;
  claimedCount: number;
  usedCount: number;
}

export interface CouponQuantityLimitVO {
  maxQuantity: number;
  maxOrderIssueQuantity: number;
}

export interface CouponStatsItem {
  couponId: number;
  name: string;
  status: CouponStatus;
  statusLabel: string;
  issuedCount: number;
  claimedCount: number;
  usedCount: number;
  expiredCount: number;
  claimRate: number;
  useRate: number;
}

export interface CouponStatsVO {
  issuedCount: number;
  claimedCount: number;
  usedCount: number;
  expiredCount: number;
  claimRate: number;
  useRate: number;
  items: CouponStatsItem[];
}

export type AnnouncementCategory =
  | "activity"
  | "new"
  | "delivery"
  | "store"
  | "holiday";

export interface AnnouncementVO {
  id: number;
  title: string;
  summary?: string | null;
  content: string;
  category: AnnouncementCategory;
  pinned: boolean;
  hot: boolean;
  enabled: boolean;
  views: number;
  publishedAt?: string;
  updatedAt?: string;
}

export interface AnnouncementRequest {
  title: string;
  summary?: string;
  content: string;
  category: AnnouncementCategory;
  pinned: boolean;
  hot: boolean;
  enabled: boolean;
  publishedAt?: string;
}

export type ActivityEventType = "VIEW_PRODUCT" | "CLICK_PRODUCT";

export interface ActivityHeartbeatRequest {
  sessionKey?: string;
}

export interface ActivityHeartbeatVO {
  sessionKey: string;
  startedAt: string;
  onlineSeconds: number;
  online: boolean;
}

export interface ActivityEventRequest {
  sessionKey?: string;
  eventType: ActivityEventType;
  productId: number;
}

export interface InsightsQuery {
  start?: string;
  end?: string;
}

export interface InsightsCustomerQuery extends InsightsQuery {
  keyword?: string;
  onlineOnly?: boolean;
  page?: number;
  size?: number;
}

export interface ProductInsightVO {
  productId: number;
  name: string;
  imageUrl?: string;
  count: number;
  lastActiveAt?: string;
}

export interface FavoriteInsightVO {
  productId: number;
  name: string;
  imageUrl?: string;
  price: number;
  createdAt: string;
}

export interface CartInsightVO {
  productId: number;
  name: string;
  imageUrl?: string;
  price: number;
  quantity: number;
  createdAt: string;
}

export interface ReviewInsightVO {
  id: number;
  productId: number;
  productName: string;
  productImage?: string;
  rating: number;
  content: string;
  reply?: string;
  createdAt: string;
}

export interface CustomerInsightVO {
  userId: number;
  username: string;
  nickname?: string;
  phone?: string;
  avatarUrl?: string;
  status: string;
  online: boolean;
  onlineMinutes: number;
  lastActiveAt?: string;
  viewCount: number;
  clickCount: number;
  favoriteCount: number;
  cartCount: number;
  reviewCount: number;
}

export interface CustomerInsightDetailVO {
  customer: CustomerInsightVO;
  viewedProducts: ProductInsightVO[];
  clickedProducts: ProductInsightVO[];
  favoriteProducts: FavoriteInsightVO[];
  cartItems: CartInsightVO[];
  reviews: ReviewInsightVO[];
}

export interface InsightsOverviewVO {
  startDate: string;
  endDate: string;
  totalCustomers: number;
  activeCustomers: number;
  onlineCustomers: number;
  onlineRate: number;
  avgOnlineMinutes: number;
  totalViews: number;
  totalClicks: number;
  favoriteCount: number;
  cartItemCount: number;
  reviewCount: number;
  topViewedProducts: ProductInsightVO[];
  topClickedProducts: ProductInsightVO[];
}

export interface AddressVO {
  id: number;
  receiverName: string;
  receiverPhone: string;
  label: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  fullAddress: string;
  longitude?: number;
  latitude?: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressSaveRequest {
  receiverName: string;
  receiverPhone: string;
  label?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  longitude?: number;
  latitude?: number;
  isDefault?: boolean;
}

export interface CancelOrderRequest {
  reason?: string;
}

export interface QuickRefundRequest {
  reason?: string;
}

export interface AfterSaleRequest {
  reason: string;
}

export interface AfterSaleHandleRequest {
  approved: boolean;
  remark?: string;
}

export interface PaymentVO {
  id: number;
  paymentNo: string;
  orderId: number;
  orderNo: string;
  amount: number;
  channel: string;
  status: PaymentStatus;
  statusLabel: string;
  paidAt?: string;
  createdAt: string;
}

export interface FulfillmentVO {
  id: number;
  orderId: number;
  orderNo: string;
  node: FulfillmentNode;
  nodeLabel: string;
  operatorName: string;
  remark?: string;
  createdAt: string;
}

export interface FulfillmentRequest {
  node: FulfillmentNode;
  remark?: string;
  trackingNo?: string;
}

export interface ReviewCreateRequest {
  orderItemId: number;
  rating: number;
  content?: string;
  images?: string[];
}

export interface ReviewReplyRequest {
  reply: string;
}

export interface ReviewVO {
  id: number;
  orderId: number;
  orderItemId: number;
  productId: number;
  productName?: string;
  userId: number;
  nickname?: string;
  rating: number;
  content?: string;
  images?: string[];
  reply?: string;
  status: ReviewStatus;
  statusLabel: string;
  createdAt: string;
}

export interface StockAdjustRequest {
  delta: number;
  remark?: string;
}

export interface InventoryRecord {
  id: number;
  productId: number;
  productName: string;
  changeType: InventoryChangeType;
  changeQuantity: number;
  stockBefore: number;
  stockAfter: number;
  orderNo?: string;
  operatorId?: number;
  operatorName: string;
  remark?: string;
  createdAt: string;
}

export interface InventoryQuery {
  page?: number;
  size?: number;
  productId?: number;
  changeType?: InventoryChangeType;
  orderNo?: string;
  keyword?: string;
  start?: string;
  end?: string;
}

export interface OperationLog {
  id: number;
  userId?: number;
  username: string;
  module: string;
  operation: string;
  method: string;
  requestUri: string;
  requestMethod: string;
  requestParams?: string;
  success: number;
  errorMessage?: string;
  ip: string;
  durationMs: number;
  createdAt: string;
}

export interface OperationLogQuery {
  page?: number;
  size?: number;
  module?: string;
  username?: string;
  start?: string;
  end?: string;
}

export interface StaffMenuActivityQuery {
  page?: number;
  size?: number;
  targetUserId?: number;
}

export interface RecommendationQueryParams {
  limit?: number;
  festival?: string;
  season?: SeasonSuitability;
  scene?: RecommendationScene;
  productId?: number;
}

export interface RecommendationWeightsVO {
  contentWeight: number;
  popularityWeight: number;
  festivalWeight: number;
  ratingWeight: number;
  updatedBy?: number;
  updatedByName?: string;
  updatedAt?: string;
}

export interface RecommendationWeightRequest {
  contentWeight: number;
  popularityWeight: number;
  festivalWeight: number;
  ratingWeight: number;
}

export interface RecommendationSceneWeightVO extends RecommendationWeightRequest {
  scene: RecommendationScene;
  sceneLabel: string;
  maxPerCategory: number;
  seedRequired: boolean;
  enabled: boolean;
  updatedBy?: number;
  updatedByName?: string;
  updatedAt?: string;
}

export interface RecommendationSceneWeightRequest extends RecommendationWeightRequest {
  scene: RecommendationScene;
  enabled?: boolean;
}

export interface RecommendationSceneWeightsRequest {
  scenes: RecommendationSceneWeightRequest[];
}

export interface RecommendationItemVO {
  productId: number;
  name: string;
  imageUrl?: string;
  category: string;
  price: number;
  originalPrice?: number;
  priceBand: string;
  occasionTags: string[];
  festivalTags: string[];
  seasonLabel?: string;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  score: number;
  contentSimilarity: number;
  popularityScore: number;
  festivalSeasonScore: number;
  ratingScore: number;
  reason: string;
  matchedTags: string[];
}

export interface RecommendationResponse {
  strategy: string;
  coldStart: boolean;
  season: SeasonSuitability;
  seasonLabel: string;
  festival?: string;
  scene: RecommendationScene;
  sceneLabel: string;
  seedProductId?: number;
  mode: RecommendationMode;
  generatedAt: string;
  weights: RecommendationWeightsVO;
  items: RecommendationItemVO[];
}

export interface RecommendationLogVO {
  id: number;
  userId?: number;
  userNickname?: string;
  scene: string;
  sceneLabel: string;
  festival?: string;
  season: SeasonSuitability;
  seasonLabel: string;
  coldStart: boolean;
  productIds: string;
  weightsJson?: string;
  detailJson?: string;
  createdAt: string;
}

export interface RecommendationLogQuery {
  page?: number;
  size?: number;
  userId?: number;
  keyword?: string;
  scene?: string;
  start?: string;
  end?: string;
}

export interface PersonaResult {
  name: string;
  description: string;
  coldStart: boolean;
  cases: number;
  itemCount: number;
  relevantCount: number;
  hitRate: number;
  precisionAt10: number;
  recallAt10: number;
  seedProductId?: number | null;
  sampleReason?: string;
  recommendedProducts: PersonaRecommendedProduct[];
}

export interface PersonaRecommendedProduct {
  id: number;
  name: string;
  relevant: boolean;
}

export interface RecommendationSceneEvaluation {
  scene: RecommendationScene;
  sceneLabel: string;
  maxPerCategory: number;
  seedRequired: boolean;
  cases: number;
  hitRate: number;
  precisionAt10: number;
  recallAt10: number;
  coverage: number;
  weights: RecommendationWeightsVO;
  personas: PersonaResult[];
}

export interface RecommendationEvaluationVO {
  generatedAt: string;
  totalProducts: number;
  scenes: RecommendationSceneEvaluation[];
}

export interface TopRecommendedProductVO {
  productId: string;
  recommendationCount: number;
}

export interface RecommendationStatsVO {
  totalRequests: number;
  distinctUsers: number;
  distinctRecommendedProducts: number;
  onSaleProducts: number;
  coverage: number;
  topRecommendedProductIds: string[];
  topRecommendedProducts: TopRecommendedProductVO[];
}

export interface OverviewStatsVO {
  totalSales: number;
  todaySales: number;
  totalOrders: number;
  todayOrders: number;
  pendingFulfillment: number;
  lowStockProducts: number;
  overstockProducts: number;
  onSaleProducts: number;
  customerCount: number;
  totalReviews: number;
  averageRating: number;
}

export interface SalesTrendVO {
  date: string;
  amount: number;
  orderCount: number;
}

export interface CategorySalesVO {
  category: string;
  amount: number;
  quantity: number;
}

export interface OrderStatusVO {
  status: OrderStatus;
  statusLabel: string;
  count: number;
}

export interface TopProductVO {
  productId: number;
  productName: string;
  quantity: number;
  amount: number;
}

export interface StaffCompletionVO {
  staffId: number;
  staffName: string;
  completedOrders: number;
  selfSignedOrders: number;
  adminSignedOrders: number;
}

export interface OrderQuery {
  page?: number;
  size?: number;
  status?: OrderStatus;
  keyword?: string;
}

export interface StaffOrderQuery {
  page?: number;
  size?: number;
  status?: OrderStatus;
  keyword?: string;
  start?: string;
  end?: string;
}

export interface AdminUserQuery {
  page?: number;
  size?: number;
  keyword?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface AdminReviewQuery {
  page?: number;
  size?: number;
  productId?: number;
  status?: ReviewStatus;
  keyword?: string;
}

export interface ReviewPageQuery {
  page?: number;
  size?: number;
  keyword?: string;
}


export interface AiStatusVO {
  enabled: boolean;
  available: boolean;
  chatEnabled: boolean;
  merchantEnabled: boolean;
  anonymousAllowed: boolean;
  message: string;
}

export interface AiHealthVO {
  enabled: boolean;
  reachable: boolean;
  endpoint: string;
  service: string;
  status: string;
  qdrantReady: boolean;
  llmReady: boolean;
  embeddingReady: boolean;
  degraded: boolean;
  message: string;
}

export interface AiMetricsDailyPoint {
  date: string;
  calls: number;
  fallback: number;
  failed: number;
  tokens: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

export interface AiMetricsHourlyPoint {
  hour: string;
  calls: number;
  fallback: number;
  failed: number;
  tokens: number;
  cost: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
}

export interface AiMetricsSceneCost {
  scene: string;
  calls: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
}

export interface AiMetricsEndpointPoint {
  path: string;
  calls: number;
  failures: number;
  qps: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  lastStatus: string;
  lastCalledAt: string;
}

export interface AiMetricsVO {
  startDate: string;
  endDate: string;
  totalCalls: number;
  successCalls: number;
  fallbackCalls: number;
  failedCalls: number;
  successRate: number;
  fallbackRate: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCost: number;
  todayCost: number;
  monthCost: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  firstTokenP95Ms: number;
  qps: number;
  avgLatencyMs5m: number;
  p95LatencyMs5m: number;
  callsByScene: Record<string, number>;
  costByScene: Record<string, AiMetricsSceneCost>;
  degradedStages: Record<string, number>;
  daily: AiMetricsDailyPoint[];
  hourly: AiMetricsHourlyPoint[];
  endpoints: AiMetricsEndpointPoint[];
}

export interface AiCallLogVO {
  id: number;
  requestId: string;
  userId?: number;
  userRole?: string;
  scene: string;
  model: string;
  status: string;
  degraded: boolean;
  degradedStage?: string;
  fallbackReason?: string;
  latencyMs?: number;
  firstTokenMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCost?: number;
  requestChars?: number;
  responseChars?: number;
  sessionId?: string;
  errorCode?: number;
  createdAt: string;
}

export interface AiCallLogQuery {
  page?: number;
  size?: number;
  scene?: string;
  status?: string;
  start?: string;
  end?: string;
}

export interface RetentionTableVO {
  table: string;
  tableName: string;
  label: string;
  timeColumn: string;
  retentionDays: number;
  cutoff: string;
  pendingCount: number;
  autoSelected: boolean;
}

export interface RetentionOverviewVO {
  enabled: boolean;
  schedule: string;
  nextRunAt?: string;
  archiveDir: string;
  batchSize: number;
  maxRowsPerRun: number;
  tables: RetentionTableVO[];
  manualTables: RetentionTableVO[];
}

export interface RetentionDaysRequest {
  days: Record<string, number>;
}

export interface RetentionAutoTablesRequest {
  tables: string[];
}

export interface RetentionEnabledRequest {
  enabled: boolean;
}

export interface RetentionPreviewVO {
  table: string;
  label: string;
  before: string;
  count: number;
  maxRowsPerRun: number;
  allowed: boolean;
}

export interface RetentionRunRequest {
  table: string;
  before: string;
}

export interface RetentionRunVO {
  table: string;
  label: string;
  before: string;
  archived: number;
  deleted: number;
  fileName?: string;
  durationMs: number;
}

export interface RetentionArchiveVO {
  table: string;
  tableLabel: string;
  fileName: string;
  sizeBytes: number;
  modifiedAt: string;
}

export interface AiKnowledgeDocument {
  id: number;
  title: string;
  category: string;
  assistantScopes: string[];
  content: string;
  source?: string;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface KnowledgeDocumentRequest {
  title: string;
  category: string;
  assistantScopes: string[];
  content: string;
  source?: string;
  enabled?: boolean;
}

export interface AiReindexVO {
  accepted: boolean;
  productCount: number;
  knowledgeCount: number;
  message: string;
}

export interface AiCareGuideRequest {
  productId?: number;
  name?: string;
  category?: string;
  description?: string;
  flowerMeaning?: string;
  currentCareGuide?: string;
}

export interface AiCareGuideVO {
  careGuide: string;
  degraded: boolean;
  fallbackReason?: string;
}

export interface AiWeightAdviceRequest {
  scene: string;
  days?: number;
}

export type RecommendationAdviceDataQuality = "HIGH" | "MEDIUM" | "LOW";

export interface RecommendationAdviceProductSignal {
  productId: number;
  productName: string;
  count: number;
}

export interface RecommendationAdviceMetrics {
  scene: string;
  sceneLabel: string;
  days: number;
  windowStart: string;
  windowEnd: string;
  dataQuality: RecommendationAdviceDataQuality;
  dataNotes: string[];
  currentWeights: Record<string, number>;
  maxPerCategory: number;
  seedRequired: boolean;
  business: {
    orderCount: number;
    paidOrderCount: number;
    gmv: number;
    avgOrderValue: number;
    pendingFulfillment: number;
    salesTrend: SalesTrendVO[];
    categorySales: CategorySalesVO[];
    orderStatus: OrderStatusVO[];
    topProducts: TopProductVO[];
  };
  engagement: {
    activeUsers: number;
    views: number;
    clicks: number;
    clickViewRate: number;
    favoritesAdded: number;
    cartItems: number;
    cartQuantity: number;
    reviewsCreated: number;
    averageRating: number;
    lowRatingShare: number;
    topViewedProducts: RecommendationAdviceProductSignal[];
    topClickedProducts: RecommendationAdviceProductSignal[];
  };
  exposure: {
    source: "SCENE" | "ALL_SCENES" | "NONE";
    requests: number;
    distinctUsers: number;
    distinctProducts: number;
    onSaleProducts: number;
    coverage: number;
    coldStartRatio: number;
    seasonMix: Record<string, number>;
    festivalMix: Record<string, number>;
    averageFactorScores: Record<string, number>;
    topProducts: RecommendationAdviceProductSignal[];
  };
  catalog: {
    onSaleProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
  };
  evaluation?: {
    hitRate: number;
    precisionAt10: number;
    recallAt10: number;
    coverage: number;
  } | null;
}

export interface AiWeightAdviceVO {
  adviceId?: number;
  scene: string;
  currentWeights: Record<string, number>;
  suggestedWeights: Record<string, number>;
  reason: string;
  confidence: number;
  guardrails: string[];
  evidence: string[];
  windowStart?: string;
  windowEnd?: string;
  dataQuality?: RecommendationAdviceDataQuality;
  signals?: RecommendationAdviceMetrics | null;
  degraded: boolean;
  fallbackReason?: string;
}

export interface AiWeightAdviceApplyRequest {
  scene: string;
  weights: Record<string, number>;
  adviceId?: number;
}

export interface RecommendationAdviceHistoryVO {
  id: number;
  scene: string;
  sceneLabel: string;
  days?: number;
  windowStart?: string;
  windowEnd?: string;
  currentWeights: Record<string, number>;
  suggestedWeights: Record<string, number>;
  dataQuality?: RecommendationAdviceDataQuality;
  reason: string;
  confidence: number;
  guardrails: string[];
  evidence: string[];
  status: string;
  degraded: boolean;
  fallbackReason?: string;
  createdBy?: number;
  createdAt: string;
  applied: boolean;
  appliedAt?: string;
  appliedBy?: number;
}

export interface AiChatRequest {
  message: string;
  scene?: string;
  sessionId?: string;
  conversationId?: number;
}

export interface AiChatProduct {
  productId: number;
  name: string;
  category: string;
  price: number;
  ratingAvg?: number;
  salesCount?: number;
  reason?: string;
}

export interface AiChatCitation {
  documentId: number;
  title: string;
  category: string;
  source?: string;
  snippet: string;
}

export interface AiChatUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
  model?: string;
}

export interface AiChatMeta {
  requestId?: string;
  model?: string;
  degraded?: boolean;
}

export interface AiChatHandlers {
  onMeta?: (meta: AiChatMeta) => void;
  onDelta?: (content: string) => void;
  onProducts?: (products: AiChatProduct[]) => void;
  onCitations?: (citations: AiChatCitation[]) => void;
  onSuggestions?: (questions: string[]) => void;
  onUsage?: (usage: AiChatUsage) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

export interface MerchantProductDraft {
  draftStatus: "DRAFT" | "CREATED" | "DISCARDED";
  productId?: number;
  name: string;
  category: string;
  flowerMeaning?: string;
  occasionTags?: string;
  festivalTags?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  imageUrls?: string[];
  flowerMaterialIds?: number[];
  specs?: ProductSpecSaveRequest[];
  description?: string;
  giftAccessories?: string;
  careGuide?: string;
  seasonSuitability: SeasonSuitability;
  productStatus: ProductStatus;
}

export interface AiMerchantChatMeta extends AiChatMeta {
  intent?: string;
  conversationId?: number;
  messageId?: number;
  missingFields?: string[];
}

export interface AiMerchantDraftEvent {
  messageId: number;
  draft: MerchantProductDraft;
}

export interface AiMerchantChatHandlers {
  onMeta?: (meta: AiMerchantChatMeta) => void;
  onDelta?: (content: string) => void;
  onDraft?: (event: AiMerchantDraftEvent) => void;
  onSuggestions?: (questions: string[]) => void;
  onUsage?: (usage: AiChatUsage) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

export type AiPromptTagCategory = "SCENE" | "AUDIENCE" | "NEED" | "PROMPT";

export type AiPromptTagScope = "MALL" | "FULFILLMENT" | "MERCHANT";

export interface AiPromptTagBundle {
  scenes: string[];
  audiences: string[];
  needs: string[];
  prompts: string[];
}

export interface AiPromptTag {
  id: number;
  assistantScope: AiPromptTagScope;
  category: AiPromptTagCategory;
  word: string;
  sortOrder: number;
}

export interface AiPromptTagRequest {
  assistantScope?: AiPromptTagScope;
  category: AiPromptTagCategory;
  word: string;
  sortOrder?: number;
}

export interface AiPromptTagBulkRequest {
  assistantScope?: AiPromptTagScope;
  category: AiPromptTagCategory;
  words: string[];
  mode: "APPEND" | "REPLACE";
}

export interface AiPromptTagGenerateRequest {
  category: AiPromptTagCategory;
  theme?: string;
}

export interface AiPromptTagGenerateResult {
  words: string[];
  degraded: boolean;
  fallbackReason?: string;
  totalTokens?: number;
}

export interface AiConversation {
  id: number;
  title: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface AiConversationMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  products?: AiChatProduct[];
  citations?: AiChatCitation[];
  suggestedQuestions?: string[];
  productDraft?: MerchantProductDraft;
  usage?: AiChatUsage;
  model?: string;
  degraded?: boolean;
  status?: string;
  createdAt: string;
}

export interface AiConversationDetail {
  conversation: AiConversation;
  messages: AiConversationMessage[];
}

export type ServiceContextType = "PRODUCT" | "ORDER";

export interface ServiceProductContext {
  type: "PRODUCT";
  productId: number;
  name: string;
  category?: string;
  imageUrl?: string;
  price?: number;
  originalPrice?: number;
  specName?: string;
  wrapName?: string;
  quantity?: number;
}

export interface ServiceOrderContextItem {
  productId: number;
  productName: string;
  productImage?: string;
  specName?: string;
  wrapName?: string;
  quantity: number;
  subtotal?: number;
}

export interface ServiceOrderContext {
  type: "ORDER";
  orderId: number;
  orderNo: string;
  status?: string;
  statusLabel?: string;
  payAmount?: number;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  deliveryAt?: string;
  deliveryType?: DeliveryType;
  items: ServiceOrderContextItem[];
}

export type ServiceContext = ServiceProductContext | ServiceOrderContext;

export interface ServiceConversation {
  id: number;
  userId: number;
  userNickname: string;
  userUsername?: string;
  userPhone?: string;
  userAvatarUrl?: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  lastSenderRole?: "CUSTOMER" | "STAFF";
  customerUnread: number;
  staffUnread: number;
  locked: boolean;
  lockedByMe: boolean;
  lockedByName?: string;
  lockedAt?: string;
  createdAt: string;
}

export interface ServiceMessage {
  id: number;
  conversationId: number;
  senderRole: "CUSTOMER" | "STAFF";
  senderName: string;
  messageType: "TEXT" | ServiceContextType;
  content: string;
  imageUrl?: string;
  context?: ServiceContext;
  createdAt: string;
}

export interface ServiceMessageRequest {
  content?: string;
  imageUrl?: string;
}

export interface ServiceConversationDetail {
  conversation: ServiceConversation;
  messages: ServiceMessage[];
}

export interface ServiceContextRequest {
  type: ServiceContextType;
  productId?: number;
  orderId?: number;
  specName?: string;
  wrapName?: string;
  quantity?: number;
}

export type FeedbackStatus = "PENDING" | "HANDLED";

export interface FeedbackCreateRequest {
  content: string;
  contact?: string;
}

export interface FeedbackVO {
  id: number;
  userId: number;
  username: string;
  nickname?: string;
  role: string;
  content: string;
  contact?: string;
  status: FeedbackStatus;
  handledBy?: number;
  handledByName?: string;
  handledAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminFeedbackQuery {
  page: number;
  size: number;
  keyword?: string;
  status?: FeedbackStatus;
}
