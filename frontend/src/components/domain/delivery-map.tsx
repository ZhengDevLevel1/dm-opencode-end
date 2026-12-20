import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  LocateFixed,
  MapPinned,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  coordinateOf,
  loadAMap,
  mapStyleUrl,
  type AMapMap,
  type AMapMarker,
  type AMapNamespace,
} from "@/lib/amap";
import { distanceKm } from "@/lib/geo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useMapToolkit } from "@/hooks/use-map-toolkit";
import { MapAnnotationDetailDialog, MapAnnotationDraftDialog } from "@/components/domain/map-annotation-dialogs";
import { MapToolbar } from "@/components/domain/map-toolbar";
import { toast } from "@/stores/toast";
import type { AddressVO, StoreVO } from "@/types/api";

const DEFAULT_ZOOM = 16;
const MIN_ZOOM = 5;
const MAX_ZOOM = 20;

interface MarkerContentOptions {
  offsetX?: number;
  label?: string;
  selected?: boolean;
  clickable?: boolean;
}

interface MarkerContentHandle {
  wrapper: HTMLDivElement;
  setSelected: (selected: boolean) => void;
}

interface DeliveryMarkerEntry {
  kind: "store" | "receiver";
  id?: number;
  selected: boolean;
  baseZIndex: number;
  selectedZIndex: number;
  marker: AMapMarker;
  setSelected: (selected: boolean) => void;
}

function createMarkerContent(
  kind: "store" | "receiver",
  { offsetX = 0, label, selected = false, clickable }: MarkerContentOptions = {},
): MarkerContentHandle {
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "4px";
  wrapper.style.pointerEvents = clickable ? "auto" : "none";
  if (clickable) wrapper.style.cursor = "pointer";
  if (offsetX !== 0) {
    wrapper.style.transform = `translateX(${offsetX}px)`;
  }

  const text = document.createElement("span");
  text.textContent = label || (kind === "store" ? "发货门店" : "收货地址");
  text.title = text.textContent;
  text.style.maxWidth = "170px";
  text.style.overflow = "hidden";
  text.style.textOverflow = "ellipsis";
  text.style.whiteSpace = "nowrap";
  text.style.borderRadius = "999px";
  text.style.border = "1px solid var(--border)";
  text.style.padding = "2px 6px";
  text.style.fontSize = "10px";
  text.style.fontWeight = "600";
  text.style.lineHeight = "1.2";
  text.style.boxShadow = "0 1px 4px rgb(15 23 42 / 0.18)";

  const pin = document.createElement("span");
  pin.className = "motion-map-marker";
  pin.textContent = kind === "store" ? "店" : "收";
  pin.style.display = "flex";
  pin.style.alignItems = "center";
  pin.style.justifyContent = "center";
  pin.style.borderRadius = "999px";
  pin.style.background = kind === "store" ? "var(--primary)" : "var(--flower-rose)";
  pin.style.color = "var(--primary-foreground)";
  pin.style.fontSize = "12px";
  pin.style.fontWeight = "700";

  const setSelected = (nextSelected: boolean) => {
    text.style.background = nextSelected ? "var(--primary)" : "var(--card)";
    text.style.color = nextSelected ? "var(--primary-foreground)" : "var(--foreground)";
    pin.style.width = nextSelected ? "34px" : "30px";
    pin.style.height = nextSelected ? "34px" : "30px";
    pin.style.border = nextSelected ? "3px solid var(--card)" : "2px solid var(--card)";
    pin.style.boxShadow = nextSelected
      ? "0 0 0 2px var(--primary), 0 3px 10px rgb(15 23 42 / 0.35)"
      : "0 2px 8px rgb(15 23 42 / 0.28)";
  };
  setSelected(selected);

  wrapper.append(text, pin);
  return { wrapper, setSelected };
}

interface DeliveryMapProps {
  longitude?: number;
  latitude?: number;
  address?: string;
  storeLongitude?: number;
  storeLatitude?: number;
  storeAddress?: string;
  stores?: StoreVO[];
  addresses?: AddressVO[];
  selectedStoreId?: number;
  selectedAddressId?: number;
  onSelectStore?: (id: number) => void;
  onSelectAddress?: (id: number) => void;
  enableTools?: boolean;
  enableAnnotations?: boolean;
  height?: number;
  className?: string;
}

