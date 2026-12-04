import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CheckCircle2,
  MapPin,
  MapPinned,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Search,
  Store as StoreIcon,
  Trash2,
  Truck,
} from "lucide-react";
import { adminService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import {
  getCityOptions,
  getDistrictOptions,
  normalizeMunicipalityCity,
  PROVINCE_OPTIONS,
  withCurrentOption,
} from "@/lib/china-regions";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { useLongPressSort } from "@/hooks/use-long-press-sort";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { loadAMap, geocodeAddress, type PickedLocation } from "@/lib/amap";
import { toast } from "@/stores/toast";
import type { StoreSaveRequest, StoreVO } from "@/types/api";
import { AMapLocationPicker } from "@/components/domain/amap-location-picker";
import { StoreOverviewMap } from "@/components/domain/store-overview-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const STORES_PAGE_SIZE = 6;

const storeSchema = z
  .object({
    name: z.string().trim().min(1, "请输入店铺名称").max(60, "店铺名称最多 60 个字符"),
    phone: z.string().trim().min(1, "请输入联系电话").max(30, "联系电话最多 30 个字符"),
    province: z.string().trim().max(30, "省份最多 30 个字符"),
    city: z.string().trim().max(30, "城市最多 30 个字符"),
    district: z.string().trim().max(30, "区县最多 30 个字符"),
    detailAddress: z.string().trim().min(1, "请选择或填写店铺地址").max(150, "详细地址最多 150 个字符"),
    formattedAddress: z.string().trim().max(200, "地图地址最多 200 个字符"),
    longitude: z.number().optional(),
    latitude: z.number().optional(),
    deliveryRadiusKm: z
      .number({ invalid_type_error: "请输入配送半径" })
      .min(0.5, "配送半径至少 0.5 公里")
      .max(200, "配送半径最多 200 公里"),
    enabled: z.boolean(),
  })
  .refine((values) => typeof values.longitude === "number" && typeof values.latitude === "number", {
    path: ["longitude"],
    message: "请在地图上选择店铺位置",
  });

type StoreValues = z.infer<typeof storeSchema>;

function toStoreSaveRequest(store: StoreVO, sortOrder: number): StoreSaveRequest {
  return {
    name: store.name,
    phone: store.phone ?? "",
    province: store.province,
    city: store.city,
    district: store.district,
    detailAddress: store.detailAddress,
    formattedAddress: store.fullAddress,
    longitude: store.longitude,
    latitude: store.latitude,
    deliveryRadiusKm: store.deliveryRadiusKm,
    enabled: store.enabled,
    sortOrder,
  };
}

export function AdminStoresPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [editing, setEditing] = useState<StoreVO | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<StoreVO | null>(null);
  const [keyword, setKeyword] = useState("");

  const query = useQuery({
    queryKey: queryKeys.adminStores,
    queryFn: adminService.stores,
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.deleteStore,
    onSuccess: () => {
      toast.success("店铺已删除", "历史订单仍保留店铺快照。");
      invalidateStores(queryClient);
      setDeleting(null);
    },
    onError: (error) => toast.error("删除店铺失败", getErrorMessage(error)),
  });

  const stores = useMemo(() => query.data ?? [], [query.data]);
  const search = keyword.trim().toLowerCase();
  const filteredStores = useMemo(() => {
    if (!search) return stores;
    return stores.filter((store) =>
      [
        store.name,
        store.phone,
        store.fullAddress || store.detailAddress,
        store.enabled === 1 ? "营业中" : "已停用",
      ].some((value) => value?.toLowerCase().includes(search)),
    );
  }, [search, stores]);

  const { page, pages, total, pageSize, records, setPage, setPageSize, resetPage } =
    useClientPagination(filteredStores, STORES_PAGE_SIZE);

  useEffect(() => {
    resetPage();
  }, [resetPage, search]);

  const reorderStores = useMutation({
    mutationFn: async (ordered: StoreVO[]) => {
      await Promise.all(
        ordered.map((store, index) =>
          adminService.updateStore(store.id, toStoreSaveRequest(store, (index + 1) * 10)),
        ),
      );
    },
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.adminStores });
      const previous = queryClient.getQueryData<StoreVO[]>(queryKeys.adminStores);
      queryClient.setQueryData(queryKeys.adminStores, ordered);
      return { previous };
    },
    onSuccess: () => {
      toast.success("店铺顺序已更新");
      invalidateStores(queryClient);
    },
    onError: (error, _ordered, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.adminStores, context.previous);
      }
      toast.error("调整店铺顺序失败", getErrorMessage(error));
    },
  });

  const storeSort = useLongPressSort({
    items: records,
    group: "admin-store",
    disabled: reorderStores.isPending || Boolean(search),
    animation: reduceMotion ? 0 : 260,
    onCommit: (orderedPage) => {
      const all = query.data ?? [];
      const pageStart = (page - 1) * pageSize;
      const ordered = [...all];
      orderedPage.forEach((store, index) => {
        ordered[pageStart + index] = store;
      });
      reorderStores.mutate(ordered);
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">店铺管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            维护门店位置与配送半径，订单会按收货地址距离自动判断同城配送或快递发货。
            {stores.length > 0
              ? search
                ? ` 当前已有 ${stores.length} 家店铺，筛选出 ${filteredStores.length} 家。`
                : ` 当前已有 ${stores.length} 家店铺。`
              : ""}
            {stores.length > 0
              ? search
                ? " 清空搜索后可拖动排序。"
                : " 长按店铺卡片可拖动排序。"
              : ""}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="h-3.5 w-3.5" />
          新增店铺
        </Button>
      </div>

      {!query.isLoading && !query.isError && stores.length > 0 ? (
        <div className="ui-card p-3">
          <ListSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="搜索店铺名称、电话、地址或状态"
            aria-label="搜索店铺"
          />
        </div>
      ) : null}

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="店铺列表没送到"
          description={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : stores.length === 0 ? (
        <EmptyState
          icon={StoreIcon}
          title="还没有店铺"
          description="新增第一家门店后，顾客下单时就能选择它并按距离判断配送方式。"
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              新增第一家店铺
            </Button>
          }
          className="py-24"
        />
      ) : filteredStores.length === 0 ? (
        <EmptyState
          icon={Search}
          title="没有匹配的店铺"
          description={`没有匹配“${keyword.trim()}”的店铺，换个名称、电话、地址或状态试试。`}
          action={
            <Button variant="outline" onClick={() => setKeyword("")}>
              清空搜索
            </Button>
          }
          className="py-24"
        />
      ) : (
        <div className="space-y-4">
          <div
            {...storeSort.getGroupProps()}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {storeSort.items.map((store) => (
              <article
                key={store.id}
                data-sortable-id={store.id}
                {...storeSort.getItemProps(store.id)}
                title={
                  search
                    ? "清空搜索后可拖动排序"
                    : "长按整张店铺卡片拖动排序；聚焦后可用方向键调整"
                }
                className={cn(
                  "ui-card group relative flex flex-col overflow-hidden p-5 outline-none transition-[border-color,box-shadow] select-none focus-visible:ring-2 focus-visible:ring-primary/30",
                  !search && "cursor-grab touch-none",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={store.enabled === 1 ? "default" : "secondary"}>
                      {store.enabled === 1 ? "营业中" : "已停用"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="编辑店铺"
                      onClick={() => setEditing(store)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="删除店铺"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleting(store)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <StoreIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{store.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      {store.phone || "未填写电话"}
                    </p>
                  </div>
                </div>

                <p className="mt-3 flex items-start gap-1.5 text-sm leading-relaxed">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 break-words">
                    {store.fullAddress || store.detailAddress}
                  </span>
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  {typeof store.longitude === "number" && typeof store.latitude === "number" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted/50 px-2 py-1">
                      <Navigation className="h-3 w-3" />
                      已标注地图 · {store.longitude.toFixed(4)}, {store.latitude.toFixed(4)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted/50 px-2 py-1">
                      <MapPin className="h-3 w-3" />
                      未标注地图点
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted/50 px-2 py-1">
                    <Truck className="h-3 w-3" />
                    配送半径 {store.deliveryRadiusKm} km
                  </span>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-3.5">
                  {store.enabled === 1 ? (
                    <span className="flex items-center gap-1 text-[11px] text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      顾客端可选
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <StoreIcon className="h-3.5 w-3.5" />
                      停用后顾客不可选
                    </span>
                  )}
                  <Button variant="outline" size="sm" onClick={() => setEditing(store)}>
                    编辑
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {total > 0 ? (
            <Pagination
              page={page}
              pages={pages}
              total={total}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS.store}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          ) : null}
        </div>
      )}

      {!query.isLoading && !query.isError && stores.length > 0 ? (
        <section className="ui-card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
                <MapPinned className="h-4 w-4 text-primary" />
                全部门店地图
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                显示所有门店的位置与名称，不受上方搜索筛选影响。
              </p>
            </div>
            <Badge variant="secondary">{stores.length} 家门店</Badge>
          </div>
          <div className="p-4">
            <StoreOverviewMap stores={stores} height={460} />
          </div>
        </section>
      ) : null}

      <StoreDialog
        store={editing}
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="删除店铺"
        description={`确认删除「${deleting?.name ?? ""}」？已绑定该店铺的店员将失去店铺过滤，历史订单保留快照。`}
        confirmText="删除"
        destructive
        loading={deleteMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting.id);
        }}
      />
    </div>
  );
}

function invalidateStores(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.adminStores });
  void queryClient.invalidateQueries({ queryKey: queryKeys.stores });
}

function StoreDialog({
  store,
  open,
  onOpenChange,
}: {
  store: StoreVO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<StoreValues>({
    resolver: zodResolver(storeSchema),
    defaultValues: {
      name: "",
      phone: "",
      province: "",
      city: "",
      district: "",
      detailAddress: "",
      formattedAddress: "",
      longitude: undefined,
      latitude: undefined,
      deliveryRadiusKm: 20,
      enabled: true,
    },
  });

  const longitude = watch("longitude");
  const latitude = watch("latitude");
  const province = watch("province");
  const city = watch("city");
  const district = watch("district");
  const detailAddress = watch("detailAddress");
  const formattedAddress = watch("formattedAddress");
  const deliveryRadiusKm = watch("deliveryRadiusKm");
  const enabled = watch("enabled");
  const provinceOptions = useMemo(
    () => withCurrentOption(PROVINCE_OPTIONS, province),
    [province],
  );
  const cityOptions = useMemo(
    () => withCurrentOption(getCityOptions(province), city),
    [city, province],
  );
  const districtOptions = useMemo(
    () => withCurrentOption(getDistrictOptions(province, city), district),
    [city, district, province],
  );
  const hasCoordinate = typeof longitude === "number" && typeof latitude === "number";
  const hasAddressText = Boolean(
    province?.trim() ||
      city?.trim() ||
      district?.trim() ||
      detailAddress?.trim() ||
      formattedAddress?.trim(),
  );

  useEffect(() => {
    if (!open) return;
    const nextProvince = store?.province ?? "";
    setSearchQuery("");
    reset({
      name: store?.name ?? "",
      phone: store?.phone ?? "",
      province: nextProvince,
      city: normalizeMunicipalityCity(nextProvince, store?.city),
      district: store?.district ?? "",
      detailAddress: store?.detailAddress ?? "",
      formattedAddress: store?.fullAddress ?? "",
      longitude: store?.longitude,
      latitude: store?.latitude,
      deliveryRadiusKm: store?.deliveryRadiusKm ?? 20,
      enabled: store ? store.enabled === 1 : true,
    });
  }, [open, store, reset]);

  const clearLocation = () => {
    setValue("longitude", undefined, { shouldDirty: true });
    setValue("latitude", undefined, { shouldDirty: true });
    setValue("province", "", { shouldDirty: true });
    setValue("city", "", { shouldDirty: true });
    setValue("district", "", { shouldDirty: true });
    setValue("detailAddress", "", { shouldDirty: true });
    setValue("formattedAddress", "", { shouldDirty: true });
  };

  const applyPicked = (picked: PickedLocation) => {
    const currentProvince = getValues("province");
    const currentCity = getValues("city");
    const nextProvince = picked.province ?? currentProvince;
    if (picked.province && picked.province !== currentProvince) {
      setValue("city", "", { shouldDirty: true });
      setValue("district", "", { shouldDirty: true });
    }
    if (picked.province) {
      setValue("province", picked.province, { shouldDirty: true });
    }
    if (picked.city) {
      const nextCity = normalizeMunicipalityCity(nextProvince, picked.city);
      if (nextCity !== currentCity) {
        setValue("district", "", { shouldDirty: true });
      }
      setValue("city", nextCity, { shouldDirty: true });
    }
    if (picked.district) setValue("district", picked.district, { shouldDirty: true });
    if (picked.detailAddress) {
      setValue("detailAddress", picked.detailAddress, { shouldDirty: true });
    }
    if (picked.formattedAddress) {
      setValue("formattedAddress", picked.formattedAddress, { shouldDirty: true });
    }
    setValue("longitude", picked.longitude, { shouldDirty: true });
    setValue("latitude", picked.latitude, { shouldDirty: true });
  };

  const handleSearch = async () => {
    const keyword = searchQuery.trim();
    if (!keyword) {
      toast.error("请输入要搜索的地点", "例如：上海市徐汇区衡山路88号");
      return;
    }
    setSearching(true);
    try {
      const amap = await loadAMap();
      const picked = await geocodeAddress(amap, keyword);
      if (!picked) {
        toast.error("没有找到这个地点", "试试补充城市或区县后重新搜索");
        return;
      }
      applyPicked(picked);
    } catch (error) {
      toast.error("地点搜索失败", getErrorMessage(error));
    } finally {
      setSearching(false);
    }
  };

  const mutation = useMutation({
    mutationFn: (values: StoreValues) => {
      const body: StoreSaveRequest = {
        name: values.name.trim(),
        phone: values.phone.trim(),
        province: values.province.trim() || undefined,
        city: values.city.trim() || undefined,
        district: values.district.trim() || undefined,
        detailAddress: values.detailAddress.trim(),
        formattedAddress: values.formattedAddress.trim() || undefined,
        longitude: values.longitude!,
        latitude: values.latitude!,
        deliveryRadiusKm: values.deliveryRadiusKm,
        enabled: values.enabled ? 1 : 0,
      };
      return store
        ? adminService.updateStore(store.id, body)
        : adminService.createStore(body);
    },
    onSuccess: (saved) => {
      toast.success(store ? "店铺已更新" : "店铺已创建", saved.name);
      invalidateStores(queryClient);
      onOpenChange(false);
    },
    onError: (error) => toast.error(store ? "更新店铺失败" : "创建店铺失败", getErrorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) onOpenChange(next);
      }}
      title={store ? "编辑店铺" : "新增店铺"}
      description="维护门店位置与配送半径，订单会按收货地址距离自动判断同城配送或快递发货。"
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            取消
          </Button>
          <Button
            onClick={handleSubmit((values) => mutation.mutate(values))}
            loading={mutation.isPending}
          >
            {store ? "保存修改" : "保存店铺"}
          </Button>
        </>
      }
    >
      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,1.08fr)]"
      >
        <div className="space-y-4">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold tracking-tight">店铺信息</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="store-name">店铺名称 *</Label>
                <Input
                  id="store-name"
                  placeholder="例如：花间集·徐汇旗舰店"
                  aria-invalid={Boolean(errors.name)}
                  data-autofocus
                  {...register("name")}
                />
                <FieldError message={errors.name?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="store-phone">联系电话 *</Label>
                <Input
                  id="store-phone"
                  placeholder="例如：021-64381234"
                  aria-invalid={Boolean(errors.phone)}
                  {...register("phone")}
                />
                <FieldError message={errors.phone?.message} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold tracking-tight">门店地址</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">
                地图选点会自动回填省市区和详细地址，也可以按省、市、区县逐级选择或输入搜索。
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="store-province">省份</Label>
                <Controller
                  control={control}
                  name="province"
                  render={({ field }) => (
                    <CustomSelect
                      id="store-province"
                      options={provinceOptions}
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue("city", "", { shouldDirty: true });
                        setValue("district", "", { shouldDirty: true });
                      }}
                      placeholder="请选择省份"
                      placeholderSelectable={false}
                      searchable
                      searchPlaceholder="搜索省份"
                    />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="store-city">城市</Label>
                <Controller
                  control={control}
                  name="city"
                  render={({ field }) => (
                    <CustomSelect
                      id="store-city"
                      options={cityOptions}
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue("district", "", { shouldDirty: true });
                      }}
                      placeholder={province ? "请选择城市" : "请先选择省份"}
                      placeholderSelectable={false}
                      searchable
                      searchPlaceholder="搜索城市"
                      disabled={!province}
                    />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="store-district">区县</Label>
                <Controller
                  control={control}
                  name="district"
                  render={({ field }) => (
                    <CustomSelect
                      id="store-district"
                      options={districtOptions}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={city ? "请选择区县" : "请先选择城市"}
                      placeholderSelectable={false}
                      searchable
                      searchPlaceholder="搜索区县"
                      disabled={!city}
                    />
                  )}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="store-detail">详细地址 *</Label>
              <Textarea
                id="store-detail"
                placeholder="街道、门牌号、楼栋与房间号"
                className="min-h-20"
                aria-invalid={Boolean(errors.detailAddress)}
                {...register("detailAddress")}
              />
              <FieldError message={errors.detailAddress?.message} />
            </div>
            {formattedAddress ? (
              <p className="rounded-lg bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                地图地址：{formattedAddress}
              </p>
            ) : null}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold tracking-tight">配送设置</h3>
            <div className="space-y-1.5">
              <Label htmlFor="store-radius">配送半径（公里）*</Label>
              <Input
                id="store-radius"
                type="number"
                step="0.1"
                min={0.5}
                max={200}
                aria-invalid={Boolean(errors.deliveryRadiusKm)}
                {...register("deliveryRadiusKm", { valueAsNumber: true })}
              />
              <FieldError message={errors.deliveryRadiusKm?.message} />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                门店展示顺序在店铺列表中长按卡片拖动调整，新增店铺会排在最后。
              </p>
            </div>
            <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 px-3 py-3">
              <div>
                <p className="text-sm font-medium">营业状态</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {enabled
                    ? "顾客下单时可以选择这家门店。"
                    : "停用后不会出现在顾客可选的配送门店中。"}
                </p>
              </div>
              <Controller
                control={control}
                name="enabled"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label="营业状态"
                  />
                )}
              />
            </div>
          </section>
        </div>

        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MapPinned className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold tracking-tight">地图选点</h3>
              <p className="text-[11px] text-muted-foreground">
                点击地图或拖动标记，记录门店位置。
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              id="store-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="搜索地点，例如：上海市徐汇区衡山路88号"
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              loading={searching}
              onClick={() => void handleSearch()}
            >
              <Search className="h-3.5 w-3.5" />
              搜索
            </Button>
          </div>
          <AMapLocationPicker
            longitude={longitude}
            latitude={latitude}
            province={province}
            city={city}
            district={district}
            detailAddress={detailAddress}
            deliveryRadiusKm={deliveryRadiusKm}
            onPick={applyPicked}
            height={360}
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              {hasCoordinate
                ? `坐标 ${longitude!.toFixed(6)}, ${latitude!.toFixed(6)}`
                : "尚未选择地图坐标"}
            </span>
            {hasCoordinate || hasAddressText ? (
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={clearLocation}
              >
                清除选点与地址
              </button>
            ) : null}
          </div>
          <FieldError message={errors.longitude?.message} />
        </section>
      </form>
    </Dialog>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}
