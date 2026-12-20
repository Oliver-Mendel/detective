"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Box, Package, PackageCheck, Share2, Truck, Users, X } from "lucide-react";
import type { ArtifactDeliveryRecord, PlayerRole } from "@/lib/types";

const ArtifactViewer3D = dynamic(
  () => import("@/components/ArtifactViewer3D").then((m) => m.ArtifactViewer3D),
  { ssr: false }
);

export default function PlayerArtifactsPage() {
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [deliveries, setDeliveries] = useState<ArtifactDeliveryRecord[]>([]);
  const [selected, setSelected] = useState<ArtifactDeliveryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadArtifacts = useCallback(async () => {
    try {
      const [meRes, artRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/player/artifacts"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setRole(me.role);
      }
      if (artRes.ok) {
        const data = await artRes.json();
        setDeliveries(data.deliveries || []);
        setError(null);
      } else {
        const data = await artRes.json();
        setError(data.error || "Could not load artifacts.");
      }
    } catch {
      setError("Network error while loading artifacts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArtifacts();
    const timer = setInterval(loadArtifacts, 5000);
    return () => clearInterval(timer);
  }, [loadArtifacts]);

  function isUnboxed(delivery: ArtifactDeliveryRecord): boolean {
    if (!role) return false;
    return role === "player_a" ? delivery.is_unboxed_a : delivery.is_unboxed_b;
  }

  async function handleOpenArtifact(delivery: ArtifactDeliveryRecord) {
    if (delivery.status !== "delivered") return;
    setSelected(delivery);
    if (!isUnboxed(delivery)) {
      await fetch(`/api/player/artifacts/${delivery.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mark_unboxed: true }),
      });
      loadArtifacts();
    }
  }

  async function handleShare(delivery: ArtifactDeliveryRecord) {
    await fetch(`/api/player/artifacts/${delivery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ share: true }),
    });
    loadArtifacts();
  }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <header className="mb-6 border-b border-[var(--border)] pb-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--badge)]">
          Property &amp; Forensics
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">Evidence Locker</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Logged parcels and physical items digitized for interactive 3D inspection.
        </p>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-[var(--muted)]">Loading deliveries…</p>
      ) : deliveries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-6 py-16 text-center">
          <Package className="mb-3 h-10 w-10 text-[var(--muted)]/40" />
          <p className="text-sm font-medium">No evidence logged</p>
          <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">
            Physical parcels routed to your file will appear here once processed.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {deliveries.map((delivery) => {
            const artifact = delivery.artifact;
            const delivered = delivery.status === "delivered";
            const unboxed = isUnboxed(delivery);
            const isShared = delivery.is_shared || delivery.target_role === "both";

            return (
              <div
                key={delivery.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent)]/50"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        delivered
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {delivered ? (
                        <>
                          <PackageCheck className="h-3 w-3" />
                          {unboxed ? "Logged" : "Unopened Parcel"}
                        </>
                      ) : (
                        <>
                          <Truck className="h-3 w-3" />
                          In Transit
                        </>
                      )}
                    </span>

                    {isShared && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted)]">
                        <Users className="h-3 w-3" />
                        Shared
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold">
                    {delivered && unboxed ? artifact?.name : "Sealed Parcel"}
                  </h3>
                  {delivery.tracking_label && (
                    <p className="mt-1 font-mono text-[11px] text-[var(--accent)]">
                      {delivery.tracking_label}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">
                    {delivered && unboxed
                      ? artifact?.description || "Interactive 3D artifact."
                      : delivered
                      ? "Tap to open and inspect the contents in 3D."
                      : "Package is currently on its way."}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!delivered}
                    onClick={() => handleOpenArtifact(delivery)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Box className="h-3.5 w-3.5" />
                    {delivered ? (unboxed ? "Inspect 3D" : "Open Parcel") : "In Transit"}
                  </button>

                  {!isShared && (
                    <button
                      type="button"
                      onClick={() => handleShare(delivery)}
                      title="Share with partner"
                      className="rounded-xl border border-[var(--border)] p-2 text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3D Inspection Modal */}
      {selected && selected.artifact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6">
          <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] p-4">
              <div>
                <h3 className="text-lg font-semibold">{selected.artifact.name}</h3>
                {selected.artifact.description && (
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {selected.artifact.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <ArtifactViewer3D
                modelUrl={selected.artifact.model_url}
                hotspots={selected.artifact.hotspots || []}
                supportsUvLight={selected.artifact.supports_uv_light}
                className="h-[55dvh] min-h-[320px] w-full"
              />
              <p className="mt-3 text-center text-[11px] text-[var(--muted)]">
                Drag to rotate · Pinch or scroll to zoom · Tap numbered pins to inspect clues
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
