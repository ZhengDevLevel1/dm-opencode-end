import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
  geocodeAddress,
  getCurrentPosition,
  type AMapMap,
  type AMapMarker,
  type AMapNamespace,
} from "@/lib/amap";
import {
  useCreateMapAnnotationMutation,
  useDeleteMapAnnotationMutation,
  useMapAnnotationsQuery,
} from "@/hooks/queries";
import type { MapAnnotationSaveRequest, MapAnnotationVO } from "@/types/api";

const EMPTY_ANNOTATIONS: MapAnnotationVO[] = [];
const MARKER_CLICK_GUARD_MS = 350;

function createTransientMarkerContent(label: string) {
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "4px";
  wrapper.style.pointerEvents = "none";

  const text = document.createElement("span");
  text.textContent = label;
  text.style.whiteSpace = "nowrap";
  text.style.borderRadius = "999px";
  text.style.background = "var(--card)";
  text.style.color = "var(--foreground)";
  text.style.border = "1px solid var(--border)";
  text.style.padding = "2px 6px";
  text.style.fontSize = "10px";
  text.style.fontWeight = "600";
  text.style.lineHeight = "1.2";
  text.style.boxShadow = "0 1px 4px rgb(15 23 42 / 0.18)";

  const pin = document.createElement("span");
  pin.textContent = "定";
  pin.style.display = "flex";
  pin.style.width = "30px";
  pin.style.height = "30px";
  pin.style.alignItems = "center";
  pin.style.justifyContent = "center";
  pin.style.borderRadius = "999px";
  pin.style.background = "var(--primary)";
  pin.style.color = "var(--primary-foreground)";
  pin.style.border = "2px solid var(--card)";
  pin.style.fontSize = "12px";
  pin.style.fontWeight = "700";
  pin.style.boxShadow = "0 2px 8px rgb(15 23 42 / 0.28)";

  wrapper.append(text, pin);
  return wrapper;
}

function createAnnotationMarkerContent(annotation: MapAnnotationVO) {
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "4px";
  wrapper.style.pointerEvents = "auto";
  wrapper.style.cursor = "pointer";

  const label = document.createElement("span");
  label.textContent = annotation.name;
  label.title = annotation.name;
  label.style.maxWidth = "160px";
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
  pin.textContent = "标";
  pin.style.display = "flex";
  pin.style.width = "30px";
  pin.style.height = "30px";
  pin.style.alignItems = "center";
  pin.style.justifyContent = "center";
  pin.style.borderRadius = "999px";
  pin.style.background = "var(--flower-rose)";
  pin.style.color = "var(--primary-foreground)";
  pin.style.border = "2px solid var(--card)";
  pin.style.fontSize = "12px";
  pin.style.fontWeight = "700";
  pin.style.boxShadow = "0 2px 8px rgb(15 23 42 / 0.28)";

  wrapper.append(label, pin);
  return wrapper;
}

interface MapToolkitOptions {
  ready: boolean;
  enabled?: boolean;
  annotationEnabled?: boolean;
  fitView: () => void;
}

