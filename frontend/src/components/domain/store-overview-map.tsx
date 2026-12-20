import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2, MapPinned } from "lucide-react";
import {
  coordinateOf,
  loadAMap,
  mapStyleUrl,
  resolveAccentColor,
  type AMapCircle,
  type AMapMap,
  type AMapMarker,
  type AMapNamespace,
} from "@/lib/amap";
import { cn } from "@/lib/cn";
import { useMapSnapPreference } from "@/hooks/queries";
import { useMapToolkit } from "@/hooks/use-map-toolkit";
import { MapAnnotationDetailDialog, MapAnnotationDraftDialog } from "@/components/domain/map-annotation-dialogs";
import { MapToolbar } from "@/components/domain/map-toolbar";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/stores/toast";
import { useThemeStore } from "@/stores/theme";
import type { StoreVO } from "@/types/api";

const DEFAULT_ZOOM = 12;

function createStoreMarkerContent(store: StoreVO) {
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "4px";
  wrapper.style.pointerEvents = "none";

  const label = document.createElement("span");
  label.textContent = store.name;
  label.title = store.name;
  label.style.maxWidth = "190px";
  label.style.overflow = "hidden";
  label.style.textOverflow = "ellipsis";
  label.style.whiteSpace = "nowrap";
  label.style.borderRadius = "999px";
  label.style.background = "var(--card)";
  label.style.color = "var(--foreground)";
  label.style.border = "1px solid var(--border)";
  label.style.padding = "2px 7px";
  label.style.fontSize = "10px";
  label.style.fontWeight = "600";
  label.style.lineHeight = "1.2";
  label.style.boxShadow = "0 1px 4px rgb(15 23 42 / 0.18)";

  const pin = document.createElement("span");
  pin.className = "motion-map-marker";
  pin.textContent = store.enabled === 1 ? "营" : "停";
  pin.style.display = "flex";
  pin.style.width = "30px";
  pin.style.height = "30px";
  pin.style.alignItems = "center";
  pin.style.justifyContent = "center";
  pin.style.borderRadius = "999px";
  pin.style.background =
    store.enabled === 1 ? "var(--primary)" : "var(--muted-foreground)";
  pin.style.color =
    store.enabled === 1 ? "var(--primary-foreground)" : "var(--card)";
  pin.style.border = "2px solid var(--card)";
  pin.style.fontSize = "12px";
  pin.style.fontWeight = "700";
  pin.style.boxShadow = "0 2px 8px rgb(15 23 42 / 0.28)";

  wrapper.append(label, pin);
  return wrapper;
}

interface StoreOverviewMapProps {
  stores: StoreVO[];
  height?: number;
  className?: string;
}

