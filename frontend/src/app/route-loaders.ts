export const routeLoaders = {
  home: () =>
    import("@/pages/home-page").then((module) => ({ default: module.HomePage })),
  products: () =>
    import("@/pages/products-page").then((module) => ({ default: module.ProductsPage })),
  productDetail: () =>
    import("@/pages/product-detail-page").then((module) => ({
      default: module.ProductDetailPage,
    })),
  recommendations: () =>
    import("@/pages/recommendations-page").then((module) => ({
      default: module.RecommendationsPage,
    })),
  ai: () => import("@/pages/ai-chat-page").then((module) => ({ default: module.AiChatPage })),
  cart: () => import("@/pages/cart-page").then((module) => ({ default: module.CartPage })),
  checkout: () =>
    import("@/pages/checkout-page").then((module) => ({ default: module.CheckoutPage })),
  orders: () =>
    import("@/pages/orders-page").then((module) => ({ default: module.OrdersPage })),
  orderDetail: () =>
    import("@/pages/order-detail-page").then((module) => ({
      default: module.OrderDetailPage,
    })),
  messages: () =>
    import("@/pages/messages-page").then((module) => ({ default: module.MessagesPage })),
  addresses: () =>
    import("@/pages/addresses-page").then((module) => ({ default: module.AddressesPage })),
  coupons: () =>
    import("@/pages/coupons-page").then((module) => ({ default: module.CouponsPage })),
  myReviews: () =>
    import("@/pages/my-reviews-page").then((module) => ({ default: module.MyReviewsPage })),
  favorites: () =>
    import("@/pages/favorites-page").then((module) => ({ default: module.FavoritesPage })),
  profile: () =>
    import("@/pages/profile-page").then((module) => ({ default: module.ProfilePage })),
  settings: () =>
    import("@/pages/settings-page").then((module) => ({ default: module.SettingsPage })),
  login: () =>
    import("@/pages/auth/login-page").then((module) => ({ default: module.LoginPage })),
  register: () =>
    import("@/pages/auth/register-page").then((module) => ({ default: module.RegisterPage })),
  staffOrders: () =>
    import("@/pages/staff/staff-orders-page").then((module) => ({
      default: module.StaffOrdersPage,
    })),
  staffOrderDetail: () =>
    import("@/pages/staff/staff-order-detail-page").then((module) => ({
      default: module.StaffOrderDetailPage,
    })),
  staffInventory: () =>
    import("@/pages/staff/staff-inventory-page").then((module) => ({
      default: module.StaffInventoryPage,
    })),
  staffProducts: () =>
    import("@/pages/staff/staff-products-page").then((module) => ({
      default: module.StaffProductsPage,
    })),
  staffTags: () =>
    import("@/pages/staff/staff-tags-page").then((module) => ({
      default: module.StaffTagsPage,
    })),
  staffMetrics: () =>
    import("@/pages/staff/staff-metrics-page").then((module) => ({
      default: module.StaffMetricsPage,
    })),
  staffCatalog: () =>
    import("@/pages/staff/staff-catalog-page").then((module) => ({
      default: module.StaffCatalogPage,
    })),
  staffStore: () =>
    import("@/pages/staff/staff-store-page").then((module) => ({
      default: module.StaffStorePage,
    })),
  staffAi: () =>
    import("@/pages/ai-chat-page").then((module) => ({
      default: module.StaffAiChatPage,
    })),
  staffService: () =>
    import("@/pages/staff/staff-service-page").then((module) => ({
      default: module.StaffServicePage,
    })),
  staffInsights: () =>
    import("@/pages/staff/staff-insights-page").then((module) => ({
      default: module.StaffInsightsPage,
    })),
  staffCoupons: () =>
    import("@/pages/staff/staff-coupons-page").then((module) => ({
      default: module.StaffCouponsPage,
    })),
  adminDashboard: () =>
    import("@/pages/admin/admin-dashboard-page").then((module) => ({
      default: module.AdminDashboardPage,
    })),
  adminOrders: () =>
    import("@/pages/admin/admin-orders-page").then((module) => ({
      default: module.AdminOrdersPage,
    })),
  adminOrderDetail: () =>
    import("@/pages/admin/admin-order-detail-page").then((module) => ({
      default: module.AdminOrderDetailPage,
    })),
  adminProducts: () =>
    import("@/pages/admin/admin-products-page").then((module) => ({
      default: module.AdminProductsPage,
    })),
  adminCatalog: () =>
    import("@/pages/admin/admin-catalog-page").then((module) => ({
      default: module.AdminCatalogPage,
    })),
  adminStyleGallery: () =>
    import("@/pages/admin/admin-style-gallery-page").then((module) => ({
      default: module.AdminStyleGalleryPage,
    })),
  adminTags: () =>
    import("@/pages/admin/admin-tags-page").then((module) => ({
      default: module.AdminTagsPage,
    })),
  adminMetrics: () =>
    import("@/pages/admin/admin-metrics-page").then((module) => ({
      default: module.AdminMetricsPage,
    })),
  adminUsers: () =>
    import("@/pages/admin/admin-users-page").then((module) => ({
      default: module.AdminUsersPage,
    })),
  adminStores: () =>
    import("@/pages/admin/admin-stores-page").then((module) => ({
      default: module.AdminStoresPage,
    })),
  adminCoupons: () =>
    import("@/pages/admin/admin-coupons-page").then((module) => ({
      default: module.AdminCouponsPage,
    })),
  adminAnnouncement: () =>
    import("@/pages/admin/admin-announcement-page").then((module) => ({
      default: module.AdminAnnouncementPage,
    })),
  adminReviews: () =>
    import("@/pages/admin/admin-reviews-page").then((module) => ({
      default: module.AdminReviewsPage,
    })),
  adminFeedback: () =>
    import("@/pages/admin/admin-feedback-page").then((module) => ({
      default: module.AdminFeedbackPage,
    })),
  adminRecommendations: () =>
    import("@/pages/admin/admin-recommendations-page").then((module) => ({
      default: module.AdminRecommendationsPage,
    })),
  adminAi: () => import("@/pages/admin/admin-ai-page").then((module) => ({ default: module.AdminAiPage })),
  adminMerchantAi: () =>
    import("@/pages/admin/admin-merchant-ai-page").then((module) => ({
      default: module.AdminMerchantAiPage,
    })),
  adminStaffMenus: () =>
    import("@/pages/admin/admin-staff-menus-page").then((module) => ({
      default: module.AdminStaffMenusPage,
    })),
  adminLogs: () =>
    import("@/pages/admin/admin-logs-page").then((module) => ({
      default: module.AdminLogsPage,
    })),
  adminMaintenance: () =>
    import("@/pages/admin/admin-maintenance-page").then((module) => ({
      default: module.AdminMaintenancePage,
    })),
  storeBoard: () =>
    import("@/pages/admin/store-board-page").then((module) => ({
      default: module.StoreBoardPage,
    })),
};

