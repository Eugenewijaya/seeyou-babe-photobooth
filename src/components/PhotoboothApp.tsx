"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealMusicTrack } from "@/app/api/music/search/route";
import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import { type CameraFilterId, DEFAULT_FILTER_ID } from "@/config/filters";
import { DEFAULT_TRACK_ID, getTrackById } from "@/config/tracks";
import { CameraFilterBar } from "@/components/CameraFilterBar";
import {
  CameraFixAssistant,
  type CameraHealthState,
  type VideoDeviceOption,
} from "@/components/CameraFixAssistant";
import { FlightStoryPreview } from "@/components/FlightStoryPreview";
import { SoundOffIcon, SoundOnIcon } from "@/components/Icons";
import { LocationPicker, type SelectedLocation } from "@/components/LocationPicker";
import { MusicSearchPicker } from "@/components/MusicSearchPicker";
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
  initialBoothId?: string | null;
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

  // Customization, camera filter, real track & city-level GPS/manual location state
  const [trackId, setTrackId] = useState<string>(DEFAULT_TRACK_ID);
  const [selectedRealTrack, setSelectedRealTrackState] = useState<RealMusicTrack | null>(null);

  const setSelectedRealTrack = useCallback((track: RealMusicTrack | null) => {
    setSelectedRealTrackState(track);
    try {
      if (track) {
        window.localStorage.setItem("seeyou_babe_real_track", JSON.stringify(track));
      } else {
        window.localStorage.removeItem("seeyou_babe_real_track");
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("seeyou_babe_real_track");
      if (saved) {
        const parsed = JSON.parse(saved) as RealMusicTrack;
        if (parsed && typeof parsed.id === "string" && typeof parsed.title === "string") {
          setSelectedRealTrackState(parsed);
        }
      }
    } catch {
      // Ignore parse/storage issues
    }
  }, []);

  const [stripTheme, setStripTheme] = useState<StripPaperTheme>("rosy-paper");
  const [filterId, setFilterId] = useState<CameraFilterId>(DEFAULT_FILTER_ID);
  const [locA, setLocA] = useState<SelectedLocation>({
    city: "Jakarta",
    point: { lat: -6.21, lng: 106.85 },
    source: "manual",
  });
  const [locB, setLocB] = useState<SelectedLocation>({
    city: "",
    point: null,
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
                : null,
            source: "manual",
          });
        }
        if (loaded.cityB) {
          setLocB({
            city: loaded.cityB,
            point:
              typeof loaded.latB === "number" && typeof loaded.lngB === "number"
                ? { lat: loaded.latB, lng: loaded.lngB }
                : null,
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
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/booth");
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
    if (phase === "PARTNER_B_INTRO") return { row: 0, side: "right" };
    if (phase === "CAPTURE_B") return { row: activeRow, side: "right" };
    return null;
  }, [phase, activeRow]);

  const activeCue = activeTrack.cues[activeRow];
  const finalUrls = phase === "FINAL_RESULT" ? getFinalFrameUrls() : null;
  const activePartnerWho: "A" | "B" =
    phase === "PARTNER_B_INTRO" || phase === "CAPTURE_B" ? "B" : "A";

  const whatsappShareHref = useMemo(() => {
    if (!shareUrl) return "";
    const msg = `Aku baru saja mengambil 4 pose photobooth kita dari ${resolvedGeo.cityA}. Lengkapi sisi kananmu di sini ya (tautan aktif 24 jam): ${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [shareUrl, resolvedGeo.cityA]);

  return (
    <main className="studio-page">
      {/* Persistent Master Camera Decoder — never unmounts across pose rows or phases */}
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

      {/* Minimal Translucent Studio Top Navigation */}
      <header className="glass-topbar">
        <div className="glass-topbar-inner">
          <Link href="/" className="brand-wordmark" aria-label="Kembali ke beranda seeyou babe">
            <span className="brand-dot" aria-hidden="true" />
            <span>{BRAND.wordmark}</span>
          </Link>

          <div className="studio-nav-actions">
            <Link href="/" className="topbar-link">
              Beranda
            </Link>
            <Link href="/promo" className="topbar-link" data-testid="link-promo-film">
              Promo
            </Link>
            <button
              type="button"
              className="nav-icon-btn"
              onClick={toggleMute}
              aria-label={muted ? "Aktifkan suara" : "Matikan suara"}
            >
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </button>
          </div>
        </div>
      </header>

      {/* In-App Browser Camera Notice */}
      {envCheck.isInAppWebView && !envCheck.supportsCamera && (
        <div className="calm-banner" role="alert">
          <span>
            Browser bawaan <strong>{envCheck.inAppHost}</strong> sering membatasi kamera. Buka tautan ini di Safari atau Chrome, atau gunakan tombol <strong>Galeri</strong> di bawah bingkai.
          </span>
          <button
            type="button"
            className="cam-mini-btn"
            onClick={() => void navigator.clipboard?.writeText(window.location.href)}
          >
            Salin Tautan
          </button>
        </div>
      )}

      {actionError && (
        <div className="calm-banner is-error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="cam-mini-btn"
            onClick={() => setActionError(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {/* LOADING EXISTING BOOTH */}
      {phase === "LOADING_BOOTH" && (
        <div className="studio-centered animate-screen-enter">
          <div className="calm-loading-ring" aria-hidden="true" />
          <p className="field-hint">Memuat sesi photobooth...</p>
        </div>
      )}

      {/* EXPIRED OR NOT FOUND */}
      {phase === "BOOTH_ERROR" && (
        <div className="studio-centered animate-screen-enter">
          <div className="calm-panel" style={{ maxWidth: 420, textAlign: "center", alignItems: "center" }}>
            <span className="section-eyebrow">Sesi berakhir</span>
            <h1 className="studio-serif-title">Tautan ini sudah tidak aktif.</h1>
            <p className="studio-subcopy">
              {boothError ??
                "Tautan undangan berlaku 24 jam dan hasil foto terhapus otomatis setelah 7 hari."}
            </p>
            <button
              type="button"
              className="pill-btn pill-btn-primary"
              onClick={resetToFreshLanding}
            >
              Buat Sesi Baru
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 1: PARTNER A STUDIO SETUP */}
      {phase === "LANDING" && (
        <section className="studio-layout animate-screen-enter" aria-label="Studio sesi Partner A">
          {/* Primary Visual Stage (Top on Mobile, Left on Desktop) */}
          <div className="studio-stage-col">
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

            <CameraFilterBar
              activeFilter={filterId}
              onSelect={setFilterId}
              disabled={savingToServer}
            />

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

          {/* Calm Controls Column */}
          <div className="studio-controls-col">
            <div className="studio-header-block">
              <span className="section-eyebrow">Langkah 01 · Bagian Kiri</span>
              <h1 className="studio-serif-title">
                Ambil empat pose <em>dari kotamu.</em>
              </h1>
              <p className="studio-subcopy">
                Atur lokasi dan filter film terlebih dahulu. Setelah selesai, kirim satu tautan kepada pasanganmu untuk melengkapi sisi kanan.
              </p>
            </div>

            <LocationPicker label="Kotamu saat ini" value={locA} onChange={setLocA} />

            <div className="studio-cta-stack">
              <button
                type="button"
                className="pill-btn pill-btn-primary pill-btn-mobile-full"
                onClick={() => void runCaptureSequence("A")}
                disabled={savingToServer}
                data-testid="btn-start-a"
              >
                {savingToServer ? "Menyimpan 4 pose..." : "Mulai Ambil 4 Pose"}
              </button>

              <button
                type="button"
                className="pill-btn pill-btn-ghost pill-btn-mobile-full"
                onClick={() => setShowCustomize((v) => !v)}
                aria-expanded={showCustomize}
              >
                {showCustomize ? "Tutup pilihan lagu & kertas" : "Pilih lagu & jenis kertas"}
              </button>
            </div>

            {showCustomize && (
              <div className="calm-drawer animate-screen-enter">
                <MusicSearchPicker
                  selectedTrack={selectedRealTrack}
                  onSelectTrack={setSelectedRealTrack}
                  compact
                />

                <div className="paper-theme-picker">
                  <span className="field-label">Jenis kertas strip</span>
                  <div className="story-segmented" role="radiogroup" aria-label="Pilih kertas strip">
                    {Object.values(STRIP_THEMES).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        role="radio"
                        aria-checked={stripTheme === st.id}
                        className={`seg-btn ${stripTheme === st.id ? "is-active" : ""}`}
                        onClick={() => setStripTheme(st.id)}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <p className="hero-meta-note">{BRAND.privacyNotice}</p>
          </div>
        </section>
      )}

      {/* SCREEN 2: PARTNER A ACTIVE CAPTURE */}
      {phase === "CAPTURE_A" && (
        <section className="studio-layout animate-screen-enter" aria-label="Pengambilan pose Partner A">
          <div className="studio-stage-col">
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

          <div className="studio-controls-col">
            <div className="calm-panel">
              <span className="section-eyebrow">
                {savingToServer ? "Menyimpan..." : `Pose ${activeRow + 1} dari 4`}
              </span>
              <h1 className="studio-serif-title">
                {activeCue.lyricLines.join(" ").toLowerCase()}
              </h1>
              <p className="studio-subcopy">{activeCue.poseHint}</p>
              <div className="lyric-progress-track">
                <div
                  className="lyric-progress-fill"
                  style={{ transform: `scaleX(${lyricProgress})` }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 3: SHARE READY (AUTHENTIC CALM iOS AIRDROP CARD) */}
      {phase === "SHARE_READY" && booth && (
        <section className="studio-layout animate-screen-enter" aria-label="Bagikan tautan undangan">
          <div className="studio-stage-col">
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
            <p className="field-hint" style={{ textAlign: "center" }}>
              Ketuk salah satu foto di atas jika ingin mengulang pose tertentu.
            </p>
          </div>

          <div className="studio-controls-col">
            <div className="ios-share-sheet">
              <div className="ios-airdrop-kicker">AirDrop · Tautan Aktif 24 Jam</div>
              <h1 className="studio-serif-title">
                Bagianmu <em>sudah siap.</em>
              </h1>
              <p className="studio-subcopy">{BRAND.shareDescription}</p>

              <div className="share-url-box" data-testid="share-url-text">
                {shareUrl}
              </div>

              <div className="studio-cta-stack">
                <button
                  type="button"
                  className="pill-btn pill-btn-primary pill-btn-mobile-full"
                  onClick={() => void handleSendLink()}
                  data-testid="btn-send-link"
                >
                  {copiedLink ? "Tautan Tersalin" : "Salin Tautan Undangan"}
                </button>

                {whatsappShareHref && (
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pill-btn pill-btn-secondary pill-btn-mobile-full"
                    style={{ textDecoration: "none" }}
                  >
                    Kirim lewat WhatsApp
                  </a>
                )}

                <div className="share-secondary-links">
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => void runCaptureSequence("A")}
                    disabled={savingToServer}
                  >
                    Ulang semua pose
                  </button>
                  <a
                    href={`/?b=${booth.id}`}
                    className="text-link-btn"
                    data-testid="link-open-as-partner-b"
                  >
                    Pratinjau sisi pasangan →
                  </a>
                </div>
              </div>

              {ownerSecret && (
                <button
                  type="button"
                  className="text-link-btn is-danger"
                  onClick={() => void handleDeleteBooth()}
                  disabled={deletingBooth}
                >
                  {deletingBooth ? "Menghapus sesi..." : "Hapus sesi ini sekarang"}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 4A: PARTNER B INTRO (LIVE RIGHT-SIDE PREVIEW + FILTERS + CAMERA FIX) */}
      {phase === "PARTNER_B_INTRO" && booth && (
        <section className="studio-layout animate-screen-enter" aria-label="Sesi Partner B">
          <div className="studio-stage-col">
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

            <CameraFilterBar
              activeFilter={filterId}
              onSelect={setFilterId}
              disabled={savingToServer}
            />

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

          <div className="studio-controls-col">
            <div className="studio-header-block">
              <span className="section-eyebrow">Undangan dari {resolvedGeo.cityA}</span>
              <h1 className="studio-serif-title">
                Setengah bingkai <em>menunggumu.</em>
              </h1>
              <p className="studio-subcopy">{BRAND.partnerBDescription}</p>
            </div>

            <LocationPicker label="Kotamu saat ini" value={locB} onChange={setLocB} />

            {typeof resolvedGeo.distanceKm === "number" && locB.city.trim() && (
              <div className="distance-summary-pill" data-testid="live-distance-badge">
                <span>
                  {resolvedGeo.cityA} — {locB.city.trim()}
                </span>
                <strong>{formatDistanceKm(resolvedGeo.distanceKm)}</strong>
                <span className="distance-summary-eta">
                  {estimateFlightDuration(resolvedGeo.distanceKm)}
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
              {savingToServer ? "Menyelesaikan strip..." : "Lengkapi 4 Pose Kanan"}
            </button>
          </div>
        </section>
      )}

      {/* SCREEN 4B: PARTNER B ACTIVE CAPTURE */}
      {phase === "CAPTURE_B" && (
        <section className="studio-layout animate-screen-enter" aria-label="Pengambilan pose Partner B">
          <div className="studio-stage-col">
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

          <div className="studio-controls-col">
            <div className="calm-panel">
              <span className="section-eyebrow">
                {savingToServer ? "Mencetak hasil..." : `Pose ${activeRow + 1} dari 4 · Sisi Kanan`}
              </span>
              <h1 className="studio-serif-title">
                {activeCue.lyricLines.join(" ").toLowerCase()}
              </h1>
              <p className="studio-subcopy">{activeCue.poseHint}</p>
              <div className="lyric-progress-track">
                <div
                  className="lyric-progress-fill"
                  style={{ transform: `scaleX(${lyricProgress})` }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SCREEN 5: PRINTING TRANSITION */}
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

      {/* SCREEN 6: FINAL REVEAL — REAL MAP VIDEO & 2x4 STRIP */}
      {phase === "FINAL_RESULT" && (
        <section className="studio-layout is-final-layout animate-screen-enter" aria-label="Hasil photobooth">
          <div className="studio-stage-col">
            <div className="story-segmented is-stage-tabs" role="tablist" aria-label="Mode tampilan hasil">
              <button
                type="button"
                role="tab"
                aria-selected={finalViewTab === "story-video"}
                className={`seg-btn ${finalViewTab === "story-video" ? "is-active" : ""}`}
                onClick={() => setFinalViewTab("story-video")}
                data-testid="tab-story-video"
              >
                Video Peta Nyata
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={finalViewTab === "strip"}
                className={`seg-btn ${finalViewTab === "strip" ? "is-active" : ""}`}
                onClick={() => setFinalViewTab("strip")}
                data-testid="tab-classic-strip"
              >
                Strip 2×4
              </button>
            </div>

            {finalUrls && (
              <div style={{ display: finalViewTab === "story-video" ? "block" : "none", width: "100%" }}>
                <FlightStoryPreview
                  leftUrls={finalUrls.leftUrls}
                  rightUrls={finalUrls.rightUrls}
                  stripTheme={stripTheme}
                  track={activeTrack}
                  initialRealTrack={selectedRealTrack}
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

          <div className="studio-controls-col">
            <div className="calm-panel">
              <div className="distance-summary-pill">
                <span>
                  {resolvedGeo.cityA} — {resolvedGeo.cityB}
                </span>
                <strong>
                  {formatDistanceKm(
                    resolvedGeo.distanceKm ??
                      calculateHaversineKm(resolvedGeo.pointA, resolvedGeo.pointB),
                  )}
                </strong>
              </div>

              <h1 className="studio-serif-title">
                Dua kota, <em>satu bingkai.</em>
              </h1>

              <div className="paper-theme-picker">
                <span className="field-label">Warna kertas</span>
                <div className="story-segmented" role="radiogroup" aria-label="Pilih warna kertas">
                  {Object.values(STRIP_THEMES).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      role="radio"
                      aria-checked={stripTheme === st.id}
                      className={`seg-btn ${stripTheme === st.id ? "is-active" : ""}`}
                      onClick={() => setStripTheme(st.id)}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="studio-cta-stack">
                <button
                  type="button"
                  className="pill-btn pill-btn-primary pill-btn-mobile-full"
                  onClick={() => void handleExportStrip("classic")}
                  data-testid="btn-save-strip"
                >
                  Simpan Strip (PNG)
                </button>

                <button
                  type="button"
                  className="pill-btn pill-btn-secondary pill-btn-mobile-full"
                  onClick={() => void handleExportStrip("story")}
                  data-testid="btn-save-story"
                >
                  Simpan Story Card (PNG)
                </button>

                {booth && (
                  <button
                    type="button"
                    className="pill-btn pill-btn-ghost pill-btn-mobile-full"
                    onClick={() => void handleSendLink()}
                  >
                    {copiedLink ? "Tautan Tersalin" : "Salin Tautan Hasil"}
                  </button>
                )}

                <button
                  type="button"
                  className="text-link-btn"
                  style={{ alignSelf: "center", marginTop: "0.25rem" }}
                  onClick={resetToFreshLanding}
                  data-testid="btn-close"
                >
                  Mulai sesi baru
                </button>
              </div>

              {exportStatus && <p className="field-hint">{exportStatus}</p>}
              <p className="hero-meta-note">{BRAND.privacyNotice}</p>

              {ownerSecret && booth && (
                <button
                  type="button"
                  className="text-link-btn is-danger"
                  onClick={() => void handleDeleteBooth()}
                  disabled={deletingBooth}
                >
                  {deletingBooth ? "Menghapus foto..." : "Hapus sesi secara permanen"}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <footer className="calm-footer">
        <div className="calm-footer-inner">
          <span>{BRAND.appName}</span>
          <div className="calm-footer-links">
            <Link href="/">Beranda</Link>
            <Link href="/promo">Film Promo</Link>
            <a href={BRAND.creditUrl} target="_blank" rel="noopener noreferrer">
              Instagram {BRAND.creditHandle}
            </a>
          </div>
        </div>
      </footer>

      <span style={{ display: "none" }} data-partner-turn={activePartnerWho} />
    </main>
  );
}