export function StoreOverviewMap({
  stores,
  height = 460,
  className,
}: StoreOverviewMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<AMapMap | null>(null);
  const amapRef = useRef<AMapNamespace | null>(null);
  const baseOverlaysRef = useRef<unknown[]>([]);
  const markersRef = useRef<AMapMarker[]>([]);
  const circlesRef = useRef<AMapCircle[]>([]);
  const circleSignatureRef = useRef("");
  const locatedStoresRef = useRef<StoreVO[]>([]);
  const showDeliveryRadiusRef = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const themeAccent = useThemeStore((state) => state.accent);
  const customAccent = useThemeStore((state) => state.customAccent);
  const themeMode = useThemeStore((state) => state.mode);
  const {
    showDeliveryRadius,
    setShowDeliveryRadius,
    isSaving: isSavingRadius,
  } = useMapSnapPreference();
  const fitBaseView = useCallback(() => {
    const map = mapRef.current;
    const overlays = baseOverlaysRef.current;
    if (!map || overlays.length === 0) return;
    map.setFitView?.(overlays, false, [90, 70, 60, 60], 15);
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
    handleMapClick,
    search,
    locate,
    resetView,
    submitAnnotation,
    deleteAnnotation,
  } = useMapToolkit(mapRef, amapRef, {
    ready: status === "ready",
    fitView: fitBaseView,
  });

  const handleMapClickRef = useRef(handleMapClick);
  useEffect(() => {
    handleMapClickRef.current = handleMapClick;
  }, [handleMapClick]);

  const locatedStores = useMemo(
    () =>
      stores.filter(
        (store) =>
          typeof store.longitude === "number" &&
          typeof store.latitude === "number" &&
          Number.isFinite(store.longitude) &&
          Number.isFinite(store.latitude),
      ),
    [stores],
  );
  const missingCount = stores.length - locatedStores.length;
  const hasRadiusStores = useMemo(
    () => locatedStores.some((store) => store.deliveryRadiusKm > 0),
    [locatedStores],
  );
  const radiusStores = useMemo(
    () =>
      showDeliveryRadius
        ? locatedStores.filter((store) => store.deliveryRadiusKm > 0)
        : [],
    [locatedStores, showDeliveryRadius],
  );

  useEffect(() => {
    locatedStoresRef.current = locatedStores;
  }, [locatedStores]);
  useEffect(() => {
    showDeliveryRadiusRef.current = showDeliveryRadius;
  }, [showDeliveryRadius]);

  const syncCircles = useCallback(
    (options?: { force?: boolean; fit?: boolean }) => {
      const map = mapRef.current;
      const amap = amapRef.current;
      if (!map || !amap) return;
      const show = showDeliveryRadiusRef.current;
      const accentColor = resolveAccentColor();
      const targets = show
        ? locatedStoresRef.current.filter((store) => store.deliveryRadiusKm > 0)
        : [];
      const signature = `${show ? "1" : "0"}|${accentColor}|${targets
        .map(
          (store) =>
            `${store.id}:${store.deliveryRadiusKm}:${store.longitude}:${store.latitude}`,
        )
        .join(",")}`;
      if (!options?.force && signature === circleSignatureRef.current) return;

      circlesRef.current.forEach((circle) => circle.setMap(null));
      circlesRef.current = [];
      const Circle = amap.Circle;
      if (Circle && targets.length > 0) {
        circlesRef.current = targets.map((store) => {
          const circle = new Circle({
            center: [store.longitude, store.latitude],
            radius: store.deliveryRadiusKm * 1000,
            strokeColor: accentColor,
            strokeWeight: 1.5,
            strokeOpacity: 0.85,
            fillColor: accentColor,
            fillOpacity: 0.15,
            zIndex: 90,
            bubble: true,
          });
          circle.setMap(map);
          return circle;
        });
      }
      circleSignatureRef.current = signature;
      baseOverlaysRef.current = [...markersRef.current, ...circlesRef.current];
      if (options?.fit) {
        const overlays = baseOverlaysRef.current;
        if (overlays.length > 0) {
          map.setFitView?.(overlays, false, [90, 70, 60, 60], 15);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (locatedStores.length === 0) return;
    let disposed = false;
    let map: AMapMap | null = null;
    let observer: ResizeObserver | null = null;
    const container = containerRef.current;
    if (!container) return;

    setStatus("loading");
    void loadAMap()
      .then((amap) => {
        if (disposed) return;
        amapRef.current = amap;
        const first = locatedStores[0];
        map = new amap.Map(container, {
          zoom: DEFAULT_ZOOM,
          center: [first.longitude, first.latitude],
          mapStyle: mapStyleUrl(),
          viewMode: "2D",
          resizeEnable: true,
          dragEnable: true,
          zoomEnable: true,
          doubleClickZoom: true,
          scrollWheel: true,
        });
        markersRef.current = locatedStores.map(
          (store) =>
            new amap.Marker({
              map,
              position: [store.longitude, store.latitude],
              anchor: "bottom-center",
              title: store.enabled === 1 ? store.name : `${store.name}（已停用）`,
              content: createStoreMarkerContent(store),
              zIndex: store.enabled === 1 ? 120 : 110,
            }),
        );
        map.on("click", (event) => {
          const [longitude, latitude] = coordinateOf(event.lnglat);
          handleMapClickRef.current(longitude, latitude);
        });
        observer = new ResizeObserver(() => map?.resize());
        observer.observe(container);
        mapRef.current = map;
        syncCircles({ force: true, fit: true });
        setStatus("ready");
      })
      .catch(() => {
        if (!disposed) setStatus("error");
      });

    return () => {
      disposed = true;
      observer?.disconnect();
      mapRef.current = null;
      amapRef.current = null;
      markersRef.current.forEach((marker) => marker.setMap(null));
      circlesRef.current.forEach((circle) => circle.setMap(null));
      markersRef.current = [];
      circlesRef.current = [];
      circleSignatureRef.current = "";
      baseOverlaysRef.current = [];
      map?.destroy();
    };
  }, [locatedStores, syncCircles]);

  useEffect(() => {
    if (status !== "ready") return;
    mapRef.current?.setMapStyle?.(mapStyleUrl());
  }, [status, themeAccent, customAccent, themeMode]);

  useEffect(() => {
    if (status !== "ready") return;
    syncCircles();
  }, [status, showDeliveryRadius, themeAccent, customAccent, themeMode, syncCircles]);

  if (locatedStores.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 text-center",
          className,
        )}
        style={{ minHeight: height }}
      >
        <MapPinned className="h-7 w-7 text-muted-foreground opacity-50" />
        <p className="text-sm font-medium">暂无可显示的门店坐标</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          请编辑门店并在地图上选点，保存后门店会出现在这里。
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {status === "ready" ? (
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
        aria-label="全部门店地图"
      >
        <div
          ref={containerRef}
          className={cn("h-full w-full", annotationMode ? "cursor-crosshair" : undefined)}
        />
        {status === "loading" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/80 text-xs text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            正在加载门店地图…
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/92 px-4 text-center">
            <AlertCircle className="h-6 w-6 text-warning" />
            <p className="text-sm font-medium">地图暂时不可用</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              请检查高德地图配置，门店坐标与门店信息仍保存在列表中。
            </p>
          </div>
        ) : null}
        {status === "ready" ? (
          <>
            <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col gap-1 rounded-lg bg-card/92 px-2.5 py-1.5 text-[11px] text-muted-foreground shadow-sm">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                营业中
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-muted-foreground" />
                已停用
              </span>
              {radiusStores.length > 0 ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full border border-primary bg-primary/15" />
                  配送范围
                </span>
              ) : null}
            </div>
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-card/92 px-2.5 py-1 text-[11px] text-muted-foreground shadow-sm">
              共 {locatedStores.length} 家门店
              {missingCount > 0 ? ` · ${missingCount} 家未标注` : ""} · 拖动查看
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-2 rounded-lg bg-card/92 px-2.5 py-1.5 text-[11px] shadow-sm">
              <span className="text-muted-foreground">配送范围</span>
              <Switch
                id="store-overview-radius"
                checked={showDeliveryRadius}
                onCheckedChange={setShowDeliveryRadius}
                disabled={!hasRadiusStores || isSavingRadius}
                label="显示配送范围"
              />
            </div>
          </>
        ) : null}
      </div>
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
    </div>
  );
}
