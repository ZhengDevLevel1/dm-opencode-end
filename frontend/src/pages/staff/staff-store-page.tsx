import { useMemo, type ReactNode } from "react";
import {
  FileText,
  MapPin,
  MapPinned,
  Phone,
  RefreshCw,
  Store as StoreIcon,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useAdminStoresQuery, useStoresQuery } from "@/hooks/queries";
import { useAuthStore } from "@/stores/auth";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StoreOverviewMap } from "@/components/domain/store-overview-map";
import type { StoreVO } from "@/types/api";

export function StaffStorePage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const publicStores = useStoresQuery(!isAdmin);
  const adminStores = useAdminStoresQuery(isAdmin);
  const stores = isAdmin ? adminStores : publicStores;
  const store = useMemo(
    () => stores.data?.find((item) => item.id === user?.storeId) ?? null,
    [stores.data, user?.storeId],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">我的门店</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            {isAdmin
              ? "管理员可查看全部门店的位置、地址与配送范围；门店编辑请前往「店铺管理」。"
              : "查看当前账号绑定的门店、地址与配送范围。门店由管理员在用户管理中分配，店员不可自行修改。"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void stores.refetch()}
          disabled={stores.isFetching}
        >
          <RefreshCw className={stores.isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
          刷新
        </Button>
      </div>

      {stores.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      ) : stores.isError ? (
        <ErrorState
          description="门店信息加载失败，请检查网络后重试。"
          onRetry={() => void stores.refetch()}
        />
      ) : isAdmin ? (
        <AdminStoreOverview stores={stores.data ?? []} />
      ) : !user?.storeId ? (
        <EmptyState
          icon={StoreIcon}
          title="尚未绑定门店"
          description="当前账号还没有分配门店。请联系管理员在「用户管理」中绑定后再查看。"
        />
      ) : !store ? (
        <EmptyState
          icon={StoreIcon}
          title={user.storeName ? `${user.storeName} 暂不可用` : "门店暂不可用"}
          description="绑定门店可能已停用，或暂未在公开门店列表中展示。请联系管理员确认门店状态。"
        />
      ) : (
        <StoreProfileCard store={store} />
      )}
    </div>
  );
}

function AdminStoreOverview({ stores }: { stores: StoreVO[] }) {
  if (stores.length === 0) {
    return (
      <EmptyState
        icon={StoreIcon}
        title="暂无门店"
        description="还没有创建门店。请前往「店铺管理」新增门店并设置地图位置。"
      />
    );
  }
  return (
    <div className="space-y-4">
      <section className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <MapPinned className="h-4 w-4 text-primary" />
              全部门店地图
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              展示所有门店的位置、营业状态与配送半径，包括已停用门店。
            </p>
          </div>
          <Badge variant="secondary">{stores.length} 家门店</Badge>
        </div>
        <div className="p-4">
          <StoreOverviewMap stores={stores} height={480} />
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {stores.map((store) => {
          const address =
            store.fullAddress ||
            [store.province, store.city, store.district, store.detailAddress]
              .filter(Boolean)
              .join("");
          return (
            <article key={store.id} className="ui-card flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold tracking-tight">{store.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="h-3 w-3 shrink-0" />
                    <span className="truncate">{store.phone || "未填写电话"}</span>
                  </p>
                </div>
                <Badge variant={store.enabled ? "success" : "secondary"}>
                  {store.enabled ? "营业中" : "已停用"}
                </Badge>
              </div>
              <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                <span>{address || "未填写地址"}</span>
              </p>
              <p className="mt-auto flex items-center gap-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
                <Truck className="h-3 w-3" />
                配送半径 {store.deliveryRadiusKm} km
              </p>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function StoreProfileCard({ store }: { store: StoreVO }) {
  const address =
    store.fullAddress ||
    [store.province, store.city, store.district, store.detailAddress]
      .filter(Boolean)
      .join("");
  const storeMapData = useMemo(() => [store], [store]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="ui-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <StoreIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">{store.name}</h2>
              </div>
            </div>
            <Badge variant={store.enabled ? "success" : "secondary"}>
              {store.enabled ? "营业中" : "已停用"}
            </Badge>
          </div>
          <dl className="grid gap-4 px-5 py-4 sm:grid-cols-2">
            <InfoField icon={Phone} label="门店电话">
              {store.phone ? (
                <a className="text-foreground hover:text-primary" href={`tel:${store.phone}`}>
                  {store.phone}
                </a>
              ) : (
                "未填写"
              )}
            </InfoField>
            <InfoField icon={Truck} label="配送半径">
              {store.deliveryRadiusKm} km
            </InfoField>
            <InfoField icon={MapPin} label="门店地址" className="sm:col-span-2">
              {address || "未填写地址"}
            </InfoField>
            <InfoField icon={MapPin} label="门店坐标">
              <span className="tabular">
                {store.longitude.toFixed(6)}, {store.latitude.toFixed(6)}
              </span>
            </InfoField>
            <InfoField icon={StoreIcon} label="最近更新">
              {formatDateTime(store.updatedAt)}
            </InfoField>
          </dl>
        </section>

        <aside className="space-y-4">
          <section className="ui-card flex h-full flex-col p-5">
            <h3 className="text-sm font-semibold tracking-tight">配送说明</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              系统按收货地址与门店坐标计算距离，并自动选择配送方式。
            </p>
            <ul className="mt-4 space-y-3 border-t border-border/60 pt-4">
              <DeliveryRule icon={MapPin} title="门店配送">
                距门店 {store.deliveryRadiusKm} km
                内按门店配送，按下单时选择的送达时间安排。
              </DeliveryRule>
              <DeliveryRule icon={Truck} title="快递配送">
                超出 {store.deliveryRadiusKm} km
                自动转为快递配送，配送时效以快递物流为准。
              </DeliveryRule>
              <DeliveryRule icon={FileText} title="运单号填写">
                快递订单进入「配送中」前，履约时必须填写快递单号。
              </DeliveryRule>
            </ul>
            <p className="mt-auto border-t border-border/60 pt-4 text-[11px] leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">提示：</span>
              配送半径由管理员统一设置，如需调整请联系管理员；配送前请确认收货地址与联系电话准确。
            </p>
          </section>
        </aside>
      </div>

      <section className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <MapPin className="h-4 w-4 text-primary" />
              门店位置
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{address || "未填写门店地址"}</p>
          </div>
          <Badge variant="secondary">配送半径 {store.deliveryRadiusKm} km</Badge>
        </div>
        <div className="p-4">
          <StoreOverviewMap stores={storeMapData} height={360} />
        </div>
      </section>
    </div>
  );
}

function DeliveryRule({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
          {children}
        </p>
      </div>
    </li>
  );
}

function InfoField({
  icon: Icon,
  label,
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </dt>
      <dd className="mt-1.5 text-sm leading-relaxed">{children}</dd>
    </div>
  );
}
