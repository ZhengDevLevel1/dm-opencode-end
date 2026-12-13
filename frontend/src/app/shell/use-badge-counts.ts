import { useQuery } from "@tanstack/react-query";
import {
  useCartQuery,
  useCustomerServiceUnreadQuery,
  useFavoritesQuery,
  useMyCouponsAllQuery,
  useMyReviewUnreadQuery,
  useStaffServiceConversationsQuery,
} from "@/hooks/queries";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { useAuthStore } from "@/stores/auth";

export function useBadgeCounts() {
  const user = useAuthStore((state) => state.user);
  const authenticated = Boolean(user);
  const isStaff = user?.role === "STAFF" || user?.role === "ADMIN";
  const ordersAccess = useStaffMenuAccess("staff.orders");
  const serviceAccess = useStaffMenuAccess("staff.service");
  const cart = useCartQuery(authenticated);
  const favorites = useFavoritesQuery(authenticated);
  const pendingOrders = useQuery({
    queryKey: queryKeys.staffOrders({ page: 1, size: 1, status: "PAID" }),
    queryFn: () => staffService.orders({ page: 1, size: 1, status: "PAID" }),
    enabled: authenticated && isStaff && ordersAccess.enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
  const pendingAfterSales = useQuery({
    queryKey: queryKeys.staffOrders({ page: 1, size: 1, status: "AFTER_SALE" }),
    queryFn: () => staffService.orders({ page: 1, size: 1, status: "AFTER_SALE" }),
    enabled: authenticated && isStaff && ordersAccess.enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
  const customerMessages = useCustomerServiceUnreadQuery(authenticated);
  const staffConversations = useStaffServiceConversationsQuery(
    undefined,
    authenticated && isStaff && serviceAccess.enabled,
  );
  const unreadReviews = useMyReviewUnreadQuery(authenticated);
  const coupons = useMyCouponsAllQuery(authenticated);
  return {
    cart: cart.data?.reduce((total, item) => total + item.quantity, 0) ?? 0,
    favorites: favorites.data?.length ?? 0,
    pending: (pendingOrders.data?.total ?? 0) + (pendingAfterSales.data?.total ?? 0),
    messages: customerMessages.data ?? 0,
    service:
      staffConversations.data?.reduce((total, item) => total + item.staffUnread, 0) ?? 0,
    reviews: unreadReviews.data ?? 0,
    coupons: coupons.data?.filter((coupon) => coupon.status === "UNUSED").length ?? 0,
  };
}