export function useMapToolkit(
  mapRef: RefObject<AMapMap | null>,
  amapRef: RefObject<AMapNamespace | null>,
  { ready, enabled = true, annotationEnabled = true, fitView }: MapToolkitOptions,
) {
  const annotationQuery = useMapAnnotationsQuery(enabled && annotationEnabled);
  const createMutation = useCreateMapAnnotationMutation();
  const deleteMutation = useDeleteMapAnnotationMutation();
  const annotations = annotationQuery.data ?? EMPTY_ANNOTATIONS;
  const fitViewRef = useRef(fitView);
  const transientMarkerRef = useRef<AMapMarker | null>(null);
  const markClickAtRef = useRef(0);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [annotationMode, setAnnotationModeState] = useState(false);
  const [draftCoordinate, setDraftCoordinate] = useState<[number, number] | null>(null);
  const [selectedAnnotation, setSelectedAnnotation] = useState<MapAnnotationVO | null>(null);
  const [hint, setHint] = useState("");

  useEffect(() => {
    fitViewRef.current = fitView;
  }, [fitView]);

  useEffect(() => {
    if (ready) return;
    transientMarkerRef.current = null;
  }, [ready]);

  useEffect(
    () => () => {
      transientMarkerRef.current?.setMap(null);
      transientMarkerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!ready || !enabled || !annotationEnabled) return;
    const map = mapRef.current;
    const amap = amapRef.current;
    if (!map || !amap || annotations.length === 0) return;
    const markers = annotations.map((annotation) => {
      const marker = new amap.Marker({
        map,
        position: [annotation.longitude, annotation.latitude],
        anchor: "bottom-center",
        title: annotation.name,
        content: createAnnotationMarkerContent(annotation),
        zIndex: 180,
      });
      marker.on("click", () => {
        markClickAtRef.current = Date.now();
        setSelectedAnnotation(annotation);
      });
      return marker;
    });
    return () => {
      markers.forEach((marker) => marker.setMap(null));
    };
  }, [amapRef, annotationEnabled, annotations, enabled, mapRef, ready]);

  const showTransient = useCallback(
    (position: [number, number], label: string) => {
      const map = mapRef.current;
      const amap = amapRef.current;
      if (!map || !amap) return;
      transientMarkerRef.current?.setMap(null);
      const marker = new amap.Marker({
        map,
        position,
        anchor: "bottom-center",
        title: label,
        content: createTransientMarkerContent(label),
        zIndex: 300,
      });
      transientMarkerRef.current = marker;
      map.setCenter(position);
      if (map.getZoom() < 14) map.setZoom(15);
    },
    [amapRef, mapRef],
  );

  const clearTransient = useCallback(() => {
    transientMarkerRef.current?.setMap(null);
    transientMarkerRef.current = null;
    setHint("");
  }, []);

  const resetView = useCallback(() => {
    clearTransient();
    setAnnotationModeState(false);
    setDraftCoordinate(null);
    setSelectedAnnotation(null);
    fitViewRef.current();
  }, [clearTransient]);

  const toggleAnnotation = useCallback(() => {
    if (!annotationEnabled) return;
    const next = !annotationMode;
    setAnnotationModeState(next);
    setDraftCoordinate(null);
    setHint(next ? "请在地图上点击要添加标注的位置" : "");
  }, [annotationEnabled, annotationMode]);

  const suppressMapClick = useCallback(() => {
    markClickAtRef.current = Date.now();
  }, []);

  const handleMapClick = useCallback(
    (longitude: number, latitude: number) => {
      if (!enabled || !annotationEnabled || !annotationMode) return;
      if (Date.now() - markClickAtRef.current < MARKER_CLICK_GUARD_MS) return;
      setAnnotationModeState(false);
      setDraftCoordinate([longitude, latitude]);
      setHint("已选择标注位置，请填写名称和备注。");
    },
    [annotationEnabled, annotationMode, enabled],
  );

  const search = useCallback(
    async (query: string) => {
      const amap = amapRef.current;
      if (!amap) {
        setHint("地图尚未加载完成，请稍后再试。");
        return;
      }
      setSearching(true);
      setHint("");
      try {
        const picked = await geocodeAddress(amap, query);
        if (!picked) {
          setHint(`未找到“${query}”对应的位置。`);
          return;
        }
        showTransient(
          [picked.longitude, picked.latitude],
          picked.formattedAddress || "搜索位置",
        );
        setHint(`已定位：${picked.formattedAddress || query}`);
      } finally {
        setSearching(false);
      }
    },
    [amapRef, showTransient],
  );

  const locate = useCallback(async () => {
    const amap = amapRef.current;
    if (!amap) {
      setHint("地图尚未加载完成，请稍后再试。");
      return;
    }
    setLocating(true);
    setHint("");
    try {
      const position = await getCurrentPosition(amap);
      if (!position) {
        setHint("获取当前位置失败，请允许浏览器定位权限。");
        return;
      }
      showTransient(position, "当前位置");
      setHint("已定位到当前位置。");
    } finally {
      setLocating(false);
    }
  }, [amapRef, showTransient]);

  const submitAnnotation = useCallback(
    async (values: MapAnnotationSaveRequest) => {
      const created = await createMutation.mutateAsync(values);
      setDraftCoordinate(null);
      setHint(`已保存标注“${created.name}”。`);
    },
    [createMutation],
  );

  const deleteAnnotation = useCallback(
    async (annotation: MapAnnotationVO) => {
      await deleteMutation.mutateAsync(annotation.id);
      setSelectedAnnotation((current) => (current?.id === annotation.id ? null : current));
      setHint("标注点已删除。");
    },
    [deleteMutation],
  );

  return {
    annotations,
    annotationsLoading: annotationQuery.isLoading,
    annotationMode,
    annotationCount: annotations.length,
    draftCoordinate,
    selectedAnnotation,
    searching,
    locating,
    hint,
    isCreating: createMutation.isPending,
    isDeleting: deleteMutation.isPending,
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
  };
}
