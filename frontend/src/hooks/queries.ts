import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getShowDeliveryRadius,
  getSnapToLandmark,
  saveShowDeliveryRadius,
  saveSnapToLandmark,
} from "@/lib/map-preferences";
import { queryKeys, queryPolicy } from "@/lib/query-keys";
import {
  addressService,
  adminService,
  announcementService,
  appearanceService,
  cartService,
  catalogService,
  couponService,
  customerService,
  dictService,
  favoriteService,
  mapAnnotationService,
  preferenceService,
  reviewService,
  staffCustomerService,
  staffService,
  storeService,
} from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import type {
  AdminFeedbackQuery,
  AuthBackgroundVO,
  InsightsCustomerQuery,
  InsightsQuery,
  MapPreference,
} from "@/types/api";

const AUTH_BACKGROUND_CACHE_KEY = "flower.appearance.auth-background";
const AUTH_BACKGROUND_MAX_AGE = 5 * 60 * 1000;

function readCachedAuthBackground(): AuthBackgroundVO | null {
  try {
    const raw = localStorage.getItem(AUTH_BACKGROUND_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as { data?: AuthBackgroundVO };
    return cached.data ?? null;
  } catch {
    return null;
  }
}

function cacheAuthBackground(data: AuthBackgroundVO) {
  try {
    localStorage.setItem(AUTH_BACKGROUND_CACHE_KEY, JSON.stringify({ data }));
  } catch {
    /* storage unavailable */
  }
}

export const authBackgroundQueryOptions = {
  queryKey: queryKeys.authBackground,
  queryFn: async (): Promise<AuthBackgroundVO> => {
    const data = await appearanceService.authBackground();
    cacheAuthBackground(data);
    return data;
  },
  staleTime: AUTH_BACKGROUND_MAX_AGE,
};

export function useAuthBackgroundQuery(options: { enabled?: boolean } = {}) {
  const cached = readCachedAuthBackground();
  return useQuery({
    ...authBackgroundQueryOptions,
    enabled: options.enabled ?? true,
    initialData: cached ?? undefined,
    initialDataUpdatedAt: 0,
  });
}

export function useMapSnapPreference() {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const queryKey = queryKeys.mapPreference(userId);
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const data = await preferenceService.getMap();
      saveSnapToLandmark(userId, data.snapToLandmark);
      saveShowDeliveryRadius(userId, data.showDeliveryRadius);
      return data;
    },
    enabled: Boolean(userId),
    initialData: () => ({
      snapToLandmark: getSnapToLandmark(userId),
      showDeliveryRadius: getShowDeliveryRadius(userId),
    }),
    initialDataUpdatedAt: 0,
    staleTime: 30 * 1000,
  });
  const mutation = useMutation({
    mutationFn: preferenceService.saveMap,
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<MapPreference>(queryKey);
      queryClient.setQueryData<MapPreference>(queryKey, next);
      saveSnapToLandmark(userId, next.snapToLandmark);
      saveShowDeliveryRadius(userId, next.showDeliveryRadius);
      return { previous };
    },
    onError: (_error, _next, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
        saveSnapToLandmark(userId, context.previous.snapToLandmark);
        saveShowDeliveryRadius(userId, context.previous.showDeliveryRadius);
      }
      void queryClient.invalidateQueries({ queryKey });
      toast.error("地图偏好保存失败", "请检查网络后重试");
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      saveSnapToLandmark(userId, data.snapToLandmark);
      saveShowDeliveryRadius(userId, data.showDeliveryRadius);
    },
  });
  const current = query.data ?? {
    snapToLandmark: false,
    showDeliveryRadius: true,
  };
  return {
    snapToLandmark: current.snapToLandmark,
    setSnapToLandmark: (value: boolean) =>
      mutation.mutate({ ...current, snapToLandmark: value }),
    showDeliveryRadius: current.showDeliveryRadius,
    setShowDeliveryRadius: (value: boolean) =>
      mutation.mutate({ ...current, showDeliveryRadius: value }),
    isLoading: query.isFetching,
    isSaving: mutation.isPending,
  };
}

export function useDict() {
  return useQuery({
    queryKey: queryKeys.dict,
    queryFn: dictService.options,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
}

export function useFlowerMaterialsQuery() {
  return useQuery({
    queryKey: queryKeys.flowerMaterials,
    queryFn: catalogService.flowerMaterials,
    staleTime: 5 * 60 * 1000,
  });
}

export function useWrapColorsQuery() {
  return useQuery({
    queryKey: queryKeys.wrapColors,
    queryFn: catalogService.wrapColors,
    staleTime: 5 * 60 * 1000,
  });
}

export function useBusinessHoursQuery() {
  return useQuery({
    queryKey: queryKeys.businessHours,
    queryFn: catalogService.businessHours,
    staleTime: 5 * 60 * 1000,
  });
}

export function useStoresQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.stores,
    queryFn: storeService.list,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMapAnnotationsQuery(enabled = true) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: queryKeys.mapAnnotations(userId),
    queryFn: mapAnnotationService.list,
    enabled: enabled && Boolean(userId),
    staleTime: 30 * 1000,
  });
}

