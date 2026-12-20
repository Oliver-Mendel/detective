"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Box,
  Crosshair,
  PackageCheck,
  Save,
  Send,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import type {
  ArtifactDeliveryRecord,
  ArtifactRecord,
  DeliveryStatus,
  HotspotRecord,
  TargetRole,
} from "@/lib/types";

const ArtifactViewer3D = dynamic(
  () => import("@/components/ArtifactViewer3D").then((m) => m.ArtifactViewer3D),
  { ssr: false }
);

interface DraftHotspot {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  clue_text: string;
  requires_uv: boolean;
}

export default function AdminArtifactsPage() {
  const [artifacts, setArtifacts] = useState<ArtifactRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create artifact form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [modelUrl, setModelUrl] = useState("");
  const [supportsUv, setSupportsUv] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  // Selected artifact for hotspots & mailing
  const [selected, setSelected] = useState<ArtifactRecord | null>(null);
  const [placingHotspot, setPlacingHotspot] = useState(false);
  const [draftHotspots, setDraftHotspots] = useState<DraftHotspot[]>([]);
  const [savingHotspots, setSavingHotspots] = useState(false);

  // Mail delivery form
  const [mailTarget, setMailTarget] = useState<TargetRole>("both");
  const [mailStatus, setMailStatus] = useState<DeliveryStatus>("delivered");
  const [trackingLabel, setTrackingLabel] = useState("");
  const [mailing, setMailing] = useState(false);

  const loadArtifacts = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/artifacts");
      if (res.ok) {
        const data = await res.json();
        const list = (data.artifacts || []) as ArtifactRecord[];
        setArtifacts(list);
        setSelected((prev) => (prev ? list.find((a) => a.id === prev.id) ?? null : null));
        setError(null);
      } else {
        const data = await res.json();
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
  }, [loadArtifacts]);

  function selectArtifact(artifact: ArtifactRecord) {
    setSelected(artifact);
    setPlacingHotspot(false);
    setDraftHotspots(
      (artifact.hotspots || []).map((h: HotspotRecord) => ({
        id: h.id,
        x: h.x,
        y: h.y,
        z: h.z,
        label: h.label,
        clue_text: h.clue_text,
        requires_uv: h.requires_uv,
      }))
    );
  }

  async function handleModelUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "models");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Model upload failed.");
        return;
      }
      setModelUrl(data.url);
      if (!name.trim()) {
        setName(file.name.replace(/\.(glb|gltf)$/i, ""));
      }
      setNotice("3D model uploaded!");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleCreateArtifact(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !modelUrl.trim()) {
      setError("Provide a name and upload a .glb/.gltf model (or paste its URL).");
      return;
    }
    setCreating(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          model_url: modelUrl.trim(),
          supports_uv_light: supportsUv,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create artifact.");
        return;
      }
      setName("");
      setDescription("");
      setModelUrl("");
      setSupportsUv(false);
      setNotice("Artifact created.");
      await loadArtifacts();
      if (data.artifact) selectArtifact(data.artifact);
    } finally {
      setCreating(false);
    }
  }

  function handlePlaceHotspot(pos: { x: number; y: number; z: number }) {
    setDraftHotspots((prev) => [
      ...prev,
      {
        id: `temp-${Date.now()}`,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        label: `Pin ${prev.length + 1}`,
        clue_text: "",
        requires_uv: false,
      },
    ]);
    setPlacingHotspot(false);
  }

  async function handleSaveHotspots() {
    if (!selected) return;
    setSavingHotspots(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/artifacts/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotspots: draftHotspots.map((h) => ({
            x: h.x,
            y: h.y,
            z: h.z,
            label: h.label.trim() || "Clue",
            clue_text: h.clue_text,
            requires_uv: h.requires_uv,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save hotspots.");
        return;
      }
      setNotice("Hotspots saved!");
      await loadArtifacts();
    } finally {
      setSavingHotspots(false);
    }
  }

  async function handleMailArtifact(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setMailing(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/artifacts/${selected.id}/deliver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_role: mailTarget,
          status: mailStatus,
          tracking_label: trackingLabel.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to mail artifact.");
        return;
      }
      setTrackingLabel("");
      setNotice("Artifact mailed!");
      await loadArtifacts();
    } finally {
      setMailing(false);
    }
  }

  async function toggleDeliveryStatus(delivery: ArtifactDeliveryRecord) {
    const nextStatus: DeliveryStatus =
      delivery.status === "delivered" ? "in_transit" : "delivered";
    await fetch(`/api/admin/deliveries/${delivery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadArtifacts();
  }

  async function deleteArtifact(id: string) {
    await fetch(`/api/admin/artifacts/${id}`, { method: "DELETE" });
    if (selected?.id === id) setSelected(null);
    loadArtifacts();
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <header className="mb-6">
        <h2 className="text-xl font-semibold">3D Artifacts & Mailing</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Upload your own `.glb`/`.gltf` models, place optional clue hotspots, and mail them to players.
        </p>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left: Create + Library */}
        <div className="space-y-6">
          <form
            onSubmit={handleCreateArtifact}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <h3 className="mb-3 text-sm font-semibold">Add 3D Artifact</h3>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Upload .glb / .gltf</label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-xs text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)]">
                  <Upload className="h-4 w-4 text-[var(--accent)]" />
                  {uploading ? "Uploading…" : "Choose 3D Model File"}
                  <input
                    type="file"
                    accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleModelUpload}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Or Model URL *</label>
                <input
                  required
                  value={modelUrl}
                  onChange={(e) => setModelUrl(e.target.value)}
                  placeholder="https://…"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={supportsUv}
                  onChange={(e) => setSupportsUv(e.target.checked)}
                />
                Enable UV / Blacklight toggle on this artifact
              </label>

              <button
                type="submit"
                disabled={creating || uploading}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
              >
                <Box className="h-3.5 w-3.5" />
                Save Artifact
              </button>
            </div>
          </form>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="mb-3 text-sm font-semibold">Library ({artifacts.length})</h3>
            {loading ? (
              <p className="py-6 text-center text-xs text-[var(--muted)]">Loading…</p>
            ) : artifacts.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--muted)]">
                No artifacts uploaded yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {artifacts.map((art) => (
                  <li key={art.id}>
                    <div
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                        selected?.id === art.id
                          ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                          : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--muted)]/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectArtifact(art)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium">{art.name}</p>
                        <p className="text-[11px] text-[var(--muted)]">
                          {art.hotspots?.length || 0} pin(s) · {art.deliveries?.length || 0} delivery(ies)
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteArtifact(art.id)}
                        className="rounded p-1 text-[var(--muted)] hover:text-[var(--danger)]"
                        title="Delete artifact"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Inspector, Hotspot Placer & Mail Controls */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          {!selected ? (
            <div className="flex h-80 flex-col items-center justify-center text-center">
              <Box className="mb-3 h-10 w-10 text-[var(--muted)]/40" />
              <p className="text-sm text-[var(--muted)]">
                Select an artifact from the library to preview, place hotspots, or mail it.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">{selected.name}</h3>
                  {selected.description && (
                    <p className="text-xs text-[var(--muted)]">{selected.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPlacingHotspot((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    placingHotspot
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--accent)]/50 bg-[var(--accent-dim)] text-[var(--accent)]"
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {placingHotspot ? "Cancel Pin Placement" : "Add Hotspot Pin"}
                </button>
              </div>

              <ArtifactViewer3D
                modelUrl={selected.model_url}
                hotspots={draftHotspots}
                supportsUvLight={selected.supports_uv_light}
                placingHotspot={placingHotspot}
                onPlaceHotspot={handlePlaceHotspot}
                className="h-[360px] w-full"
              />

              {/* Hotspot Editor */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Hotspot Pins ({draftHotspots.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleSaveHotspots}
                    disabled={savingHotspots}
                    className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                  >
                    <Save className="h-3 w-3" />
                    Save Pins
                  </button>
                </div>
                {draftHotspots.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">
                    No pins yet. Click &ldquo;Add Hotspot Pin&rdquo; and tap on the 3D model.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {draftHotspots.map((spot, idx) => (
                      <div
                        key={spot.id}
                        className="grid gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:grid-cols-[1fr_1.6fr_auto_auto]"
                      >
                        <input
                          value={spot.label}
                          onChange={(e) =>
                            setDraftHotspots((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, label: e.target.value } : p))
                            )
                          }
                          placeholder="Label"
                          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                        />
                        <input
                          value={spot.clue_text}
                          onChange={(e) =>
                            setDraftHotspots((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, clue_text: e.target.value } : p
                              )
                            )
                          }
                          placeholder="Clue text"
                          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                        />
                        <label className="flex items-center gap-1 text-[11px] text-[var(--muted)]">
                          <input
                            type="checkbox"
                            checked={spot.requires_uv}
                            onChange={(e) =>
                              setDraftHotspots((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, requires_uv: e.target.checked } : p
                                )
                              )
                            }
                          />
                          UV
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftHotspots((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[var(--muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Mail Artifact Form */}
              <form
                onSubmit={handleMailArtifact}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
              >
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Mail This Artifact
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={mailTarget}
                    onChange={(e) => setMailTarget(e.target.value as TargetRole)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  >
                    <option value="player_a">To Player A</option>
                    <option value="player_b">To Player B</option>
                    <option value="both">To Both Players</option>
                  </select>

                  <select
                    value={mailStatus}
                    onChange={(e) => setMailStatus(e.target.value as DeliveryStatus)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  >
                    <option value="delivered">Deliver Immediately</option>
                    <option value="in_transit">Mark In Transit</option>
                  </select>

                  <input
                    value={trackingLabel}
                    onChange={(e) => setTrackingLabel(e.target.value)}
                    placeholder="Tracking label (optional)"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={mailing}
                  className="mt-3 flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Parcel
                </button>
              </form>

              {/* Existing Deliveries */}
              {selected.deliveries && selected.deliveries.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Sent Deliveries
                  </h4>
                  {selected.deliveries.map((del) => (
                    <div
                      key={del.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {del.target_role === "player_a"
                            ? "Player A"
                            : del.target_role === "player_b"
                            ? "Player B"
                            : "Both"}
                        </span>
                        {del.tracking_label && (
                          <span className="font-mono text-[11px] text-[var(--accent)]">
                            {del.tracking_label}
                          </span>
                        )}
                        {del.is_shared && (
                          <span className="text-[10px] text-[var(--muted)]">(Shared)</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDeliveryStatus(del)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                          del.status === "delivered"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {del.status === "delivered" ? (
                          <>
                            <PackageCheck className="h-3 w-3" />
                            Delivered
                          </>
                        ) : (
                          <>
                            <Truck className="h-3 w-3" />
                            In Transit (Mark Delivered)
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
