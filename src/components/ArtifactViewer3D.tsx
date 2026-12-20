"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Bounds, Center, Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Eye, EyeOff, Flashlight, RotateCcw, X } from "lucide-react";
import type { HotspotRecord } from "@/lib/types";

interface ViewerHotspot {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  clue_text: string;
  requires_uv: boolean;
}

interface ArtifactViewer3DProps {
  modelUrl: string;
  hotspots: Array<HotspotRecord | ViewerHotspot>;
  supportsUvLight?: boolean;
  /** Admin-only mode: clicking on the 3D mesh emits the world coordinate */
  placingHotspot?: boolean;
  onPlaceHotspot?: (pos: { x: number; y: number; z: number }) => void;
  className?: string;
}

function LoadedModel({
  url,
  placingHotspot,
  onPlaceHotspot,
}: {
  url: string;
  placingHotspot?: boolean;
  onPlaceHotspot?: (pos: { x: number; y: number; z: number }) => void;
}) {
  const gltf = useGLTF(url);

  function handleClick(e: ThreeEvent<MouseEvent>) {
    if (!placingHotspot || !onPlaceHotspot) return;
    e.stopPropagation();
    const { x, y, z } = e.point;
    onPlaceHotspot({
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      z: Number(z.toFixed(3)),
    });
  }

  return (
    <Center>
      <primitive
        object={gltf.scene.clone(true)}
        onClick={handleClick}
        style={{ cursor: placingHotspot ? "crosshair" : "grab" }}
      />
    </Center>
  );
}

function FallbackLoading() {
  return (
    <Html center>
      <div className="whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)]">
        Loading 3D model…
      </div>
    </Html>
  );
}

export function ArtifactViewer3D({
  modelUrl,
  hotspots,
  supportsUvLight = false,
  placingHotspot = false,
  onPlaceHotspot,
  className = "h-[420px] w-full",
}: ArtifactViewer3DProps) {
  const [uvOn, setUvOn] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [selectedHotspot, setSelectedHotspot] = useState<ViewerHotspot | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleHotspots = hotspots.filter((h) => {
    if (!showHotspots) return false;
    if (h.requires_uv && !uvOn) return false;
    return true;
  });

  if (errorMsg) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[#090b0f] p-6 text-center ${className}`}
      >
        <p className="text-sm font-medium text-[var(--danger)]">Could not load 3D model</p>
        <p className="mt-1 max-w-sm text-xs text-[var(--muted)]">{errorMsg}</p>
        <button
          type="button"
          onClick={() => setErrorMsg(null)}
          className="mt-3 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--surface-2)]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-xl border border-[var(--border)] bg-[#090b0f] ${className}`}
    >
      <Canvas
        key={resetKey}
        camera={{ position: [0, 1.5, 4], fov: 45 }}
        onError={() => setErrorMsg("Failed to initialize WebGL or fetch the .glb/.gltf file.")}
      >
        <color attach="background" args={[uvOn ? "#0d061c" : "#0b0d10"]} />
        <ambientLight intensity={uvOn ? 0.25 : 0.75} color={uvOn ? "#6d28d9" : "#ffffff"} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={uvOn ? 1.4 : 1.8}
          color={uvOn ? "#a78bfa" : "#fff7ea"}
        />
        <directionalLight
          position={[-5, -3, -4]}
          intensity={uvOn ? 0.9 : 0.6}
          color={uvOn ? "#c084fc" : "#cbd5e1"}
        />

        <Suspense fallback={<FallbackLoading />}>
          <Bounds fit clip observe margin={1.35}>
            <LoadedModel
              url={modelUrl}
              placingHotspot={placingHotspot}
              onPlaceHotspot={onPlaceHotspot}
            />
          </Bounds>

          {visibleHotspots.map((spot, idx) => (
            <Html key={spot.id || idx} position={[spot.x, spot.y, spot.z]} center>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedHotspot(spot);
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold shadow-lg transition hover:scale-110 ${
                  spot.requires_uv
                    ? "border-violet-300 bg-violet-600/90 text-white"
                    : "border-blue-200 bg-[var(--accent)] text-white"
                }`}
                title={spot.label}
              >
                {idx + 1}
              </button>
            </Html>
          ))}
        </Suspense>

        <OrbitControls makeDefault enablePan enableZoom enableRotate />
      </Canvas>

      {/* Top-right Controls */}
      <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-1.5">
        {supportsUvLight && (
          <button
            type="button"
            onClick={() => setUvOn((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium backdrop-blur transition ${
              uvOn
                ? "border-violet-400 bg-violet-600/80 text-white"
                : "border-[var(--border)] bg-[var(--surface)]/85 text-[var(--text)] hover:bg-[var(--surface-2)]"
            }`}
          >
            <Flashlight className="h-3.5 w-3.5" />
            UV {uvOn ? "On" : "Off"}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowHotspots((v) => !v)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/85 p-1.5 text-[var(--text)] backdrop-blur hover:bg-[var(--surface-2)]"
          title={showHotspots ? "Hide pins" : "Show pins"}
        >
          {showHotspots ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedHotspot(null);
            setResetKey((k) => k + 1);
          }}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/85 p-1.5 text-[var(--text)] backdrop-blur hover:bg-[var(--surface-2)]"
          title="Reset camera"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Placing indicator */}
      {placingHotspot && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-[var(--accent)]/60 bg-[var(--surface)]/90 px-2.5 py-1 text-[11px] font-medium text-[var(--accent)] backdrop-blur">
          Click on the 3D model to place a pin
        </div>
      )}

      {/* Selected hotspot popover */}
      {selectedHotspot && (
        <div className="absolute inset-x-3 bottom-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 shadow-xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text)]">
                  {selectedHotspot.label}
                </span>
                {selectedHotspot.requires_uv && (
                  <span className="rounded bg-violet-600/30 px-1.5 py-0.5 text-[10px] font-medium text-violet-300">
                    UV
                  </span>
                )}
              </div>
              {selectedHotspot.clue_text && (
                <p className="mt-1 whitespace-pre-wrap text-xs text-[var(--muted)]">
                  {selectedHotspot.clue_text}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedHotspot(null)}
              className="rounded p-1 text-[var(--muted)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
