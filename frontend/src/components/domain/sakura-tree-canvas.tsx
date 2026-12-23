import { useEffect, useRef } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  NoToneMapping,
  Object3D,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  Shape,
  ShapeGeometry,
  ShaderChunk,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

import canopyUrl from "@/assets/hero/sakura-canopy.bin?url";
import petalsUrl from "@/assets/hero/sakura-petals.bin?url";
import trunkUrl from "@/assets/hero/sakura-trunk.bin?url";

const GEOMETRY_MAGIC = 0x31544b53;
const PETAL_TAU = Math.PI * 2;
const PETAL_COUNT_FALLING = 510;
const LEAF_TIME = 0;

interface SakuraBinaryAssets {
  trunk: ArrayBuffer;
  canopy: ArrayBuffer;
  petals: ArrayBuffer;
}

interface SakuraRuntimeAssets extends SakuraBinaryAssets {
  trunkCanvas: HTMLCanvasElement;
  canopyCanvas: HTMLCanvasElement;
}

interface ParsedGeometry {
  geometry: BufferGeometry;
}

let binaryAssetsPromise: Promise<SakuraBinaryAssets> | null = null;
let runtimeAssetsPromise: Promise<SakuraRuntimeAssets> | null = null;

async function fetchBinary(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}`);
  return response.arrayBuffer();
}

function loadBinaryAssets(): Promise<SakuraBinaryAssets> {
  if (!binaryAssetsPromise) {
    binaryAssetsPromise = Promise.all([
      fetchBinary(trunkUrl),
      fetchBinary(canopyUrl),
      fetchBinary(petalsUrl),
    ]).then(([trunk, canopy, petals]) => ({ trunk, canopy, petals }));
  }
  return binaryAssetsPromise;
}

function createSakuraTextureCanvases() {
  const canopyCanvas = document.createElement("canvas");
  canopyCanvas.width = 1024;
  canopyCanvas.height = 1024;
  const canopy = canopyCanvas.getContext("2d");
  const trunkCanvas = document.createElement("canvas");
  trunkCanvas.width = 256;
  trunkCanvas.height = 256;
  const trunk = trunkCanvas.getContext("2d");
  if (!canopy || !trunk) return null;

  let seed = 318427;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const range = (min: number, max: number) => min + (max - min) * random();
  const pick = <T,>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)];

  const drawBlossom = (
    x: number,
    y: number,
    scale: number,
    petalCount: number,
    color: string,
    centerColor: string,
  ) => {
    canopy.save();
    canopy.translate(x, y);
    canopy.rotate(range(0, PETAL_TAU));
    canopy.scale(scale, scale * range(0.69, 1));
    canopy.fillStyle = color;
    for (let index = 0; index < petalCount; index++) {
      canopy.rotate(PETAL_TAU / petalCount);
      canopy.beginPath();
      canopy.moveTo(0, 0);
      canopy.bezierCurveTo(-0.64, -0.56, -0.28, -1.2, 0, -0.87);
      canopy.bezierCurveTo(0.24, -1.2, 0.62, -0.61, 0, 0);
      canopy.fill();
    }
    canopy.fillStyle = centerColor;
    canopy.beginPath();
    canopy.arc(0, 0, 0.22, 0, PETAL_TAU);
    canopy.fill();
    canopy.fillStyle = "#ffe8ac";
    for (let dot = 0; dot < 5; dot++) {
      canopy.rotate(PETAL_TAU / 5);
      canopy.beginPath();
      canopy.arc(0, 0.18, 0.043, 0, PETAL_TAU);
      canopy.fill();
    }
    canopy.restore();
  };

  for (let cluster = 0; cluster < 3; cluster++) {
    const centerX = 256 + 512 * (cluster % 2);
    const centerY = 256 + 512 * Math.floor(cluster / 2);
    const flowerCount = cluster === 0 ? 37 : 21;
    for (let flower = 0; flower < flowerCount; flower++) {
      const angle = range(0, PETAL_TAU);
      const radius = range(0, 178);
      const baseX = centerX + Math.cos(angle) * radius;
      const baseY = centerY + Math.sin(angle) * radius;
      const tone = random() - (0.18 * (baseY - centerY)) / 256;
      const blossomCount = cluster === 2 ? 11 : 21;
      for (let blossom = 0; blossom < blossomCount; blossom++) {
        const subAngle = range(0, PETAL_TAU);
        const subRadius = range(0, 52);
        const x = baseX + Math.cos(subAngle) * subRadius;
        const y = baseY + Math.sin(subAngle) * subRadius;
        const toneShift = tone + range(-0.23, 0.23) + blossom * 0.018;
        if (blossom === 0) {
          canopy.fillStyle = "#bc728b";
          canopy.beginPath();
          canopy.ellipse(x, y, 19, 7, subAngle, 0, PETAL_TAU);
          canopy.fill();
        }
        const fill =
          toneShift < 0.2
            ? "#eb7ca7"
            : toneShift < 0.45
              ? "#ff9eb9"
              : toneShift < 0.73
                ? "#ffbcd1"
                : toneShift < 0.95
                  ? "#ffd1da"
                  : toneShift < 1.1
                    ? "#ffe0e7"
                    : "#fff1ec";
        drawBlossom(x, y, range(10, 22), 5, fill, "#f37a9f");
      }
    }
  }
  drawBlossom(768, 768, 244, 8, "#fffefa", "#ffb334");
  canopy.globalCompositeOperation = "destination-over";
  canopy.fillStyle = "rgba(255,205,215,.04)";
  canopy.fillRect(0, 0, 1024, 1024);

  trunk.fillStyle = "#b89183";
  trunk.fillRect(0, 0, 256, 256);
  for (let line = 0; line < 750; line++) {
    const x = range(0, 256);
    const y = range(-40, 256);
    const width = range(0.25, 5);
    trunk.lineWidth = width;
    trunk.strokeStyle = pick([
      "#613f4c44",
      "#76434b66",
      "#f7caa646",
      "#563d4833",
    ]);
    trunk.beginPath();
    trunk.moveTo(x, y);
    trunk.quadraticCurveTo(
      x + range(-8, 8),
      y + 18,
      x + range(-6, 6),
      y + range(20, 85),
    );
    trunk.stroke();
  }
  for (let streak = 0; streak < 180; streak++) {
    const x = range(0, 256);
    const y = range(0, 256);
    const width = range(1, 15);
    trunk.fillStyle = "#603840aa";
    trunk.fillRect(x, y, width, 2);
    trunk.fillStyle = "#ffd7bfaa";
    trunk.fillRect(x, y + 2, width * 0.87, 1);
  }

  return { canopyCanvas, trunkCanvas };
}

function loadRuntimeAssets(): Promise<SakuraRuntimeAssets> {
  if (!runtimeAssetsPromise) {
    runtimeAssetsPromise = loadBinaryAssets().then((binary) => {
      const canvases = createSakuraTextureCanvases();
      if (!canvases) throw new Error("Canvas 2D is unavailable");
      return { ...binary, ...canvases };
    });
  }
  return runtimeAssetsPromise;
}

function parseGeometry(buffer: ArrayBuffer): ParsedGeometry {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== GEOMETRY_MAGIC) {
    throw new Error("Invalid sakura geometry asset");
  }
  const vertexCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const positionOffset = 16;
  const normalOffset = positionOffset + vertexCount * 12;
  const colorOffset = normalOffset + vertexCount * 4;
  const uvOffset = colorOffset + vertexCount * 12;
  const indexOffset = uvOffset + vertexCount * 8;

  const positions = new Float32Array(buffer, positionOffset, vertexCount * 3);
  const packedNormals = new Int8Array(buffer, normalOffset, vertexCount * 4);
  const colors = new Float32Array(buffer, colorOffset, vertexCount * 3);
  const uvs = new Float32Array(buffer, uvOffset, vertexCount * 2);
  const indices = new Uint16Array(buffer, indexOffset, indexCount);
  const normals = new Float32Array(vertexCount * 3);
  for (let index = 0; index < vertexCount; index++) {
    normals[index * 3] = packedNormals[index * 4] / 127;
    normals[index * 3 + 1] = packedNormals[index * 4 + 1] / 127;
    normals[index * 3 + 2] = packedNormals[index * 4 + 2] / 127;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return { geometry };
}

interface PetalRuntime {
  mesh: InstancedMesh;
  params: Float32Array;
  count: number;
  material: MeshLambertMaterial;
  dummy: Object3D;
}

function createPetalRuntime(buffer: ArrayBuffer): PetalRuntime {
  const view = new DataView(buffer);
  const count = view.getUint32(0, true);
  const params = new Float32Array(buffer, 8, count * 9);
  const colors = new Float32Array(
    buffer,
    8 + count * 9 * 4,
    count * 3,
  );
  const shape = new Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(-0.45, -0.07, -0.34, 0.74, 0, 0.35);
  shape.bezierCurveTo(0.34, 0.74, 0.45, -0.07, 0, -0.5);
  const geometry = new ShapeGeometry(shape, 5);
  const material = new MeshLambertMaterial({
    side: DoubleSide,
    emissive: 0xff99af,
    emissiveIntensity: 0.15,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor = new InstancedBufferAttribute(colors, 3);
  mesh.frustumCulled = false;
  return { mesh, params, count, material, dummy: new Object3D() };
}

function updatePetals(runtime: PetalRuntime, time: number, fade = 0) {
  const { mesh, params, count, material, dummy } = runtime;
  material.emissiveIntensity = 0.15 - 0.13 * fade;
  for (let index = 0; index < count; index++) {
    const offset = index * 9;
    const baseX = params[offset];
    const baseZ = params[offset + 1];
    const phase = params[offset + 2];
    const size = params[offset + 3];
    const fallRate = params[offset + 4];
    const initialOffset = params[offset + 5];
    const startHeight = params[offset + 6];
    const driftX = params[offset + 7];
    const driftZ = params[offset + 8];
    const progress = (time * fallRate + initialOffset) % 1;
    const rotationPhase = phase + progress * 25;
    const isFloating = index >= PETAL_COUNT_FALLING;
    let x =
      baseX + driftX * progress + 0.49 * Math.cos(rotationPhase);
    let z =
      baseZ + driftZ * progress + 0.46 * Math.sin(rotationPhase * 0.7);
    let y =
      startHeight * (1 - progress) + 0.34 * Math.sin(rotationPhase * 1.31);
    if (isFloating) {
      x = 2 + baseX * 0.55 + driftX * 0.65 + 1.42 * progress;
      z = 6 + baseZ * 0.28 + driftZ + 0.46 * Math.cos(progress * 6.28);
      y = 0.041 + 0.02 * Math.sin(time * 2 + x * 3 + z * 1.3);
    }
    const scale = size * Math.min(1, progress * 12, (1 - progress) * 14);
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(scale);
    if (isFloating) {
      dummy.rotation.set(
        -Math.PI / 2 + 0.05 * Math.sin(rotationPhase),
        0.16 * Math.cos(rotationPhase),
        phase + progress * 2,
      );
    } else {
      dummy.rotation.set(
        rotationPhase * 1.27,
        rotationPhase * 0.71 + phase,
        rotationPhase * 0.62,
      );
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

function leafFragmentShader(chunk: string) {
  return chunk.replace("normal *= faceDirection;", "");
}

const CAMERA_POSITION = [12.3086661722627, 6.401438065276647, 28.545600946082374] as const;
const CAMERA_QUATERNION = [
  -0.009673752194580238, 0.2532737158536012, 0.0025328215864850834,
  0.967342973402401,
] as const;
const CAMERA_FRAME_SIZE = 1400;
const CAMERA_VIEW_X = 334 - 3 / 1.0092961487383798;
const CAMERA_VIEW_Y = 323;
const CAMERA_VIEW_SIZE = 760 / 1.0092961487383798;

export interface SakuraTreeCanvasProps {
  className?: string;
  onReady?: () => void;
}

export function SakuraTreeCanvas({ className, onReady }: SakuraTreeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let animationFrame = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let visible = true;
    let renderer: WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let classObserver: MutationObserver | null = null;
    let cleanupScene: (() => void) | null = null;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isReduced = () =>
      motionQuery.matches ||
      document.documentElement.classList.contains("reduce-motion");

    const stopLoop = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrame = 0;
    };

    loadRuntimeAssets()
      .then((assets) => {
        if (disposed) return;

        let scene: Scene | null = null;
        let trunkTexture: CanvasTexture | null = null;
        let canopyTexture: CanvasTexture | null = null;
        let trunkGeometry: BufferGeometry | null = null;
        let canopyGeometry: BufferGeometry | null = null;
        let trunkMaterial: MeshLambertMaterial | null = null;
        let canopyMaterial: MeshLambertMaterial | null = null;
        let petals: PetalRuntime | null = null;
        const floraTime = { value: LEAF_TIME };

        const cleanup = () => {
          window.removeEventListener("resize", applySize);
          resizeObserver?.disconnect();
          intersectionObserver?.disconnect();
          classObserver?.disconnect();
          motionQuery.removeEventListener("change", syncMotion);
          document.removeEventListener("visibilitychange", handleVisibility);
          trunkGeometry?.dispose();
          canopyGeometry?.dispose();
          trunkMaterial?.dispose();
          canopyMaterial?.dispose();
          trunkTexture?.dispose();
          canopyTexture?.dispose();
          petals?.mesh.geometry.dispose();
          petals?.material.dispose();
          petals?.mesh.dispose();
          scene?.clear();
          renderer?.dispose();
          renderer = null;
        };
        cleanupScene = cleanup;

        function syncMotion() {
          if (!renderer) return;
          if (isReduced()) {
            stopLoop();
            renderFrame(LEAF_TIME);
          } else {
            start();
          }
        }

        function handleVisibility() {
          if (!renderer) return;
          if (document.hidden) {
            stopLoop();
          } else if (isReduced()) {
            renderFrame(LEAF_TIME);
          } else {
            start();
          }
        }

        function applySize() {
          resize();
          if (isReduced()) {
            renderFrame(LEAF_TIME);
          } else if (visible && !document.hidden) {
            renderFrame(elapsed);
            start();
          }
        }

        const renderFrame = (time: number) => {
          if (!renderer || !scene || !camera || !petals) return;
          floraTime.value = time;
          updatePetals(petals, time);
          renderer.render(scene, camera);
        };

        const resize = () => {
          if (!renderer) return;
          const rect = canvas.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          renderer.setPixelRatio(dpr);
          renderer.setSize(rect.width, rect.height, false);
        };

        const frame = (now: number) => {
          animationFrame = 0;
          if (disposed || !renderer || !visible || document.hidden) return;
          if (isReduced()) {
            renderFrame(elapsed);
            return;
          }
          if (lastFrame > 0) {
            elapsed += Math.min(0.05, (now - lastFrame) / 1000);
          }
          lastFrame = now;
          renderFrame(elapsed);
          animationFrame = requestAnimationFrame(frame);
        };

        const start = () => {
          if (
            animationFrame ||
            disposed ||
            !renderer ||
            !visible ||
            document.hidden ||
            isReduced()
          ) {
            return;
          }
          lastFrame = 0;
          animationFrame = requestAnimationFrame(frame);
        };

        const handleIntersection: IntersectionObserverCallback = (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          visible = entry.isIntersecting;
          if (!visible) {
            stopLoop();
          } else if (isReduced()) {
            renderFrame(LEAF_TIME);
          } else {
            start();
          }
        };

        let camera: PerspectiveCamera | null = null;

        try {
          renderer = new WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
          });
          renderer.setClearColor(0x000000, 0);
          renderer.toneMapping = NoToneMapping;

          const activeScene = new Scene();
          scene = activeScene;
          camera = new PerspectiveCamera(22, 1, 0.1, 500);
          camera.position.set(...CAMERA_POSITION);
          camera.quaternion.set(
            CAMERA_QUATERNION[0],
            CAMERA_QUATERNION[1],
            CAMERA_QUATERNION[2],
            CAMERA_QUATERNION[3],
          );
          camera.updateMatrixWorld(true);
          camera.setViewOffset(
            CAMERA_FRAME_SIZE,
            CAMERA_FRAME_SIZE,
            CAMERA_VIEW_X,
            CAMERA_VIEW_Y,
            CAMERA_VIEW_SIZE,
            CAMERA_VIEW_SIZE,
          );

          activeScene.add(new HemisphereLight(0xfff9ff, 0x999db3, 1.85));
          const sun = new DirectionalLight(0xffebca, 2.17);
          sun.position.set(25, 36, 21);
          activeScene.add(sun);

          const activeTrunkTexture = new CanvasTexture(assets.trunkCanvas);
          trunkTexture = activeTrunkTexture;
          activeTrunkTexture.colorSpace = SRGBColorSpace;
          activeTrunkTexture.anisotropy = 2;
          activeTrunkTexture.wrapS = RepeatWrapping;
          activeTrunkTexture.wrapT = RepeatWrapping;
          const activeCanopyTexture = new CanvasTexture(assets.canopyCanvas);
          canopyTexture = activeCanopyTexture;
          activeCanopyTexture.colorSpace = SRGBColorSpace;
          activeCanopyTexture.anisotropy = 2;

          const activeTrunkGeometry = parseGeometry(assets.trunk).geometry;
          trunkGeometry = activeTrunkGeometry;
          const activeCanopyGeometry = parseGeometry(assets.canopy).geometry;
          canopyGeometry = activeCanopyGeometry;
          const activeTrunkMaterial = new MeshLambertMaterial({
            map: activeTrunkTexture,
            vertexColors: true,
            side: DoubleSide,
          });
          trunkMaterial = activeTrunkMaterial;
          const activeCanopyMaterial = new MeshLambertMaterial({
            map: activeCanopyTexture,
            vertexColors: true,
            side: DoubleSide,
            alphaTest: 0.28,
          });
          canopyMaterial = activeCanopyMaterial;
          activeCanopyMaterial.customProgramCacheKey = () => "sakura-canopy-wind";
          activeCanopyMaterial.onBeforeCompile = (shader) => {
            shader.uniforms.floraTime = floraTime;
            shader.vertexShader = `uniform float floraTime;\n${shader.vertexShader.replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
float w=sin(floraTime*1.75-position.x*.91-position.z*.65)+.4*sin(floraTime*2.13+position.y*3.7+position.x*2.3);
transformed+=vec3(.84,.25,.33)*w*0.0620;`,
            )}`;
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <normal_fragment_begin>",
              leafFragmentShader(ShaderChunk.normal_fragment_begin),
            );
          };
          const trunkMesh = new Mesh(activeTrunkGeometry, activeTrunkMaterial);
          const canopyMesh = new Mesh(activeCanopyGeometry, activeCanopyMaterial);
          activeScene.add(trunkMesh, canopyMesh);

          const activePetals = createPetalRuntime(assets.petals);
          petals = activePetals;
          activeScene.add(activePetals.mesh);

          if (typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(applySize);
            resizeObserver.observe(canvas);
          } else {
            window.addEventListener("resize", applySize);
          }
          if (typeof IntersectionObserver !== "undefined") {
            intersectionObserver = new IntersectionObserver(handleIntersection, {
              threshold: 0.01,
            });
            intersectionObserver.observe(canvas);
          }
          classObserver = new MutationObserver(syncMotion);
          classObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["class"],
          });
          motionQuery.addEventListener("change", syncMotion);
          document.addEventListener("visibilitychange", handleVisibility);

          resize();
          if (isReduced()) {
            renderFrame(LEAF_TIME);
          } else {
            renderFrame(0);
            start();
          }
          canvas.dataset.sakuraTreeReady = "true";
          onReadyRef.current?.();
        } catch {
          stopLoop();
          cleanup();
          cleanupScene = null;
        }
      })
      .catch(() => {
        renderer = null;
      });

    return () => {
      disposed = true;
      stopLoop();
      cleanupScene?.();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-sakura-tree-canvas="true"
      className={className}
    />
  );
}