export function useCreateMapAnnotationMutation() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  return useMutation({
    mutationFn: mapAnnotationService.create,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.mapAnnotations(userId) }),
  });
}

export function useDeleteMapAnnotationMutation() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  return useMutation({
    mutationFn: mapAnnotationService.remove,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.mapAnnotations(userId) }),
  });
}

export function useAdminStoresQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminStores,
    queryFn: adminService.stores,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCartQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.cart,
    queryFn: cartService.list,
    enabled: enabled && authenticated,
    staleTime: queryPolicy.cart.staleTime,
  });
}

export function useAddressesQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.addresses,
    queryFn: addressService.list,
    enabled: enabled && authenticated,
    staleTime: 30 * 1000,
  });
}

export function useFavoritesQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.favorites,
    queryFn: favoriteService.list,
    enabled: enabled && authenticated,
    staleTime: 30 * 1000,
  });
}

export function useMyCouponsQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.myCoupons,
    queryFn: couponService.my,
    enabled: enabled && authenticated,
    staleTime: 30 * 1000,
  });
}

function canClaimCoupons(role?: string | null) {
  return role === "CUSTOMER" || role === "ADMIN";
}

export function useMyCouponsAllQuery(enabled = true) {
  const canUseCoupons = useAuthStore((state) => canClaimCoupons(state.user?.role));
  return useQuery({
    queryKey: queryKeys.myCouponsAll,
    queryFn: couponService.myAll,
    enabled: enabled && canUseCoupons,
    staleTime: 30 * 1000,
  });
}

export function useClaimableCouponsQuery(enabled = true) {
  const canUseCoupons = useAuthStore((state) => canClaimCoupons(state.user?.role));
  return useQuery({
    queryKey: queryKeys.claimableCoupons,
    queryFn: couponService.claimable,
    enabled: enabled && canUseCoupons,
    staleTime: 30 * 1000,
  });
}

export function useAnnouncementsQuery() {
  return useQuery({
    queryKey: queryKeys.announcements,
    queryFn: announcementService.list,
    staleTime: 5 * 60 * 1000,
  });
}

export function useAdminCouponFestivalsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminCouponFestivals,
    queryFn: adminService.couponFestivals,
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useStaffCouponDistributionsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.staffCouponDistributions,
    queryFn: staffService.couponDistributions,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useCouponQuantityLimitQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.staffCouponQuantityLimit,
    queryFn: staffService.couponQuantityLimit,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useStaffCouponCustomersQuery(keyword: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.staffCouponCustomers(keyword),
    queryFn: () => staffService.couponCustomers(keyword),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useStaffInsightsOverviewQuery(
  query: InsightsQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.staffInsightsOverview(query.start, query.end),
    queryFn: () => staffService.insightsOverview(query),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useStaffInsightCustomersQuery(
  query: InsightsCustomerQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.staffInsightCustomers(query),
    queryFn: () => staffService.insightCustomers(query),
    enabled,
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useStaffInsightCustomerQuery(
  userId: number | null,
  query: InsightsQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.staffInsightCustomer(userId ?? 0, query.start, query.end),
    queryFn: () => staffService.insightCustomer(userId as number, query),
    enabled: enabled && Boolean(userId),
    staleTime: 30 * 1000,
  });
}

export function useServiceConversationQuery(enabled = true) {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: queryKeys.serviceConversation(userId),
    queryFn: customerService.conversation,
    enabled: enabled && Boolean(userId),
    staleTime: 0,
    refetchInterval: enabled ? 3000 : false,
  });
}

export function useCustomerServiceUnreadQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.serviceUnread,
    queryFn: customerService.unread,
    enabled: enabled && authenticated,
    staleTime: 10 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useMyReviewUnreadQuery(enabled = true) {
  const authenticated = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: queryKeys.reviewsMyUnread,
    queryFn: reviewService.myUnread,
    enabled: enabled && authenticated,
    staleTime: 15 * 1000,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useStaffServiceConversationsQuery(keyword?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.staffServiceConversations(keyword),
    queryFn: () => staffCustomerService.conversations(keyword),
    enabled,
    staleTime: 0,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useAdminFeedbackQuery(params: AdminFeedbackQuery) {
  return useQuery({
    queryKey: queryKeys.adminFeedback(params),
    queryFn: () => adminService.feedback(params),
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  });
}