export function DeliveryMap({
  longitude,
  latitude,
  address,
  storeLongitude,
  storeLatitude,
  storeAddress,
  stores,
  addresses,
  selectedStoreId,
  selectedAddressId,
  onSelectStore,
  onSelectAddress,
  enableTools = false,
  enableAnnotations = true,
  height = 260,
  className,
}: DeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<AMapMap | null>(null);
  const amapRef = useRef<AMapNamespace | null>(null);
  const baseOverlaysRef = useRef<unknown[]>([]);
  const markerEntriesRef = useRef<DeliveryMarkerEntry[]>([]);
  const selectedAddressIdRef = useRef(selectedAddressId);
  const selectedStoreIdRef = useRef(selectedStoreId);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);

  const hasCoordinate = typeof longitude === "number" && typeof latitude === "number";
  const hasStoreCoordinate =
    typeof storeLongitude === "number" && typeof storeLatitude === "number";
  const locatedStores = useMemo(
    () =>
      (stores ?? []).filter(
        (store) =>
          typeof store.longitude === "number" &&
          typeof store.latitude === "number" &&
          Number.isFinite(store.longitude) &&
          Number.isFinite(store.latitude),
      ),
    [stores],
  );
  const locatedAddresses = useMemo(
    () =>
      (addresses ?? []).filter(
        (item) =>
          typeof item.longitude === "number" &&
          typeof item.latitude === "number" &&
          Number.isFinite(item.longitude) &&
          Number.isFinite(item.latitude),
      ),
    [addresses],
  );
  const showStoreList = locatedStores.length > 0;
  const showAddressList = locatedAddresses.length > 0;
  const hasStoreLayer = hasStoreCoordinate || showStoreList;
  const hasReceiverLayer = hasCoordinate || showAddressList;
  const canRender = hasReceiverLayer || hasStoreLayer;

  const onSelectStoreRef = useRef(onSelectStore);
  const onSelectAddressRef = useRef(onSelectAddress);
  useEffect(() => {
    onSelectStoreRef.current = onSelectStore;
  }, [onSelectStore]);
  useEffect(() => {
    onSelectAddressRef.current = onSelectAddress;
  }, [onSelectAddress]);
  useEffect(() => {
    selectedAddressIdRef.current = selectedAddressId;
  }, [selectedAddressId]);
  useEffect(() => {
    selectedStoreIdRef.current = selectedStoreId;
  }, [selectedStoreId]);

  const fitBaseView = useCallback(() => {
    const map = mapRef.current;
    const overlays = baseOverlaysRef.current;
    if (!map || overlays.length === 0) return;
    map.setFitView?.(overlays, false, [90, 70, 60, 60], 16);
  }, []);
  const {
    annotationMode,
    annotationCount,
    draftCoordinate,
    selectedAnnotation,
    searching,
    locating,
    hint,
    isCreating,
    isDeleting,
    setDraftCoordinate,
    setSelectedAnnotation,
    toggleAnnotation,
    suppressMapClick,
    handleMapClick,
    search,
    locate,
    resetView,
    submitAnnotation,
    deleteAnnotation,
  } = useMapToolkit(mapRef, amapRef, {
    ready: status === "ready",
    enabled: enableTools,
    annotationEnabled: enableTools && enableAnnotations,
    fitView: fitBaseView,
  });

  const handleMapClickRef = useRef(handleMapClick);
  useEffect(() => {
    handleMapClickRef.current = handleMapClick;
  }, [handleMapClick]);

  const markersOverlap =
    hasCoordinate &&
    hasStoreCoordinate &&
    distanceKm(
      storeLongitude as number,
      storeLatitude as number,
      longitude as number,
      latitude as number,
    ) < 0.05;

  useEffect(() => {
    if (!canRender) return;
    let disposed = false;
    let map: AMapMap | null = null;
    const markers: AMapMarker[] = [];
    const entries: DeliveryMarkerEntry[] = [];
    const container = containerRef.current;
    if (!container) return;

    setStatus("loading");
    setZoom(DEFAULT_ZOOM);
    void loadAMap()
      .then((amap) => {
        if (disposed) return;
        amapRef.current = amap;
        const fallback: [number, number] | null = hasCoordinate
          ? [longitude as number, latitude as number]
          : locatedAddresses.length > 0
            ? [locatedAddresses[0].longitude as number, locatedAddresses[0].latitude as number]
            : locatedStores.length > 0
              ? [locatedStores[0].longitude, locatedStores[0].latitude]
              : null;
        if (!fallback) return;
        map = new amap.Map(container, {
          zoom: DEFAULT_ZOOM,
          center: fallback,
          mapStyle: mapStyleUrl(),
          viewMode: "2D",
          resizeEnable: true,
          dragEnable: true,
          zoomEnable: true,
          doubleClickZoom: true,
          scrollWheel: true,
        });
        if (hasCoordinate && !showAddressList) {
          const content = createMarkerContent("receiver", {
            label: "收货地址",
            offsetX: markersOverlap ? 28 : 0,
          });
          const marker = new amap.Marker({
            map,
            position: [longitude as number, latitude as number],
            anchor: "bottom-center",
            title: address || "收货地址",
            content: content.wrapper,
            zIndex: 130,
          });
          markers.push(marker);
          entries.push({
            kind: "receiver",
            selected: false,
            baseZIndex: 130,
            selectedZIndex: 130,
            marker,
            setSelected: content.setSelected,
          });
        }
        if (hasStoreCoordinate && !showStoreList) {
          const content = createMarkerContent("store", {
            label: "发货门店",
            offsetX: markersOverlap ? -28 : 0,
          });
          const marker = new amap.Marker({
            map,
            position: [storeLongitude as number, storeLatitude as number],
            anchor: "bottom-center",
            title: storeAddress || "发货门店",
            content: content.wrapper,
            zIndex: 120,
          });
          markers.push(marker);
          entries.push({
            kind: "store",
            selected: false,
            baseZIndex: 120,
            selectedZIndex: 120,
            marker,
            setSelected: content.setSelected,
          });
        }
        const baseStoreVisible = hasStoreCoordinate && !showStoreList;
        const baseReceiverVisible = hasCoordinate && !showAddressList;
        const baseStoreOverlapsAddress = (item: AddressVO) =>
          baseStoreVisible &&
          distanceKm(
            storeLongitude as number,
            storeLatitude as number,
            item.longitude as number,
            item.latitude as number,
          ) < 0.05;
        const baseReceiverOverlapsStore = (store: StoreVO) =>
          baseReceiverVisible &&
          distanceKm(
            longitude as number,
            latitude as number,
            store.longitude,
            store.latitude,
          ) < 0.05;

        locatedAddresses.forEach((item) => {
          const selected = selectedAddressIdRef.current === item.id;
          const overlapsStore =
            baseStoreOverlapsAddress(item) ||
            locatedStores.some(
              (store) =>
                distanceKm(
                  store.longitude,
                  store.latitude,
                  item.longitude as number,
                  item.latitude as number,
                ) < 0.05,
            );
          const content = createMarkerContent("receiver", {
            label: item.label || item.receiverName || "收货地址",
            selected,
            clickable: Boolean(onSelectAddressRef.current),
            offsetX: overlapsStore ? 56 : 0,
          });
          const marker = new amap.Marker({
            map,
            position: [item.longitude as number, item.latitude as number],
            anchor: "bottom-center",
            title: item.fullAddress || "收货地址",
            content: content.wrapper,
            zIndex: selected ? 170 : 160,
          });
          marker.on("click", () => {
            suppressMapClick();
            onSelectAddressRef.current?.(item.id);
          });
          markers.push(marker);
          entries.push({
            kind: "receiver",
            id: item.id,
            selected,
            baseZIndex: 160,
            selectedZIndex: 170,
            marker,
            setSelected: content.setSelected,
          });
        });
        locatedStores.forEach((store) => {
          const selected = selectedStoreIdRef.current === store.id;
          const overlapsAddress =
            baseReceiverOverlapsStore(store) ||
            locatedAddresses.some(
              (item) =>
                distanceKm(
                  store.longitude,
                  store.latitude,
                  item.longitude as number,
                  item.latitude as number,
                ) < 0.05,
            );
          const content = createMarkerContent("store", {
            label: store.name,
            selected,
            clickable: Boolean(onSelectStoreRef.current),
            offsetX: overlapsAddress ? -56 : 0,
          });
          const marker = new amap.Marker({
            map,
            position: [store.longitude, store.latitude],
            anchor: "bottom-center",
            title: store.fullAddress || store.detailAddress || store.name,
            content: content.wrapper,
            zIndex: selected ? 145 : 125,
          });
          marker.on("click", () => {
            suppressMapClick();
            onSelectStoreRef.current?.(store.id);
          });
          markers.push(marker);
          entries.push({
            kind: "store",
            id: store.id,
            selected,
            baseZIndex: 125,
            selectedZIndex: 145,
            marker,
            setSelected: content.setSelected,
          });
        });
        map.on("click", (event) => {
          const [clickLongitude, clickLatitude] = coordinateOf(event.lnglat);
          handleMapClickRef.current(clickLongitude, clickLatitude);
        });
        markerEntriesRef.current = entries;
        baseOverlaysRef.current = markers;
        if (markers.length > 1) {
          map.setFitView?.(markers, false, [90, 70, 60, 60], 16);
        } else {
          map.setCenter(fallback);
        }
        mapRef.current = map;
        map.on("zoomend", () => {
          if (disposed) return;
          setZoom(map?.getZoom() ?? DEFAULT_ZOOM);
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!disposed) setStatus("error");
      });

    return () => {
      disposed = true;
      mapRef.current = null;
      amapRef.current = null;
      markerEntriesRef.current = [];
      baseOverlaysRef.current = [];
      markers.forEach((marker) => marker.setMap(null));
      map?.destroy();
    };
  }, [
    address,
    canRender,
    hasCoordinate,
    hasStoreCoordinate,
    latitude,
    locatedAddresses,
    locatedStores,
    longitude,
    markersOverlap,
    showAddressList,
    showStoreList,
    storeAddress,
    storeLatitude,
    storeLongitude,
    suppressMapClick,
  ]);

  useEffect(() => {
    if (status !== "ready") return;
    markerEntriesRef.current.forEach((entry) => {
      if (entry.id === undefined) return;
      const selected =
        entry.kind === "receiver"
          ? entry.id === selectedAddressId
          : entry.id === selectedStoreId;
      if (entry.selected === selected) return;
      entry.selected = selected;
      entry.setSelected(selected);
      entry.marker.setzIndex?.(selected ? entry.selectedZIndex : entry.baseZIndex);
    });
  }, [selectedAddressId, selectedStoreId, status]);

  const changeZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, map.getZoom() + delta));
    map.setZoom(next);
    setZoom(next);
  };

  if (!canRender) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 text-center",
          className,
        )}
        style={{ minHeight: height }}
      >
        <MapPinned className="h-7 w-7 text-muted-foreground opacity-50" />
        <p className="text-sm font-medium">这笔订单没有地图坐标</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          订单可能创建于地址簿地图选点上线之前，请按上方文字地址配送。
        </p>
      </div>
    );
  }

  const controlClass =
    "border-border/60 bg-card/95 shadow-sm backdrop-blur hover:bg-card";

  return (
    <div className={cn("space-y-2", className)}>
      {enableTools && status === "ready" ? (
        <MapToolbar
          onSearch={search}
          onLocate={() => void locate()}
          onReset={resetView}
          onToggleAnnotation={toggleAnnotation}
          annotationMode={annotationMode}
          annotationCount={annotationCount}
          searching={searching}
          locating={locating}
          hint={hint}
        />
      ) : null}
      <div
        className="relative overflow-hidden rounded-xl border border-border/60 bg-muted/20"
        style={{ height }}
      >
        <div
          ref={containerRef}
          className={cn("h-full w-full", annotationMode ? "cursor-crosshair" : undefined)}
        />
        {status === "loading" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/80 text-xs text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            正在加载配送地图…
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/92 px-4 text-center">
            <AlertCircle className="h-6 w-6 text-warning" />
            <p className="text-sm font-medium">地图暂时不可用</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              请按收花信息中的文字地址配送，坐标仍已记录。
            </p>
          </div>
        ) : null}
        {status === "ready" ? (
          <>
            <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                className={controlClass}
                title="放大地图"
                aria-label="放大地图"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => changeZoom(1)}
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                className={controlClass}
                title="缩小地图"
                aria-label="缩小地图"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => changeZoom(-1)}
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                className={controlClass}
                title="回到送达位置"
                aria-label="回到送达位置"
                onClick={fitBaseView}
              >
                <LocateFixed className="h-4 w-4" />
              </Button>
            </div>
            {hasReceiverLayer && hasStoreLayer ? (
              <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col gap-1 rounded-lg bg-card/92 px-2.5 py-1.5 text-[11px] text-muted-foreground shadow-sm">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  发货门店
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-flower-rose" />
                  收货地址
                </span>
              </div>
            ) : null}
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-card/92 px-2.5 py-1 text-[11px] text-muted-foreground shadow-sm">
              拖动查看周边，滚轮或按钮缩放
            </div>
          </>
        ) : null}
      </div>
      {enableTools && enableAnnotations ? (
        <>
          <MapAnnotationDraftDialog
            open={Boolean(draftCoordinate)}
            onOpenChange={(open) => {
              if (!open) setDraftCoordinate(null);
            }}
            coordinate={draftCoordinate}
            onSubmit={submitAnnotation}
            submitting={isCreating}
          />
          <MapAnnotationDetailDialog
            annotation={selectedAnnotation}
            onOpenChange={(open) => {
              if (!open) setSelectedAnnotation(null);
            }}
            onDelete={async (annotation) => {
              try {
                await deleteAnnotation(annotation);
              } catch {
                toast.error("删除标注失败", "请稍后重试");
              }
            }}
            deleting={isDeleting}
          />
        </>
      ) : null}
    </div>
  );
}
