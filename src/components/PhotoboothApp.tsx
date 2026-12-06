"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import { type CameraFilterId, DEFAULT_FILTER_ID } from "@/config/filters";
import { DEFAULT_TRACK_ID, TRACKS, getTrackById } from "@/config/tracks";
import { CameraFilterBar } from "@/components/CameraFilterBar";
import {
  CameraFixAssistant,
  type CameraHealthState,
  type VideoDeviceOption,
} from "@/components/CameraFixAssistant";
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
import {
  type CapturedHalfFrame,
  captureHalfFrameFromSource,
  sampleVideoBrightness,
} from "@/lib/photo-processor";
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

function loadFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Gagal membaca file foto: ${file.name}`));
    };
    img.src = url;
  });
}

function isStreamAlive(stream: MediaStream | null): boolean {
  if (!stream || !stream.active) return false;
  const tracks = stream.getVideoTracks();
  return tracks.length > 0 && tracks.some((t) => t.readyState === "live" && t.enabled);
}

async function waitForVideoFrames(video: HTMLVideoElement | null, timeoutMs = 2400): Promise<boolean> {
  if (!video) return false;
  if (video.readyState >= 2 && video.videoWidth > 0) return true;
  return await new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("canplay", onReady);
      resolve(ok);
    };
    const onReady = () => {
      if (video.videoWidth > 0) finish(true);
    };
    const timer = window.setTimeout(
      () => finish(video.readyState >= 2 && video.videoWidth > 0),
      timeoutMs,
    );
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("canplay", onReady);
    void video.play().catch(() => undefined);
  });
}

export function PhotoboothApp({ initialBoothId }: PhotoboothAppProps) {
  const [phase, setPhase] = useState<ScreenPhase>(initialBoothId ? "LOADING_BOOTH" : "LANDING");
  const [boothError, setBoothError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Customization, camera filter, track & city-level GPS/manual location state
  const [trackId, setTrackId] = useState<string>(DEFAULT_TRACK_ID);
  const [stripTheme, setStripTheme] = useState<StripPaperTheme>("rosy-paper");
  const [filterId, setFilterId] = useState<CameraFilterId>(DEFAULT_FILTER_ID);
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

  // Browser & resilient camera state (with Black-Screen Watchdog & Device Switcher)
  const [envCheck, setEnvCheck] = useState<BrowserEnvironmentCheck>({
    isInAppWebView: false,
    inAppHost: null,
    supportsCamera: true,
  });
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [cameraHealth, setCameraHealth] = useState<CameraHealthState>("initializing");
  const [cameraErrDetail, setCameraErrDetail] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [videoDevices, setVideoDevices] = useState<VideoDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [showCameraFix, setShowCameraFix] = useState<boolean>(false);
  const [useVirtualStudio, setUseVirtualStudio] = useState<boolean>(false);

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

  // Single persistent master <video> ref — NEVER unmounts across pose rows or phase switches!
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeTimersRef = useRef<number[]>([]);
  const progressRafRef = useRef<number | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const blackTicksRef = useRef<number>(0);
  const filterIdRef = useRef<CameraFilterId>(filterId);
  const facingModeRef = useRef<"user" | "environment">(facingMode);

  useEffect(() => {
    filterIdRef.current = filterId;
  }, [filterId]);

  useEffect(() => {
    facingModeRef.current = facingMode;
  }, [facingMode]);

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
      setCameraReady(false);
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  }, []);

  const refreshVideoDevices = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.enumerateDevices !== "function"
    ) {
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all
        .filter((d) => d.kind === "videoinput" && d.deviceId)
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Kamera #${idx + 1}`,
        }));
      setVideoDevices(cams);
    } catch {
      // Ignore enumerate failure
    }
  }, []);

  /**
   * 3-tier resilient getUserMedia requester with persistent master video attachment,
   * device switcher support, and automatic Indonesian error classification!
   */
  const ensureCameraReady = useCallback(
    async (opts?: {
      forceReset?: boolean;
      facingMode?: "user" | "environment";
      deviceId?: string;
    }): Promise<{ virtual: boolean; ok: boolean }> => {
      const forceReset = opts?.forceReset ?? false;
      const targetFacing = opts?.facingMode ?? facingModeRef.current;
      const targetDevice = opts?.deviceId;

      if (!forceReset && !targetDevice && isStreamAlive(cameraStreamRef.current)) {
        const video = liveVideoRef.current;
        if (video && video.srcObject !== cameraStreamRef.current) {
          video.srcObject = cameraStreamRef.current;
          void video.play().catch(() => undefined);
        }
        const gotFrame = await waitForVideoFrames(video, 1200);
        if (gotFrame) {
          setCameraReady(true);
          setCameraHealth("live");
          setUseVirtualStudio(false);
          return { virtual: false, ok: true };
        }
      }

      // Cleanly tear down stale / black tracks before retrying
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setUseVirtualStudio(true);
        setCameraHealth("virtual_studio");
        setCameraErrDetail("Browser tidak menyediakan API kamera — mode Studio Preview diaktifkan.");
        return { virtual: true, ok: true };
      }

      setCameraHealth("initializing");
      setCameraReady(false);
      setCameraErrDetail(null);
      blackTicksRef.current = 0;

      // 3-tier constraint ladder to prevent OverconstrainedError / blank black mobile streams
      const ladders: MediaStreamConstraints[] = targetDevice
        ? [
            { video: { deviceId: { exact: targetDevice }, width: { ideal: 720 }, height: { ideal: 720 } }, audio: false },
            { video: { deviceId: { exact: targetDevice } }, audio: false },
            { video: true, audio: false },
          ]
        : [
            { video: { facingMode: { ideal: targetFacing }, width: { ideal: 720 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: targetFacing }, audio: false },
            { video: true, audio: false },
          ];

      let stream: MediaStream | null = null;
      let lastError: unknown = null;

      for (const constraints of ladders) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream && isStreamAlive(stream)) break;
        } catch (err) {
          lastError = err;
          // Don't retry fallback ladder if user explicitly denied permission
          const name = err instanceof DOMException ? err.name : "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            break;
          }
        }
      }

      if (!stream) {
        const errName = lastError instanceof DOMException ? lastError.name : "";
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setCameraHealth("permission_denied");
          setCameraErrDetail("Izin kamera ditolak oleh browser.");
          setUseVirtualStudio(false);
          setShowCameraFix(true);
          return { virtual: false, ok: false };
        }
        if (errName === "NotReadableError" || errName === "TrackStartError") {
          setCameraHealth("device_busy");
          setCameraErrDetail("Kamera sedang dipakai tab/aplikasi lain.");
          setUseVirtualStudio(false);
          setShowCameraFix(true);
          return { virtual: false, ok: false };
        }
        // Headless/no-webcam environment: fall back cleanly to Studio Preview!
        setUseVirtualStudio(true);
        setCameraHealth("virtual_studio");
        setCameraErrDetail(
          errName === "NotFoundError"
            ? "Tidak ada webcam terdeteksi — menggunakan Studio Preview."
            : "Kamera belum aktif — kamu bisa pakai Studio Preview, Reset Kamera, atau Upload Galeri.",
        );
        return { virtual: true, ok: true };
      }

      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setUseVirtualStudio(false);
      setFacingMode(targetFacing);

      const video = liveVideoRef.current;
      if (video) {
        video.muted = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "true");
        video.setAttribute("webkit-playsinline", "true");
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // Will retry on loadedmetadata/canplay
        }
      }

      void refreshVideoDevices();
      const gotFrames = await waitForVideoFrames(video, 2200);
      if (gotFrames) {
        setCameraReady(true);
        setCameraHealth("live");
        setShowCameraFix(false);
        return { virtual: false, ok: true };
      }

      // Stream opened but hasn't delivered pixels yet -> trigger friendly Black-Screen Fix helper!
      setCameraReady(false);
      setCameraHealth("black_frame");
      setCameraErrDetail("Stream kamera terbuka tapi frame masih hitam. Coba Reset atau Ganti Kamera.");
      setShowCameraFix(true);
      return { virtual: false, ok: false };
    },
    [refreshVideoDevices],
  );

  // Real-time Black-Screen Watchdog while camera is active on interactive phases
  useEffect(() => {
    const needsCamera =
      phase === "LANDING" ||
      phase === "PARTNER_B_INTRO" ||
      phase === "CAPTURE_A" ||
      phase === "CAPTURE_B";

    if (!needsCamera || useVirtualStudio || !cameraStream) return;

    const timer = window.setInterval(() => {
      const video = liveVideoRef.current;
      if (!video) return;

      if (video.paused && isStreamAlive(cameraStreamRef.current)) {
        void video.play().catch(() => undefined);
      }

      const luma = sampleVideoBrightness(video);
      if (luma >= 4) {
        blackTicksRef.current = 0;
        setCameraReady(true);
        setCameraHealth((prev) => (prev === "live" ? prev : "live"));
      } else {
        blackTicksRef.current += 1;
        if (blackTicksRef.current >= 2) {
          setCameraHealth("black_frame");
          setCameraErrDetail(
            luma < 0
              ? "Kamera belum mengeluarkan sinyal gambar (0×0)."
              : "Layar kamera terdeteksi gelap total (blank hitam).",
          );
          setShowCameraFix(true);
        }
      }
    }, 1200);

    return () => window.clearInterval(timer);
  }, [phase, useVirtualStudio, cameraStream]);

  const handleSwitchFacing = useCallback(async () => {
    if (videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
      const nextDev = videoDevices[(currentIdx + 1) % videoDevices.length];
      setSelectedDeviceId(nextDev.deviceId);
      await ensureCameraReady({ forceReset: true, deviceId: nextDev.deviceId });
      return;
    }
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    setSelectedDeviceId(null);
    await ensureCameraReady({ forceReset: true, facingMode: nextFacing });
  }, [ensureCameraReady, facingMode, selectedDeviceId, videoDevices]);

  const handleSelectDevice = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId || null);
      await ensureCameraReady({
        forceReset: true,
        deviceId: deviceId || undefined,
        facingMode,
      });
    },
    [ensureCameraReady, facingMode],
  );

  const handleUseStudioPreview = useCallback(() => {
    stopCamera();
    setUseVirtualStudio(true);
    setCameraHealth("virtual_studio");
    setCameraErrDetail(null);
    setShowCameraFix(false);
  }, [stopCamera]);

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
          setBoothError(
            data.error ?? "Link photobooth ini tidak ditemukan atau sudah kedaluwarsa.",
          );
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
        throw new Error("Preview kamera belum siap — coba klik Reset Kamera.");
      }
      return captureHalfFrameFromSource(source, {
        mirror: !isVirtual && facingModeRef.current === "user",
        targetLuminance,
        filterId: filterIdRef.current,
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
          if (!res.ok) throw new Error(data.error ?? "Gagal memperbarui fotomu");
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
        if (!res.ok) throw new Error(data.error ?? "Gagal membuat link photobooth");

        setBooth(data.booth);
        setOwnerSecret(data.ownerSecret);
        try {
          window.sessionStorage.setItem(`${OWNER_SECRET_PREFIX}${data.id}`, data.ownerSecret);
        } catch {
          // Ignore storage restrictions
        }
        setPhase("SHARE_READY");
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Gagal menyimpan bagian fotomu");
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
        if (!res.ok) throw new Error(data.error ?? "Gagal menyelesaikan strip photobooth");

        setBooth(data.booth);
        stopCamera();
        setPhase("PRINTING");
        boothAudio.playPrinterDispense();

        scheduleTimeout(() => {
          setPhase("FINAL_RESULT");
        }, 1900);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Gagal menyimpan pasangan strip");
        setPhase("PARTNER_B_INTRO");
      } finally {
        setSavingToServer(false);
      }
    },
    [locB, scheduleTimeout, stopCamera],
  );

  // ---------- Gallery Fallback Upload (1-4 photos with selected filter!) ----------
  const handleUploadGalleryFiles = useCallback(
    async (files: FileList, who: "A" | "B") => {
      setActionError(null);
      const picked = Array.from(files).slice(0, 4);
      if (picked.length === 0) return;

      try {
        const loadedImgs = await Promise.all(picked.map(loadFileAsImage));
        const builtFrames: CapturedHalfFrame[] = [0, 1, 2, 3].map((row) => {
          const img = loadedImgs[row % loadedImgs.length];
          const targetLum =
            who === "B" ? booth?.partnerAFrames[row]?.avgLuminance : undefined;
          return captureHalfFrameFromSource(img, {
            mirror: false,
            targetLuminance: targetLum,
            filterId: filterIdRef.current,
          });
        });

        setShowCameraFix(false);
        if (who === "A") {
          setCapturedA(builtFrames);
          await persistPartnerAFrames(builtFrames, booth?.id);
        } else if (booth) {
          setCapturedB(builtFrames);
          await completePartnerBOnServer(booth.id, builtFrames);
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Gagal memproses foto dari galeri");
      }
    },
    [booth, completePartnerBOnServer, persistPartnerAFrames],
  );

  // ---------- Beat-Synced Capture Loop ----------
  const runCaptureSequence = useCallback(
    async (who: "A" | "B", singleRowOnly?: 0 | 1 | 2 | 3) => {
      boothAudio.unlock();
      clearScheduledWork();
      setActionError(null);

      const { virtual, ok } = await ensureCameraReady();
      if (!ok && !virtual) {
        setShowCameraFix(true);
        setActionError(
          "Kamera masih gelap atau belum diizinkan. Gunakan tombol Fix Kamera atau Upload Galeri di bawah ya!",
        );
        return;
      }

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
            setActionError(err instanceof Error ? err.message : "Gagal mengambil foto");
            setShowCameraFix(true);
          }
        }, tickStep * 3);

        scheduleTimeout(() => {
          setFlashingRow(null);
          if (idx + 1 < rowsToCapture.length) {
            executeStep(idx + 1);
          } else {
            const finalized = workingFrames.filter((f): f is CapturedHalfFrame => f !== null);
            if (finalized.length !== 4) {
              setActionError("Ada frame yang gagal terambil (kamera gelap). Coba Fix Kamera lalu ulangi ya!");
              setShowCameraFix(true);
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

      scheduleTimeout(() => executeStep(0), 220);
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

  // Partner B ALSO gets a live camera preview right on PARTNER_B_INTRO (Row 0 Right)!
  const activeCell: ActiveCellTarget | null = useMemo(() => {
    if (phase === "LANDING") return { row: 0, side: "left" };
    if (phase === "CAPTURE_A") return { row: activeRow, side: "left" };
    if (phase === "PARTNER_B_INTRO") return { row: 0, side: "right" };
    if (phase === "CAPTURE_B") return { row: activeRow, side: "right" };
    return null;
  }, [phase, activeRow]);

  const activeCue = activeTrack.cues[activeRow];
  const finalUrls = phase === "FINAL_RESULT" ? getFinalFrameUrls() : null;
  const activePartnerWho: "A" | "B" =
    phase === "PARTNER_B_INTRO" || phase === "CAPTURE_B" ? "B" : "A";

  return (
    <main className="booth-page">
      {/* Persistent Master Camera Decoder — NEVER unmounts across pose rows or phases! */}
      <video
        ref={liveVideoRef}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={() => {
          const v = liveVideoRef.current;
          if (v) {
            void v.play().catch(() => undefined);
            if (v.videoWidth > 0) {
              setCameraReady(true);
              setCameraHealth("live");
            }
          }
        }}
        onPlaying={() => {
          const v = liveVideoRef.current;
          if (v && v.videoWidth > 0) {
            setCameraReady(true);
            setCameraHealth("live");
          }
        }}
        className="master-hidden-video"
        aria-hidden="true"
      />

      {/* Milo-Doodle × iOS Webcore Floating Pill Top Navigation */}
      <header className="doodle-navbar">
        <div className="doodle-nav-left">
          <button
            type="button"
            className="doodle-brand-pill"
            onClick={resetToFreshLanding}
            aria-label="seeyou babe photobooth home"
          >
            <span className="doodle-brand-badge">★</span>
            <span>{BRAND.wordmark}</span>
          </button>
          <span className="ios-focus-pill" aria-hidden="true">
            <span className="ios-focus-heart">♥</span>
            <span>LDR Mode · On</span>
          </span>
        </div>

        <div className="doodle-nav-right">
          <Link
            href="/promo"
            className="nav-chip-btn"
            style={{ textDecoration: "none" }}
            data-testid="link-promo-film"
          >
            <PlayIcon size={10} />
            <span>30s Promo</span>
          </Link>
          <button
            type="button"
            className="nav-chip-btn nav-sound-btn"
            onClick={toggleMute}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            <span className="nav-sound-label">{muted ? "Mute" : "Sound"}</span>
          </button>
        </div>
      </header>

      {/* Playful Milo-Doodle Angled Ink Ribbon (Landing Only) */}
      {phase === "LANDING" && (
        <div className="doodle-ribbon-wrap" aria-hidden="true">
          <div className="doodle-ribbon">
            <span>4 POSE SERU</span>
            <span className="ribbon-star">✦</span>
            <span>6 FILTER KAMERA</span>
            <span className="ribbon-star">✦</span>
            <span>PETA GOOGLE MAPS BUCIN</span>
            <span className="ribbon-star">✦</span>
            <span>LINK 24 JAM</span>
            <span className="ribbon-star">✦</span>
            <span>VIDEO IG STORY</span>
          </div>
        </div>
      )}

      {/* In-App Browser Camera Guard */}
      {envCheck.isInAppWebView && !envCheck.supportsCamera && (
        <div className="notice-banner" role="alert">
          <span>
            <strong>{envCheck.inAppHost} browser</strong> sering memblokir kamera. Buka link di
            Safari/Chrome atau pakai tombol <strong>Galeri</strong> di bawah photostrip ya!
          </span>
          <button
            type="button"
            className="pill-btn pill-btn-subtle"
            onClick={() => void navigator.clipboard?.writeText(window.location.href)}
          >
            Salin Link
          </button>
        </div>
      )}

      {actionError && (
        <div className="notice-banner is-error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="pill-btn pill-btn-subtle"
            onClick={() => setActionError(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {/* LOADING EXISTING BOOTH */}
      {phase === "LOADING_BOOTH" && (
        <div className="booth-col-center animate-screen-enter" style={{ gap: "0.75rem", padding: "3rem 0" }}>
          <StarMark size={30} />
          <p className="editorial-mono" style={{ fontSize: "0.85rem", color: "var(--ink-taupe)" }}>
            MEMBUKA SEEYOU BABE PHOTOBOOTH...
          </p>
        </div>
      )}

      {/* EXPIRED (24H INVITE OR 7D STORAGE) / NOT FOUND */}
      {phase === "BOOTH_ERROR" && (
        <div
          className="doodle-card animate-screen-enter"
          style={{ gap: "1rem", textAlign: "center", maxWidth: "430px", alignItems: "center" }}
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
        <section className="booth-grid is-landing-grid animate-screen-enter" aria-label="Photobooth landing">
          {/* Left Column: Milo-Doodle Hero + Location Picker + Primary CTA */}
          <div className="booth-col-left">
            <span className="doodle-eyebrow">✦ VIRTUAL LDR PHOTOBOOTH</span>
            <h1 className="editorial-headline">
              <span style={{ display: "block" }}>4 POSES · 1 SONG</span>
              <span className="headline-pill-highlight">2 CITIES ♥</span>
            </h1>
            <p className="editorial-subcopy">{BRAND.landingDescription}</p>

            {/* Location Permission (GPS) + Manual City Picker */}
            <LocationPicker
              idPrefix="partner-a"
              label="Lokasimu (Peta Google Maps & KM)"
              placeholder="Ketik / pilih kotamu (mis. Jakarta)"
              value={locA}
              onChange={setLocA}
            />

            <div className="landing-cta-row">
              <button
                type="button"
                className="pill-btn pill-btn-primary pill-btn-mobile-full"
                onClick={() => void runCaptureSequence("A")}
                disabled={savingToServer}
                data-testid="btn-start-a"
              >
                MULAI FOTO <HeartMini />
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

          {/* Center Column: Live Filtered Photostrip + 6-Filter Carousel + Camera Fix Assistant */}
          <div className="booth-col-center is-booth-hero-stage">
            <Photostrip
              leftFrames={[null, null, null, null]}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              filterId={filterId}
              activeCell={activeCell}
              cameraStream={cameraStream}
              cameraReady={cameraReady}
              cameraMirrored={facingMode === "user"}
              useVirtualStudio={useVirtualStudio}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={null}
              flashingRow={null}
              stepBadgeRow={null}
              showTheirHalfLabel
            />

            <CameraFilterBar value={filterId} onChange={setFilterId} disabled={savingToServer} />

            <CameraFixAssistant
              health={cameraHealth}
              errorDetail={cameraErrDetail}
              facingMode={facingMode}
              devices={videoDevices}
              selectedDeviceId={selectedDeviceId}
              isOpen={showCameraFix}
              onToggleOpen={() => setShowCameraFix((v) => !v)}
              onRetryCamera={async (o) => {
                await ensureCameraReady({ forceReset: true, ...o });
              }}
              onSwitchFacing={handleSwitchFacing}
              onSelectDevice={handleSelectDevice}
              onUseStudioPreview={handleUseStudioPreview}
              onUploadGalleryFiles={(files) => handleUploadGalleryFiles(files, "A")}
              busy={savingToServer}
            />
          </div>

          {/* Right Column: Milo-Doodle 3-Step Scrapbook Guide + Mini Spotify Song Card */}
          <div className="booth-col-right is-guide-col">
            {/* Spotify-Style Now Playing Widget (Inspired by Ref 1 & Ref 4) */}
            <div className="spotify-mini-card">
              <div className="spotify-mini-top">
                <span className="spotify-badge">♪ NOW PLAYING</span>
                <span className="spotify-bpm">{activeTrack.bpm} BPM</span>
              </div>
              <p className="spotify-title">{activeTrack.title}</p>
              <p className="spotify-lyric-preview">“{activeTrack.cues[0].lyricLines.join(" ")}”</p>
            </div>

            <div className="how-it-works-box">
              <span className="how-box-heading">CARA MAIN · SIMPEL POL!</span>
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
            <span className="doodle-eyebrow">📸 BAGIANMU · SISI KIRI</span>
            <h1 className="editorial-headline">
              <span style={{ display: "block" }}>SENYUM KE</span>
              <span className="headline-pill-highlight">KAMERA ♥</span>
            </h1>
            <span className="ttl-pill">
              {savingToServer ? "⏳ MENYIMPAN 4 POSE..." : `POSE ${activeRow + 1} / 4 · YOUR HALF`}
            </span>
          </div>

          <div className="booth-col-center is-booth-hero-stage">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              filterId={filterId}
              activeCell={activeCell}
              cameraStream={cameraStream}
              cameraReady={cameraReady}
              cameraMirrored={facingMode === "user"}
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
            <div className="spotify-lyric-stage">
              <span className="spotify-badge">♪ {activeTrack.title}</span>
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
              <span className="spotify-pose-hint">{activeCue.poseHint}</span>
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 3: YOUR HALF IS READY (AIRDROP-STYLE 24H INVITE CARD — INSPIRED BY REF 1!) */}
      {phase === "SHARE_READY" && booth && (
        <section className="booth-grid animate-screen-enter" aria-label="Share photobooth link">
          <div className="booth-col-left">
            <div className="airdrop-card">
              <div className="airdrop-head">
                <span className="airdrop-dot">✈</span>
                <div>
                  <p className="airdrop-title">AirDrop · seeyou babe</p>
                  <p className="airdrop-sub">Bagian kirimu siap! Kirim ke ayang sekarang.</p>
                </div>
              </div>

              <span className="ttl-pill">⏱ Link aktif 24 jam · Otomatis terhapus jika expired</span>

              <div className="share-url-box" data-testid="share-url-text">
                {shareUrl}
              </div>

              <div className="airdrop-actions">
                <button
                  type="button"
                  className="pill-btn pill-btn-primary pill-btn-mobile-full"
                  onClick={() => void handleSendLink()}
                  data-testid="btn-send-link"
                >
                  {copiedLink ? "LINK TERSALIN ✓" : "KIRIM / SALIN LINK ♥"}
                </button>
                <button
                  type="button"
                  className="pill-btn pill-btn-secondary pill-btn-mobile-full"
                  onClick={() => void runCaptureSequence("A")}
                  disabled={savingToServer}
                >
                  ULANG FOTO
                </button>
              </div>
            </div>
          </div>

          <div className="booth-col-center is-booth-hero-stage">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              filterId={filterId}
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

          <div className="booth-col-right is-guide-col">
            <div className="how-it-works-box">
              <span className="how-box-heading">TIPS &amp; PRIVASI 🔒</span>
              <p className="editorial-subcopy" style={{ fontSize: "0.82rem" }}>
                Tap foto kirimu kalau mau ulang 1 pose saja. Begitu pasanganmu selesai memotret
                bagian kanan, hasil foto kalian tersimpan aman <strong>7 hari</strong> dan bisa
                langsung di-ekspor jadi video peta Google Maps bergerak!
              </p>
              <a
                href={`/?b=${booth.id}`}
                className="pill-btn pill-btn-subtle"
                style={{ textDecoration: "none", width: "100%" }}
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
          </div>
        </section>
      )}

      {/* SCREEN 4A: PARTNER B INTRO (LIVE RIGHT-SIDE CAMERA + FILTERS + FIX ASSISTANT + KM) */}
      {phase === "PARTNER_B_INTRO" && booth && (
        <section className="booth-grid is-landing-grid animate-screen-enter" aria-label="Partner B ready">
          <div className="booth-col-left">
            <span className="doodle-eyebrow">💌 UNDANGAN DARI {resolvedGeo.cityA.toUpperCase()}</span>
            <h1 className="editorial-headline">
              <span style={{ display: "block" }}>GILIRANMU</span>
              <span className="headline-pill-highlight">SISI KANAN ♥</span>
            </h1>
            <p className="editorial-subcopy">{BRAND.partnerBDescription}</p>

            <LocationPicker
              idPrefix="partner-b"
              label="Lokasimu Sekarang (Peta Google Maps & KM)"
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
              MULAI BAGIANKU <HeartMini />
            </button>
          </div>

          {/* Partner B sees their LIVE filtered camera RIGHT NEXT to Partner A's poses! */}
          <div className="booth-col-center is-booth-hero-stage">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={[null, null, null, null]}
              stripTheme={stripTheme}
              filterId={filterId}
              activeCell={activeCell}
              cameraStream={cameraStream}
              cameraReady={cameraReady}
              cameraMirrored={facingMode === "user"}
              useVirtualStudio={useVirtualStudio}
              liveVideoRef={liveVideoRef}
              virtualCanvasRef={virtualCanvasRef}
              countdownDigit={null}
              flashingRow={null}
              stepBadgeRow={null}
              showHeartGuide
            />

            <CameraFilterBar value={filterId} onChange={setFilterId} disabled={savingToServer} />

            <CameraFixAssistant
              health={cameraHealth}
              errorDetail={cameraErrDetail}
              facingMode={facingMode}
              devices={videoDevices}
              selectedDeviceId={selectedDeviceId}
              isOpen={showCameraFix}
              onToggleOpen={() => setShowCameraFix((v) => !v)}
              onRetryCamera={async (o) => {
                await ensureCameraReady({ forceReset: true, ...o });
              }}
              onSwitchFacing={handleSwitchFacing}
              onSelectDevice={handleSelectDevice}
              onUseStudioPreview={handleUseStudioPreview}
              onUploadGalleryFiles={(files) => handleUploadGalleryFiles(files, "B")}
              busy={savingToServer}
            />
          </div>

          <div className="booth-col-right is-guide-col">
            <div className="spotify-mini-card">
              <div className="spotify-mini-top">
                <span className="spotify-badge">♪ {activeTrack.title}</span>
                <span className="spotify-bpm">SISI KANAN</span>
              </div>
              <p className="spotify-lyric-preview">
                Cek dulu 4 pose pasanganmu di sebelah kiri &amp; pilih filter favoritmu. Kalau layar
                kamera hitam, klik tombol <strong>🛠️ Fix</strong> atau <strong>🖼️ Galeri</strong> di
                bawah foto ya!
              </p>
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 4B: PARTNER B ACTIVE CAPTURE */}
      {phase === "CAPTURE_B" && (
        <section className="booth-grid animate-screen-enter" aria-label="Partner B pose capture">
          <div className="booth-col-left">
            <span className="doodle-eyebrow">📸 BAGIANMU · SISI KANAN</span>
            <h1 className="editorial-headline">
              <span style={{ display: "block" }}>SAMAKAN</span>
              <span className="headline-pill-highlight">POSENYA ♥</span>
            </h1>
            <span className="ttl-pill">
              {savingToServer
                ? "⏳ MENCETAK STRIP KALIAN..."
                : `POSE ${activeRow + 1} / 4 · MATCH THEIR POSE`}
            </span>
          </div>

          <div className="booth-col-center is-booth-hero-stage">
            <Photostrip
              leftFrames={leftDisplayFrames}
              rightFrames={rightDisplayFrames}
              stripTheme={stripTheme}
              filterId={filterId}
              activeCell={activeCell}
              cameraStream={cameraStream}
              cameraReady={cameraReady}
              cameraMirrored={facingMode === "user"}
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
            <div className="spotify-lyric-stage">
              <span className="spotify-badge">♪ {activeTrack.title}</span>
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
              <span className="spotify-pose-hint">{activeCue.poseHint}</span>
            </div>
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

      {/* SCREEN 6: FINAL STRIP + ANIMATED GOOGLE MAPS IG STORY VIDEO */}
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
                🗺️ Video Google Maps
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

            {finalUrls && (
              <div style={{ display: finalViewTab === "story-video" ? "block" : "none" }}>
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
              </div>
            )}
            {(finalViewTab === "strip" || !finalUrls) && (
              <Photostrip
                leftFrames={leftDisplayFrames}
                rightFrames={rightDisplayFrames}
                stripTheme={stripTheme}
                filterId={filterId}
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

          <div className="booth-final-actions doodle-card">
            <div style={{ marginBottom: "0.25rem" }}>
              <span className="distance-badge-pill" style={{ marginBottom: "0.5rem" }}>
                🗺️ {resolvedGeo.cityA.toUpperCase()} ↔ {resolvedGeo.cityB.toUpperCase()} ·{" "}
                <strong>
                  {formatDistanceKm(
                    resolvedGeo.distanceKm ??
                      calculateHaversineKm(resolvedGeo.pointA, resolvedGeo.pointB),
                  )}
                </strong>
              </span>
              <h1 className="editorial-headline" style={{ fontSize: "clamp(1.9rem, 3vw, 2.5rem)" }}>
                {BRAND.finalHeadlineLines.map((line) => (
                  <span key={line} style={{ display: "block" }}>
                    {line}
                  </span>
                ))}
              </h1>
            </div>

            <button
              type="button"
              className="pill-btn pill-btn-primary pill-btn-mobile-full"
              onClick={() => void handleExportStrip("classic")}
              data-testid="btn-save-strip"
            >
              SIMPAN STRIP (PNG)
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-secondary pill-btn-mobile-full"
              onClick={() => void handleExportStrip("story")}
              data-testid="btn-save-story"
            >
              SIMPAN STORY CARD (PNG)
            </button>

            {booth && (
              <button
                type="button"
                className="pill-btn pill-btn-subtle"
                style={{ width: "100%" }}
                onClick={() => void handleSendLink()}
              >
                {copiedLink ? "LINK TERSALIN ✓" : "SALIN LINK HASIL"}
              </button>
            )}

            <button
              type="button"
              className="pill-btn pill-btn-subtle"
              style={{ width: "100%", opacity: 0.82 }}
              onClick={resetToFreshLanding}
              data-testid="btn-close"
            >
              BUAT SESI BARU
            </button>

            {exportStatus && (
              <span
                className="editorial-mono"
                style={{ fontSize: "0.74rem", color: "var(--ink-body)", marginTop: "0.15rem" }}
              >
                {exportStatus}
              </span>
            )}

            <p className="editorial-subcopy" style={{ fontSize: "0.73rem", color: "var(--ink-taupe)" }}>
              Foto tersimpan aman 7 hari lalu terhapus otomatis. Video peta Google Maps di-generate
              langsung di perangkatmu.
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
        <Link href="/promo">30s Promo</Link>
      </footer>

      {/* Silent helper ref for activePartnerWho lint hygiene */}
      <span style={{ display: "none" }} data-partner-turn={activePartnerWho} />
    </main>
  );
}