const exactRoutes: Record<string, () => Promise<unknown>> = {
  "/": routeLoaders.home,
  "/products": routeLoaders.products,
  "/recommendations": routeLoaders.recommendations,
  "/ai": routeLoaders.ai,
  "/cart": routeLoaders.cart,
  "/checkout": routeLoaders.checkout,
  "/orders": routeLoaders.orders,
  "/messages": routeLoaders.messages,
  "/addresses": routeLoaders.addresses,
  "/coupons": routeLoaders.coupons,
  "/reviews": routeLoaders.myReviews,
  "/favorites": routeLoaders.favorites,
  "/profile": routeLoaders.profile,
  "/settings": routeLoaders.settings,
  "/staff/orders": routeLoaders.staffOrders,
  "/staff/inventory": routeLoaders.staffInventory,
  "/staff/products": routeLoaders.staffProducts,
  "/staff/tags": routeLoaders.staffTags,
  "/staff/metrics": routeLoaders.staffMetrics,
  "/staff/catalog": routeLoaders.staffCatalog,
  "/staff/store": routeLoaders.staffStore,
  "/staff/ai": routeLoaders.staffAi,
  "/staff/service": routeLoaders.staffService,
  "/staff/insights": routeLoaders.staffInsights,
  "/staff/coupons": routeLoaders.staffCoupons,
  "/admin": routeLoaders.adminDashboard,
  "/admin/orders": routeLoaders.adminOrders,
  "/admin/products": routeLoaders.adminProducts,
  "/admin/catalog": routeLoaders.adminCatalog,
  "/admin/style-gallery": routeLoaders.adminStyleGallery,
  "/admin/tags": routeLoaders.adminTags,
  "/admin/metrics": routeLoaders.adminMetrics,
  "/admin/users": routeLoaders.adminUsers,
  "/admin/stores": routeLoaders.adminStores,
  "/admin/coupons": routeLoaders.adminCoupons,
  "/admin/announcement": routeLoaders.adminAnnouncement,
  "/admin/reviews": routeLoaders.adminReviews,
  "/admin/feedback": routeLoaders.adminFeedback,
  "/admin/recommendations": routeLoaders.adminRecommendations,
  "/admin/ai": routeLoaders.adminAi,
  "/admin/merchant-ai": routeLoaders.adminMerchantAi,
  "/admin/staff-menus": routeLoaders.adminStaffMenus,
  "/admin/logs": routeLoaders.adminLogs,
  "/admin/maintenance": routeLoaders.adminMaintenance,
  "/board": routeLoaders.storeBoard,
  "/login": routeLoaders.login,
  "/register": routeLoaders.register,
};

const dynamicRoutes: Array<[RegExp, () => Promise<unknown>]> = [
  [/^\/products\/\d+\/preview$/, routeLoaders.productDetail],
  [/^\/products\/\d+$/, routeLoaders.productDetail],
  [/^\/orders\/\d+$/, routeLoaders.orderDetail],
  [/^\/staff\/orders\/\d+$/, routeLoaders.staffOrderDetail],
  [/^\/admin\/orders\/\d+$/, routeLoaders.adminOrderDetail],
];

const preloaded = new Set<() => Promise<unknown>>();

export function preloadRoute(pathname: string) {
  const loader =
    exactRoutes[pathname] ?? dynamicRoutes.find(([pattern]) => pattern.test(pathname))?.[1];
  if (!loader || preloaded.has(loader)) return;
  preloaded.add(loader);
  void loader().catch(() => {
    preloaded.delete(loader);
  });
}
