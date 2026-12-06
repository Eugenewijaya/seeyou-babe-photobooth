"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import { DEFAULT_TRACK_ID, TRACKS, getTrackById } from "@/config/tracks";
import { FlightStoryPreview } from "@/components/FlightStoryPreview";
import {
  HeartMini,
  PlaneIcon,
  PlayIcon,
  SlidersIcon,
  SoundOffIcon,
  SoundOnIcon,
  StarMark,
} from "@/components/Icons";
import { LocationPicker, type SelectedLocation } from "@/components/LocationPicker";
import { type ActiveCellTarget, Photostrip } from "@/components/Photostrip";
import { PrinterSlot } from "@/components/PrinterSlot";
import { boothAudio } from "@/lib/audio-engine";
import { type BrowserEnvironmentCheck, inspectBrowserEnvironment } from "@/lib/browser-guard";
import {
  calculateHaversineKm,
  estimateFlightDuration,
  findCityByName,
  formatDistanceKm,
} from "@/lib/geo";
import { type CapturedHalfFrame, captureHalfFrameFromSource } from "@/lib/photo-processor";
import type { PublicBoothView } from "@/lib/store";
import {
  exportCanvasAsPng,
  renderClassicStripCanvas,
  renderInstagramStoryCanvas,
} from "@/lib/strip-compositor";

type ScreenPhase =
  | "LOADING_BOOTH"
  | "BOOTH_ERROR"
  | "LANDING"
  | "CAPTURE_A"
  | "SHARE_READY"
  | "PARTNER_B_INTRO"
  | "CAPTURE_B"
  | "PRINTING"
  | "FINAL_RESULT";

interface PhotoboothAppProps {
  initialBoothId?: string;
}

const OWNER_SECRET_PREFIX = "seeyou_babe_owner_";

async function safeParseApiJson<T>(res: Response): Promise<T> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`Server returned HTTP ${res.status}: ${raw.slice(0, 140) || "empty response"}`);
  }
}

