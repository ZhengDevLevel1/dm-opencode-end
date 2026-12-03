import { useQuery } from "@tanstack/react-query";
import {
  useCartQuery,
  useCustomerServiceUnreadQuery,
  useFavoritesQuery,
  useMyReviewUnreadQuery,
  useStaffServiceConversationsQuery,
} from "@/hooks/queries";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";

export function useBadgeCounts() {
  const user = useAuthStore((state) => state.user);
  const authenticated = Boolean(user);
  const isStaff = user?.role === "STAFF" || user?.role === "ADMIN";
  const cart = useCartQuery(authenticated);
  const favorites = useFavoritesQuery(authenticated);
  const pendingOrders = useQuery({
    queryKey: queryKeys.staffOrders({ page: 1, size: 1, status: "PAID" }),
    queryFn: () => staffService.orders({ page: 1, size: 1, status: "PAID" }),
    enabled: authenticated && isStaff,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
  const pendingAfterSales = useQuery({
    queryKey: queryKeys.staffOrders({ page: 1, size: 1, status: "AFTER_SALE" }),
    queryFn: () => staffService.orders({ page: 1, size: 1, status: "AFTER_SALE" }),
    enabled: authenticated && isStaff,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
  const customerMessages = useCustomerServiceUnreadQuery(authenticated);
  const staffConversations = useStaffServiceConversationsQuery(undefined, authenticated && isStaff);
  const unreadReviews = useMyReviewUnreadQuery(authenticated);
  return {
    cart: cart.data?.reduce((total, item) => total + item.quantity, 0) ?? 0,
    favorites: favorites.data?.length ?? 0,
    pending: (pendingOrders.data?.total ?? 0) + (pendingAfterSales.data?.total ?? 0),
    messages: customerMessages.data ?? 0,
    service:
      staffConversations.data?.reduce((total, item) => total + item.staffUnread, 0) ?? 0,
    reviews: unreadReviews.data ?? 0,
  };
}