export function PhotoboothApp({ initialBoothId }: PhotoboothAppProps) {
  const [phase, setPhase] = useState<ScreenPhase>(initialBoothId ? "LOADING_BOOTH" : "LANDING");
  const [boothError, setBoothError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Customization, track & city-level GPS/manual location state
  const [trackId, setTrackId] = useState<string>(DEFAULT_TRACK_ID);
  const [stripTheme, setStripTheme] = useState<StripPaperTheme>("rosy-paper");
  const [locA, setLocA] = useState<SelectedLocation>({
    city: "Jakarta",
    point: { lat: -6.21, lng: 106.85 },
    source: "manual",
  });
  const [locB, setLocB] = useState<SelectedLocation>({
    city: "",
    point: undefined,
    source: "manual",
  });
  const [showCustomize, setShowCustomize] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [finalViewTab, setFinalViewTab] = useState<"strip" | "story-video">("story-video");

  // Browser & camera state
  const [envCheck, setEnvCheck] = useState<BrowserEnvironmentCheck>({
    isInAppWebView: false,
    inAppHost: null,
    supportsCamera: true,
  });
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [useVirtualStudio, setUseVirtualStudio] = useState<boolean>(false);
  const [cameraStatusNote, setCameraStatusNote] = useState<string | null>(null);

  // Session & frames state
  const [booth, setBooth] = useState<PublicBoothView | null>(null);
  const [ownerSecret, setOwnerSecret] = useState<string | null>(null);
  const [capturedA, setCapturedA] = useState<(CapturedHalfFrame | null)[]>([
    null,
    null,
    null,
    null,
  ]);
  const [capturedB, setCapturedB] = useState<(CapturedHalfFrame | null)[]>([
    null,
    null,
    null,
    null,
  ]);

  // Capture timing UI state
  const [activeRow, setActiveRow] = useState<0 | 1 | 2 | 3>(0);
  const [countdownDigit, setCountdownDigit] = useState<3 | 2 | 1 | null>(null);
  const [flashingRow, setFlashingRow] = useState<number | null>(null);
  const [lyricProgress, setLyricProgress] = useState<number>(0);
  const [savingToServer, setSavingToServer] = useState<boolean>(false);

  // Action feedback
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [deletingBooth, setDeletingBooth] = useState<boolean>(false);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeTimersRef = useRef<number[]>([]);
  const progressRafRef = useRef<number | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const activeTrack = useMemo(() => getTrackById(trackId), [trackId]);

  const clearScheduledWork = useCallback(() => {
    activeTimersRef.current.forEach((id) => window.clearTimeout(id));
    activeTimersRef.current = [];
    if (progressRafRef.current !== null) {
      cancelAnimationFrame(progressRafRef.current);
      progressRafRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      setCameraStream(null);
    }
  }, []);

  const ensureCameraReady = useCallback(async (): Promise<{ virtual: boolean }> => {
    if (cameraStreamRef.current) {
      return { virtual: false };
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setUseVirtualStudio(true);
      setCameraStatusNote("No webcam detected — using Studio Preview mode");
      return { virtual: true };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setUseVirtualStudio(false);
      setCameraStatusNote(null);
      return { virtual: false };
    } catch {
      setUseVirtualStudio(true);
      setCameraStatusNote("Camera unavailable — switched to Studio Preview mode");
      return { virtual: true };
    }
  }, []);

  useEffect(() => {
    setEnvCheck(inspectBrowserEnvironment());

    if (!initialBoothId) {
      void ensureCameraReady();
      return () => {
        clearScheduledWork();
        stopCamera();
      };
    }

    let cancelled = false;
    async function loadExistingBooth(boothId: string) {
      setPhase("LOADING_BOOTH");
      setBoothError(null);
      try {
        const res = await fetch(`/api/booths/${encodeURIComponent(boothId)}`, {
          cache: "no-store",
        });
        const data = await safeParseApiJson<{ booth: PublicBoothView; error?: string }>(res);
        if (cancelled) return;

        if (!res.ok) {
          setBoothError(data.error ?? "Link photobooth ini tidak ditemukan atau sudah kedaluwarsa.");
          setPhase("BOOTH_ERROR");
          return;
        }

        const loaded: PublicBoothView = data.booth;
        setBooth(loaded);
        setTrackId(loaded.trackId);
        setStripTheme(loaded.stripTheme);
        if (loaded.cityA) {
          setLocA({
            city: loaded.cityA,
            point:
              typeof loaded.latA === "number" && typeof loaded.lngA === "number"
                ? { lat: loaded.latA, lng: loaded.lngA }
                : undefined,
            source: "manual",
          });
        }
        if (loaded.cityB) {
          setLocB({
            city: loaded.cityB,
            point:
              typeof loaded.latB === "number" && typeof loaded.lngB === "number"
                ? { lat: loaded.latB, lng: loaded.lngB }
                : undefined,
            source: "manual",
          });
        }

        try {
          const savedSecret = window.sessionStorage.getItem(`${OWNER_SECRET_PREFIX}${loaded.id}`);
          if (savedSecret) setOwnerSecret(savedSecret);
        } catch {
          // Ignore storage restrictions
        }

        if (loaded.status === "COMPLETED") {
          setPhase("PRINTING");
          const t = window.setTimeout(() => setPhase("FINAL_RESULT"), 1900);
          activeTimersRef.current.push(t);
        } else {
          setPhase("PARTNER_B_INTRO");
          void ensureCameraReady();
        }
      } catch (err) {
        if (!cancelled) {
          setBoothError(
            err instanceof Error
              ? err.message
              : "Tidak dapat terhubung ke server photobooth. Silakan muat ulang.",
          );
          setPhase("BOOTH_ERROR");
        }
      }
    }

    void loadExistingBooth(initialBoothId);

    return () => {
      cancelled = true;
      clearScheduledWork();
      stopCamera();
    };
  }, [initialBoothId, ensureCameraReady, clearScheduledWork, stopCamera]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    activeTimersRef.current.push(id);
  }, []);

  const startBarProgress = useCallback((durationMs: number) => {
    if (progressRafRef.current !== null) cancelAnimationFrame(progressRafRef.current);
    const start = performance.now();
    const loop = (now: number) => {
      const ratio = Math.min(1, (now - start) / durationMs);
      setLyricProgress(ratio);
      if (ratio < 1) {
        progressRafRef.current = requestAnimationFrame(loop);
      }
    };
    progressRafRef.current = requestAnimationFrame(loop);
  }, []);

  const snapCurrentSource = useCallback(
    (isVirtual: boolean, targetLuminance?: number): CapturedHalfFrame => {
      const source = isVirtual ? virtualCanvasRef.current : liveVideoRef.current;
      if (!source) {
        throw new Error("Camera preview is not ready");
      }
      return captureHalfFrameFromSource(source, {
        mirror: !isVirtual,
        targetLuminance,
      });
    },
    [],
  );

  // ---------- Partner A: Create / Update Booth (24h Invite Link TTL) ----------
  const persistPartnerAFrames = useCallback(
    async (frames: CapturedHalfFrame[], existingBoothId?: string | null) => {
      setSavingToServer(true);
      setActionError(null);
      const cityName = locA.city.trim() || undefined;
      const presetA = cityName ? findCityByName(cityName) : null;
      const latA = locA.point?.lat ?? presetA?.lat;
      const lngA = locA.point?.lng ?? presetA?.lng;

      try {
        if (existingBoothId && ownerSecret) {
          const res = await fetch(`/api/booths/${encodeURIComponent(existingBoothId)}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              "x-owner-secret": ownerSecret,
            },
            body: JSON.stringify({
              cityA: cityName,
              latA,
              lngA,
              frames: frames.map((f) => ({
                dataUrl: f.dataUrl,
                avgLuminance: f.avgLuminance,
              })),
            }),
          });
          const data = await safeParseApiJson<{ booth: PublicBoothView; error?: string }>(res);
          if (!res.ok) throw new Error(data.error ?? "Failed to update your poses");
          setBooth(data.booth);
          setPhase("SHARE_READY");
          return;
        }

        const res = await fetch("/api/booths", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trackId,
            stripTheme,
            cityA: cityName,
            latA,
            lngA,
            frames: frames.map((f) => ({
              dataUrl: f.dataUrl,
              avgLuminance: f.avgLuminance,
            })),
          }),
        });
        const data = await safeParseApiJson<{
          id: string;
          ownerSecret: string;
          booth: PublicBoothView;
          error?: string;
        }>(res);
        if (!res.ok) throw new Error(data.error ?? "Failed to create photobooth link");

        setBooth(data.booth);
        setOwnerSecret(data.ownerSecret);
        try {
          window.sessionStorage.setItem(`${OWNER_SECRET_PREFIX}${data.id}`, data.ownerSecret);
        } catch {
          // Ignore storage restrictions
        }
        setPhase("SHARE_READY");
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Could not save your half");
        setPhase("LANDING");
      } finally {
        setSavingToServer(false);
      }
    },
    [locA, ownerSecret, stripTheme, trackId],
  );

  // ---------- Partner B: Atomic Complete (Switches TTL to 7-Day Photo Storage) ----------
  const completePartnerBOnServer = useCallback(
    async (boothId: string, frames: CapturedHalfFrame[]) => {
      setSavingToServer(true);
      setActionError(null);
      const cityName = locB.city.trim() || undefined;
      const presetB = cityName ? findCityByName(cityName) : null;
      const latB = locB.point?.lat ?? presetB?.lat;
      const lngB = locB.point?.lng ?? presetB?.lng;

      try {
        const res = await fetch(`/api/booths/${encodeURIComponent(boothId)}/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cityB: cityName,
            latB,
            lngB,
            frames: frames.map((f) => ({
              dataUrl: f.dataUrl,
              avgLuminance: f.avgLuminance,
            })),
          }),
        });
        const data = await safeParseApiJson<{ booth: PublicBoothView; error?: string }>(res);
        if (!res.ok) throw new Error(data.error ?? "Failed to complete photobooth strip");

        setBooth(data.booth);
        stopCamera();
        setPhase("PRINTING");
        boothAudio.playPrinterDispense();

        scheduleTimeout(() => {
          setPhase("FINAL_RESULT");
        }, 1900);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Could not complete strip");
        setPhase("PARTNER_B_INTRO");
      } finally {
        setSavingToServer(false);
      }
    },
    [locB, scheduleTimeout, stopCamera],
  );

  // ---------- Beat-Synced Capture Loop ----------
  const runCaptureSequence = useCallback(
    async (who: "A" | "B", singleRowOnly?: 0 | 1 | 2 | 3) => {
      boothAudio.unlock();
      clearScheduledWork();
      setActionError(null);

      const { virtual } = await ensureCameraReady();
      const rowsToCapture: readonly (0 | 1 | 2 | 3)[] =
        singleRowOnly !== undefined ? [singleRowOnly] : [0, 1, 2, 3];

      const workingFrames: (CapturedHalfFrame | null)[] =
        who === "A"
          ? singleRowOnly !== undefined
            ? [...capturedA]
            : [null, null, null, null]
          : [null, null, null, null];

      if (who === "A") {
        setCapturedA([...workingFrames]);
        setPhase("CAPTURE_A");
      } else {
        setCapturedB([null, null, null, null]);
        setPhase("CAPTURE_B");
      }

      const barMs = activeTrack.barDurationMs;
      const tickStep = Math.round((barMs * 0.72) / 3);

      const executeStep = (idx: number) => {
        const row = rowsToCapture[idx];
        setActiveRow(row);
        setFlashingRow(null);
        setCountdownDigit(3);
        startBarProgress(barMs);

        boothAudio.playBarAccompaniment(activeTrack, row);
        boothAudio.playCountdownTick(3);

        scheduleTimeout(() => {
          setCountdownDigit(2);
          boothAudio.playCountdownTick(2);
        }, tickStep);

        scheduleTimeout(() => {
          setCountdownDigit(1);
          boothAudio.playCountdownTick(1);
        }, tickStep * 2);

        scheduleTimeout(() => {
          setCountdownDigit(null);
          setFlashingRow(row);
          boothAudio.playShutterClick();

          try {
            const targetLum =
              who === "B" ? booth?.partnerAFrames[row]?.avgLuminance : undefined;
            const snapped = snapCurrentSource(virtual, targetLum);
            workingFrames[row] = snapped;
            if (who === "A") {
              setCapturedA([...workingFrames]);
            } else {
              setCapturedB([...workingFrames]);
            }
          } catch (err) {
            setActionError(err instanceof Error ? err.message : "Failed to capture frame");
          }
        }, tickStep * 3);

        scheduleTimeout(() => {
          setFlashingRow(null);
          if (idx + 1 < rowsToCapture.length) {
            executeStep(idx + 1);
          } else {
            const finalized = workingFrames.filter((f): f is CapturedHalfFrame => f !== null);
            if (finalized.length !== 4) {
              setActionError("One of the frames failed to capture. Please try again.");
              setPhase(who === "A" ? "LANDING" : "PARTNER_B_INTRO");
              return;
            }

            if (who === "A") {
              void persistPartnerAFrames(finalized, booth?.id);
            } else if (booth) {
              void completePartnerBOnServer(booth.id, finalized);
            }
          }
        }, barMs);
      };

      scheduleTimeout(() => executeStep(0), 180);
    },
    [
      activeTrack,
      booth,
      capturedA,
      clearScheduledWork,
      completePartnerBOnServer,
      ensureCameraReady,
      persistPartnerAFrames,
      scheduleTimeout,
      snapCurrentSource,
      startBarProgress,
    ],
  );

  // ---------- Computed Distance & Share URL ----------
  const resolvedGeo = useMemo(() => {
    const cA = booth?.cityA ?? locA.city.trim();
    const cB = booth?.cityB ?? locB.city.trim();
    const pA =
      typeof booth?.latA === "number" && typeof booth?.lngA === "number"
        ? { lat: booth.latA, lng: booth.lngA }
        : locA.point ?? (cA ? findCityByName(cA) ?? undefined : undefined);
    const pB =
      typeof booth?.latB === "number" && typeof booth?.lngB === "number"
        ? { lat: booth.latB, lng: booth.lngB }
        : locB.point ?? (cB ? findCityByName(cB) ?? undefined : undefined);

    const km =
      typeof booth?.distanceKm === "number"
        ? booth.distanceKm
        : pA && pB
          ? calculateHaversineKm({ lat: pA.lat, lng: pA.lng }, { lat: pB.lat, lng: pB.lng })
          : undefined;

    return {
      cityA: cA || "Jakarta",
      cityB: cB || "Tokyo",
      pointA: pA ? { lat: pA.lat, lng: pA.lng } : { lat: -6.21, lng: 106.85 },
      pointB: pB ? { lat: pB.lat, lng: pB.lng } : { lat: 35.68, lng: 139.69 },
      distanceKm: km,
    };
  }, [booth, locA, locB]);

  const shareUrl = useMemo(() => {
    if (!booth) return "";
    if (typeof window === "undefined") return `/?b=${booth.id}`;
    return `${window.location.origin}/?b=${booth.id}`;
  }, [booth]);

  const handleSendLink = async () => {
    if (!shareUrl) return;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${BRAND.wordmark} ★ — Your half is waiting`,
          text: "Aku sudah ambil 4 pose photobooth LDR kita (link aktif 24 jam). Lengkapi sisi kananmu yuk!",
          url: shareUrl,
        });
        setCopiedLink(true);
        scheduleTimeout(() => setCopiedLink(false), 2200);
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      scheduleTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setActionError("Copy gagal — salin manual URL di bawah ini.");
    }
  };

  const getFinalFrameUrls = (): { leftUrls: string[]; rightUrls: string[] } | null => {
    if (booth?.partnerAFrames?.length === 4 && booth?.partnerBFrames?.length === 4) {
      return {
        leftUrls: booth.partnerAFrames.map((f) => f.url),
        rightUrls: booth.partnerBFrames.map((f) => f.url),
      };
    }
    const localLeft = capturedA.map((f) => f?.dataUrl).filter((u): u is string => Boolean(u));
    const localRight = capturedB.map((f) => f?.dataUrl).filter((u): u is string => Boolean(u));
    if (localLeft.length === 4 && localRight.length === 4) {
      return { leftUrls: localLeft, rightUrls: localRight };
    }
    return null;
  };

  const handleExportStrip = async (format: "classic" | "story") => {
    const urls = getFinalFrameUrls();
    if (!urls) return;

    setExportStatus(format === "classic" ? "Rendering 300 DPI PNG..." : "Rendering 9:16 Story PNG...");
    try {
      const composeOpts = {
        leftUrls: urls.leftUrls,
        rightUrls: urls.rightUrls,
        stripTheme,
        cityA: resolvedGeo.cityA,
        pointA: resolvedGeo.pointA,
        cityB: resolvedGeo.cityB,
        pointB: resolvedGeo.pointB,
        distanceKm:
          resolvedGeo.distanceKm ??
          calculateHaversineKm(resolvedGeo.pointA, resolvedGeo.pointB),
        createdAt: booth?.completedAt ?? booth?.createdAt,
      };
      const canvas =
        format === "classic"
          ? await renderClassicStripCanvas(composeOpts)
          : await renderInstagramStoryCanvas(composeOpts);

      const filename =
        format === "classic"
          ? `seeyou-babe-strip-${booth?.id ?? "couple"}.png`
          : `seeyou-babe-story-card-${booth?.id ?? "couple"}.png`;

      const outcome = await exportCanvasAsPng(canvas, filename);
      setExportStatus(outcome === "shared" ? "Opened Share Sheet ✓" : "Saved PNG ✓");
      scheduleTimeout(() => setExportStatus(null), 2400);
    } catch {
      setExportStatus("Export failed — please retry");
      scheduleTimeout(() => setExportStatus(null), 2600);
    }
  };

  const handleDeleteBooth = async () => {
    if (!booth || !ownerSecret) return;
    setDeletingBooth(true);
    try {
      const res = await fetch(`/api/booths/${encodeURIComponent(booth.id)}`, {
        method: "DELETE",
        headers: { "x-owner-secret": ownerSecret },
      });
      if (!res.ok) {
        const data = await safeParseApiJson<{ error?: string }>(res);
        throw new Error(data.error ?? "Failed to delete booth");
      }
      try {
        window.sessionStorage.removeItem(`${OWNER_SECRET_PREFIX}${booth.id}`);
      } catch {
        // Ignore
      }
      resetToFreshLanding();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete booth");
    } finally {
      setDeletingBooth(false);
    }
  };

  const resetToFreshLanding = () => {
    clearScheduledWork();
    setBooth(null);
    setOwnerSecret(null);
    setCapturedA([null, null, null, null]);
    setCapturedB([null, null, null, null]);
    setActionError(null);
    setBoothError(null);
    setPhase("LANDING");
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState({}, "", "/");
    }
    void ensureCameraReady();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    boothAudio.setMuted(next);
  };

  const leftDisplayFrames: (string | null)[] = useMemo(() => {
    if (
      phase === "PARTNER_B_INTRO" ||
      phase === "CAPTURE_B" ||
      phase === "PRINTING" ||
      phase === "FINAL_RESULT"
    ) {
      if (booth?.partnerAFrames?.length === 4) {
        return booth.partnerAFrames.map((f) => f.url);
      }
    }
    return capturedA.map((f) => f?.dataUrl ?? null);
  }, [phase, booth, capturedA]);

  const rightDisplayFrames: (string | null)[] = useMemo(() => {
    if ((phase === "PRINTING" || phase === "FINAL_RESULT") && booth?.partnerBFrames?.length === 4) {
      return booth.partnerBFrames.map((f) => f.url);
    }
    return capturedB.map((f) => f?.dataUrl ?? null);
  }, [phase, booth, capturedB]);

  const activeCell: ActiveCellTarget | null = useMemo(() => {
    if (phase === "LANDING") return { row: 0, side: "left" };
    if (phase === "CAPTURE_A") return { row: activeRow, side: "left" };
    if (phase === "CAPTURE_B") return { row: activeRow, side: "right" };
    return null;
  }, [phase, activeRow]);

  const activeCue = activeTrack.cues[activeRow];
  const finalUrls = phase === "FINAL_RESULT" ? getFinalFrameUrls() : null;

  return (
    <main className="booth-page">
      {/* Top-Right Minimal Controls + 30s Promo Film Link */}
      <div className="booth-topbar">
        <Link
          href="/promo"
          className="icon-chip-btn"
          style={{ textDecoration: "none" }}
          data-testid="link-promo-film"
        >
          <PlayIcon size={11} />
          <span>30S PROMO</span>
        </Link>
        {cameraStatusNote && (
          <span className="icon-chip-btn" title={cameraStatusNote}>
            STUDIO PREVIEW
          </span>
        )}
        <button
          type="button"
          className="icon-chip-btn"
          onClick={toggleMute}
          aria-label={muted ? "Unmute sound" : "Mute sound"}
        >
          {muted ? <SoundOffIcon /> : <SoundOnIcon />}
          <span>{muted ? "MUTE" : "SOUND"}</span>
        </button>
      </div>

      {/* In-App Browser Camera Guard */}
      {envCheck.isInAppWebView && !envCheck.supportsCamera && (
        <div className="notice-banner" role="alert">
          <span>
            <strong>{envCheck.inAppHost} browser</strong> membatasi kamera langsung. Buka link ini di
            Safari atau Chrome agar kamera &amp; ekspor video berjalan mulus.
          </span>
          <button
            type="button"
            className="pill-btn pill-btn-subtle"
            onClick={() => void navigator.clipboard?.writeText(window.location.href)}
          >
            Copy Link
          </button>
        </div>
      )}

      {actionError && (
        <div className="notice-banner" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="pill-btn pill-btn-subtle"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* LOADING EXISTING BOOTH */}
      {phase === "LOADING_BOOTH" && (
        <div className="booth-col-center animate-screen-enter" style={{ gap: "0.75rem" }}>
          <StarMark size={28} />
          <p className="editorial-mono" style={{ fontSize: "0.82rem", color: "var(--ink-taupe)" }}>
            MEMBUKA SEEYOU BABE PHOTOBOOTH...
          </p>
        </div>
      )}

      {/* EXPIRED (24H INVITE OR 7D STORAGE) / NOT FOUND */}
      {phase === "BOOTH_ERROR" && (
        <div
          className="booth-col-center animate-screen-enter"
          style={{ gap: "1rem", textAlign: "center", maxWidth: "430px" }}
        >
          <StarMark size={28} />
          <h1 className="editorial-headline">SESI SUDAH BERAKHIR</h1>
          <p className="editorial-subcopy">
            {boothError ??
              "Link sesi ini sudah melewati batas aktif 24 jam atau masa simpan 7 hari sehingga otomatis dihapus."}
          </p>
          <button
            type="button"
            className="pill-btn pill-btn-primary"
            onClick={resetToFreshLanding}
          >
            BUAT SESI BARU <HeartMini />
          </button>
        </div>
      )}

      {/* SCREEN 1: LANDING */}
      {phase === "LANDING" && (
        <section className="booth-grid animate-screen-enter" aria-label="Photobooth landing">
          <div className="booth-col-left">
            <span className="editorial-wordmark">{BRAND.wordmark}</span>
            <StarMark size={26} />
            <h1 className="editorial-headline">
              {BRAND.headlineLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </h1>
            <p className="editorial-subcopy">{BRAND.landingDescription}</p>

            {/* Location Permission (GPS) + Manual City Picker */}
            <LocationPicker
              idPrefix="partner-a"
              label="Lokasimu (Peta Pesawat & KM)"
              placeholder="Ketik / pilih kotamu (mis. Jakarta)"
              value={locA}
              onChange={setLocA}
            />

            <div
              className="landing-cta-row"
              style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" }}
            >
              <button
                type="button"
                className="pill-btn pill-btn-primary pill-btn-mobile-full"
                onClick={() => void runCaptureSequence("A")}
                disabled={savingToServer}
                data-testid="btn-start-a"
              >
                START <HeartMini />
              </button>
              <button
                type="button"
                className="pill-btn pill-btn-subtle"
                onClick={() => setShowCustomize((v) => !v)}
                aria-expanded={showCustomize}
              >
                <SlidersIcon />
                {showCustomize ? "Tutup tema" : "Lagu & kertas"}
              </button>
            </div>

            {showCustomize && (
              <div className="customize-panel animate-screen-enter">
                <div>
                  <label htmlFor="track-select" className="field-label">
                    1 Lagu (Bebas Royalti)
                  </label>
                  <select
                    id="track-select"
                    className="editorial-select"
                    value={trackId}
                    onChange={(e) => setTrackId(e.target.value)}
                  >
                    {TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} — {t.subtitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="paper-select" className="field-label">
                    Kertas Strip
                  </label>
                  <select
                    id="paper-select"
                    className="editorial-select"
                    value={stripTheme}
                    onChange={(e) => setStripTheme(e.target.value as StripPaperTheme)}
                  >
                    {Object.values(STRIP_THEMES).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="booth-col-center">
            <Photostrip
              leftFrames={[null, null, null, null]}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              activeCell={activeCell}
              cameraStream={cameraStream}
              useVirtualStudio={useVirtualStudio}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={null}
              flashingRow={null}
              stepBadgeRow={null}
              showTheirHalfLabel
            />
          </div>

          {/* Right Column: Editorial 3-Step Guide + Retention Explanation */}
          <div className="booth-col-right">
            <span
              className="editorial-mono"
              style={{ fontSize: "0.72rem", color: "var(--ink-taupe)" }}
            >
              CARA KERJA · ♪ {activeTrack.title}
            </span>
            <div className="how-it-works-box">
              {BRAND.howItWorks.map((item) => (
                <div key={item.step} className="how-step-item">
                  <span className="how-step-num">{item.step}</span>
                  <div>
                    <p className="how-step-title">{item.title}</p>
                    <p className="how-step-detail">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 2: PARTNER A ACTIVE CAPTURE */}
      {phase === "CAPTURE_A" && (
        <section className="booth-grid animate-screen-enter" aria-label="Partner A pose capture">
          <div className="booth-col-left">
            <span className="editorial-wordmark">{BRAND.wordmark}</span>
            <StarMark size={26} />
            <h1 className="editorial-headline">
              {BRAND.headlineLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </h1>
            <span
              className="editorial-mono"
              style={{ fontSize: "0.75rem", color: "var(--ink-taupe)" }}
            >
              {savingToServer ? "MENYIMPAN BAGIANMU..." : `POSE ${activeRow + 1} / 4 · YOUR HALF`}
            </span>
          </div>

          <div className="booth-col-center">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              activeCell={activeCell}
              cameraStream={cameraStream}
              useVirtualStudio={useVirtualStudio}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={countdownDigit}
              flashingRow={flashingRow}
              stepBadgeRow={activeRow}
              showHeartGuide={activeRow === 0}
            />
          </div>

          <div className="booth-col-right is-lyric-col">
            <p className="editorial-lyric">
              {activeCue.lyricLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </p>
            <div className="lyric-progress-track">
              <div
                className="lyric-progress-fill"
                style={{ transform: `scaleX(${lyricProgress})` }}
              />
            </div>
            <span
              className="editorial-subcopy"
              style={{ fontSize: "0.78rem", color: "var(--ink-taupe)" }}
            >
              {activeCue.poseHint}
            </span>
          </div>
        </section>
      )}

      {/* SCREEN 3: YOUR HALF IS READY (24H LINK) */}
      {phase === "SHARE_READY" && booth && (
        <section className="booth-grid animate-screen-enter" aria-label="Share photobooth link">
          <div className="booth-col-left">
            <span className="editorial-wordmark">{BRAND.wordmark}</span>
            <StarMark size={26} />
            <h1 className="editorial-headline">
              {BRAND.shareHeadlineLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </h1>
            <span className="ttl-pill">⏱ Link undangan aktif 24 jam · Otomatis terhapus jika expired</span>
            <p className="editorial-subcopy">{BRAND.shareDescription}</p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", width: "100%" }}>
              <button
                type="button"
                className="pill-btn pill-btn-primary pill-btn-mobile-full"
                onClick={() => void handleSendLink()}
                data-testid="btn-send-link"
              >
                {copiedLink ? "LINK COPIED ✓" : "SEND THE LINK"}
              </button>
              <button
                type="button"
                className="pill-btn pill-btn-secondary pill-btn-mobile-full"
                onClick={() => void runCaptureSequence("A")}
                disabled={savingToServer}
              >
                RETAKE
              </button>
            </div>

            <div className="share-url-box" data-testid="share-url-text">
              {shareUrl}
            </div>
          </div>

          <div className="booth-col-center">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              activeCell={null}
              cameraStream={null}
              useVirtualStudio={false}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={null}
              flashingRow={null}
              stepBadgeRow={null}
              showTheirHalfLabel
              onRetakeSingleLeft={(row) => void runCaptureSequence("A", row)}
            />
          </div>

          <div className="booth-col-right">
            <p className="editorial-subcopy" style={{ fontSize: "0.8rem", color: "var(--ink-taupe)" }}>
              Tip: klik salah satu foto kirimu untuk ulang 1 pose saja. Begitu pasanganmu selesai,
              hasil foto kalian akan tersimpan aman selama <strong>7 hari</strong>.
            </p>
            <a
              href={`/?b=${booth.id}`}
              className="text-link-btn"
              style={{ color: "var(--ink-charcoal)", fontWeight: 500 }}
              data-testid="link-open-as-partner-b"
            >
              Preview sebagai Partner B →
            </a>
            {ownerSecret && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => void handleDeleteBooth()}
                disabled={deletingBooth}
              >
                {deletingBooth ? "Menghapus..." : "Hapus sesi ini sekarang"}
              </button>
            )}
          </div>
        </section>
      )}

      {/* SCREEN 4A: PARTNER B INTRO (LOCATION + LIVE KM + POSE STUDY) */}
      {phase === "PARTNER_B_INTRO" && booth && (
        <section className="booth-grid animate-screen-enter" aria-label="Partner B ready">
          <div className="booth-col-left">
            <span className="editorial-wordmark">{BRAND.wordmark}</span>
            <StarMark size={26} />
            <h1 className="editorial-headline">
              {BRAND.partnerBHeadlineLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </h1>
            <p className="editorial-subcopy">{BRAND.partnerBDescription}</p>

            <LocationPicker
              idPrefix="partner-b"
              label="Lokasimu Sekarang (Untuk Peta & KM)"
              placeholder="Ketik / pilih kotamu (mis. Tokyo)"
              value={locB}
              onChange={setLocB}
            />

            {typeof resolvedGeo.distanceKm === "number" && locB.city.trim() && (
              <div className="distance-badge-pill" data-testid="live-distance-badge">
                <PlaneIcon size={13} />
                <span>
                  {resolvedGeo.cityA.toUpperCase()} ✈ {locB.city.trim().toUpperCase()} ·{" "}
                  <strong>{formatDistanceKm(resolvedGeo.distanceKm)}</strong> (
                  {estimateFlightDuration(resolvedGeo.distanceKm)})
                </span>
              </div>
            )}

            <button
              type="button"
              className="pill-btn pill-btn-primary pill-btn-mobile-full"
              onClick={() => void runCaptureSequence("B")}
              disabled={savingToServer}
              data-testid="btn-start-b"
            >
              START MY HALF <HeartMini />
            </button>
          </div>

          <div className="booth-col-center">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              activeCell={null}
              cameraStream={null}
              useVirtualStudio={false}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={null}
              flashingRow={null}
              stepBadgeRow={null}
              showTheirHalfLabel
            />
          </div>

          <div className="booth-col-right">
            <span
              className="editorial-mono"
              style={{ fontSize: "0.75rem", color: "var(--ink-taupe)" }}
            >
              ♪ {activeTrack.title} · DARI {resolvedGeo.cityA.toUpperCase()}
            </span>
            <p className="editorial-subcopy" style={{ fontSize: "0.8rem", color: "var(--ink-taupe)" }}>
              Lihat dulu 4 pose pasanganmu di sebelah kiri. Saat klik <strong>START MY HALF</strong>,
              kameramu akan memotret sisi kanan tepat mengikuti beat lagu yang sama.
            </p>
          </div>
        </section>
      )}

      {/* SCREEN 4B: PARTNER B ACTIVE CAPTURE */}
      {phase === "CAPTURE_B" && (
        <section className="booth-grid animate-screen-enter" aria-label="Partner B pose capture">
          <div className="booth-col-left">
            <span className="editorial-wordmark">{BRAND.wordmark}</span>
            <StarMark size={26} />
            <h1 className="editorial-headline">
              {BRAND.partnerBHeadlineLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </h1>
            <span
              className="editorial-mono"
              style={{ fontSize: "0.75rem", color: "var(--ink-taupe)" }}
            >
              {savingToServer
                ? "MENCETAK STRIP KALIAN..."
                : `POSE ${activeRow + 1} / 4 · MATCH THEIR POSE`}
            </span>
          </div>

          <div className="booth-col-center">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={rightDisplayFrames}
              stripTheme={stripTheme}
              activeCell={activeCell}
              cameraStream={cameraStream}
              useVirtualStudio={useVirtualStudio}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={countdownDigit}
              flashingRow={flashingRow}
              stepBadgeRow={null}
              showHeartGuide={activeRow === 0}
            />
          </div>

          <div className="booth-col-right is-lyric-col">
            <p className="editorial-lyric">
              {activeCue.lyricLines.map((line) => (
                <span key={line} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </p>
            <div className="lyric-progress-track">
              <div
                className="lyric-progress-fill"
                style={{ transform: `scaleX(${lyricProgress})` }}
              />
            </div>
            <span
              className="editorial-subcopy"
              style={{ fontSize: "0.78rem", color: "var(--ink-taupe)" }}
            >
              {activeCue.poseHint}
            </span>
          </div>
        </section>
      )}

      {/* SCREEN 5: METALLIC PHOTOBOOTH PRINTER ANIMATION */}
      {phase === "PRINTING" && (
        <PrinterSlot
          leftFrames={leftDisplayFrames}
          rightFrames={rightDisplayFrames}
          stripTheme={stripTheme}
          cityA={resolvedGeo.cityA}
          cityB={resolvedGeo.cityB}
          distanceKm={resolvedGeo.distanceKm}
          liveVideoRef={liveVideoRef}
          virtualCanvasRef={virtualCanvasRef}
        />
      )}

      {/* SCREEN 6: FINAL STRIP + ANIMATED FLIGHT MAP IG STORY VIDEO */}
      {phase === "FINAL_RESULT" && (
        <section className="booth-final-layout animate-screen-enter" aria-label="Completed strip">
          <div className="booth-col-center">
            <div className="final-stage-tabs" role="tablist" aria-label="Result view mode">
              <button
                type="button"
                role="tab"
                aria-selected={finalViewTab === "story-video"}
                className={`final-stage-tab ${finalViewTab === "story-video" ? "is-active" : ""}`}
                onClick={() => setFinalViewTab("story-video")}
                data-testid="tab-story-video"
              >
                ✈ Moving IG Story
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={finalViewTab === "strip"}
                className={`final-stage-tab ${finalViewTab === "strip" ? "is-active" : ""}`}
                onClick={() => setFinalViewTab("strip")}
                data-testid="tab-classic-strip"
              >
                ★ 2×4 Strip
              </button>
            </div>

            {finalViewTab === "story-video" && finalUrls ? (
              <FlightStoryPreview
                leftUrls={finalUrls.leftUrls}
                rightUrls={finalUrls.rightUrls}
                stripTheme={stripTheme}
                track={activeTrack}
                cityA={resolvedGeo.cityA}
                pointA={resolvedGeo.pointA}
                cityB={resolvedGeo.cityB}
                pointB={resolvedGeo.pointB}
                createdAt={booth?.completedAt ?? booth?.createdAt}
                boothId={booth?.id}
              />
            ) : (
              <Photostrip
                leftFrames={leftDisplayFrames}
                rightFrames={rightDisplayFrames}
                stripTheme={stripTheme}
                activeCell={null}
                cameraStream={null}
                useVirtualStudio={false}
                liveVideoRef={liveVideoRef}
                virtualCanvasRef={virtualCanvasRef}
                countdownDigit={null}
                flashingRow={null}
                stepBadgeRow={null}
                enlarged
                showFooter
                cityA={resolvedGeo.cityA}
                cityB={resolvedGeo.cityB}
                distanceKm={resolvedGeo.distanceKm}
              />
            )}
          </div>

          <div className="booth-final-actions">
            <div style={{ marginBottom: "0.4rem" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  marginBottom: "0.45rem",
                }}
              >
                <StarMark size={20} />
                <span
                  className="editorial-mono"
                  style={{ fontSize: "0.72rem", color: "var(--ink-taupe)" }}
                >
                  {resolvedGeo.cityA.toUpperCase()} ✈ {resolvedGeo.cityB.toUpperCase()} ·{" "}
                  {formatDistanceKm(
                    resolvedGeo.distanceKm ??
                      calculateHaversineKm(resolvedGeo.pointA, resolvedGeo.pointB),
                  )}
                </span>
              </div>
              <h1 className="editorial-headline" style={{ fontSize: "clamp(2rem, 3.2vw, 2.7rem)" }}>
                {BRAND.finalHeadlineLines.map((line) => (
                  <span key={line} style={{ display: "block" }}>
                    {line}
                  </span>
                ))}
              </h1>
            </div>

            <button
              type="button"
              className="pill-btn pill-btn-primary"
              onClick={() => void handleExportStrip("classic")}
              data-testid="btn-save-strip"
            >
              SAVE THIS STRIP (PNG)
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-secondary"
              onClick={() => void handleExportStrip("story")}
              data-testid="btn-save-story"
            >
              SAVE STORY CARD (PNG)
            </button>

            {booth && (
              <button
                type="button"
                className="pill-btn pill-btn-subtle"
                onClick={() => void handleSendLink()}
              >
                {copiedLink ? "RESULT LINK COPIED ✓" : "COPY RESULT LINK"}
              </button>
            )}

            <button
              type="button"
              className="pill-btn pill-btn-secondary"
              style={{ opacity: 0.78 }}
              onClick={resetToFreshLanding}
              data-testid="btn-close"
            >
              CLOSE
            </button>

            {exportStatus && (
              <span
                className="editorial-mono"
                style={{ fontSize: "0.74rem", color: "var(--ink-body)", marginTop: "0.15rem" }}
              >
                {exportStatus}
              </span>
            )}

            <p className="editorial-subcopy" style={{ fontSize: "0.72rem", color: "var(--ink-taupe)" }}>
              Foto tersimpan aman selama 7 hari lalu terhapus otomatis. Video IG Story di-generate
              langsung di perangkatmu (tidak disimpan di server).
            </p>

            {ownerSecret && booth && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => void handleDeleteBooth()}
                disabled={deletingBooth}
              >
                {deletingBooth ? "Menghapus foto..." : "Hapus booth permanen"}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Persistent Minimal Brand Credit Footer */}
      <footer className="credit-footer-bar">
        <span>{BRAND.wordmark} ★</span>
        <span>
          credit:{" "}
          <a href={BRAND.creditUrl} target="_blank" rel="noopener noreferrer">
            Instagram {BRAND.creditHandle}
          </a>
        </span>
        <Link href="/promo">Watch 30s Promo</Link>
      </footer>
    </main>
  );
}
