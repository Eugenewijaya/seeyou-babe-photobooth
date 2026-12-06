"use client";

import { useRef, useState } from "react";

export type CameraHealthState =
  | "initializing"
  | "live"
  | "black_frame"
  | "permission_denied"
  | "device_busy"
  | "no_camera"
  | "virtual_studio";

export interface VideoDeviceOption {
  deviceId: string;
  label: string;
}

interface CameraFixAssistantProps {
  health: CameraHealthState;
  errorDetail: string | null;
  facingMode: "user" | "environment";
  devices: readonly VideoDeviceOption[];
  selectedDeviceId: string | null;
  isOpen: boolean;
  onToggleOpen: () => void;
  onRetryCamera: (opts?: { facingMode?: "user" | "environment"; deviceId?: string }) => Promise<void>;
  onSwitchFacing: () => Promise<void>;
  onSelectDevice: (deviceId: string) => Promise<void>;
  onUseStudioPreview: () => void;
  onUploadGalleryFiles: (files: FileList) => Promise<void>;
  busy?: boolean;
}

function getDiagnosisCopy(health: CameraHealthState): { title: string; subtitle: string } {
  switch (health) {
    case "black_frame":
      return {
        title: "Kamera nyala tapi layar masih gelap / hitam",
        subtitle:
          "Biasanya karena kamera default HP/laptop lagi freeze, tertutup, atau nyangkut di kamera virtual. Coba 1 klik di bawah:",
      };
    case "permission_denied":
      return {
        title: "Izin kamera belum diizinkan browser",
        subtitle:
          "Browser memblokir akses kamera. Klik ikon gembok / kamera di address bar → Izinkan Kamera, lalu klik Reset Kamera.",
      };
    case "device_busy":
      return {
        title: "Kamera sedang dipakai aplikasi lain",
        subtitle:
          "Tutup dulu aplikasi video call / kamera lain (Zoom, WA, IG, OBS), lalu klik Reset Kamera di bawah.",
      };
    case "no_camera":
      return {
        title: "Perangkat kamera tidak terdeteksi",
        subtitle:
          "Kamu tetap bisa ikut photobooth couple dengan upload foto dari galeri atau pakai Studio Preview.",
      };
    case "virtual_studio":
      return {
        title: "Mode Studio Preview aktif",
        subtitle:
          "Mau pakai kamera aslimu atau upload foto dari galeri? Klik salah satu tombol di bawah ini.",
      };
    case "initializing":
      return {
        title: "Menghubungkan ke kamera...",
        subtitle:
          "Kalau lebih dari 3 detik masih hitam, tap tombol Reset Kamera atau Ganti Kamera di bawah ya.",
      };
    default:
      return {
        title: "Bantuan & Pengaturan Kamera",
        subtitle:
          "Kamera terasa gelap, buram, atau terbalik? Kamu bisa ganti kamera atau upload foto langsung dari galeri.",
      };
  }
}

export function CameraFixAssistant({
  health,
  errorDetail,
  facingMode,
  devices,
  selectedDeviceId,
  isOpen,
  onToggleOpen,
  onRetryCamera,
  onSwitchFacing,
  onSelectDevice,
  onUseStudioPreview,
  onUploadGalleryFiles,
  busy = false,
}: CameraFixAssistantProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showBrowserGuide, setShowBrowserGuide] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const isProblem =
    health === "black_frame" ||
    health === "permission_denied" ||
    health === "device_busy" ||
    health === "no_camera";

  const statusMeta =
    health === "live"
      ? { dot: "is-green", label: `Kamera ${facingMode === "user" ? "Depan" : "Belakang"}` }
      : health === "initializing"
        ? { dot: "is-amber", label: "Menyalakan..." }
        : health === "virtual_studio"
          ? { dot: "is-blue", label: "Studio Preview" }
          : { dot: "is-red", label: "Kamera Hitam / Error" };

  const copy = getDiagnosisCopy(health);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetryCamera({ facingMode, deviceId: selectedDeviceId ?? undefined });
    } finally {
      setRetrying(false);
    }
  };

  const handleFlip = async () => {
    setRetrying(true);
    try {
      await onSwitchFacing();
    } finally {
      setRetrying(false);
    }
  };

  const handleGalleryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await onUploadGalleryFiles(files);
    }
    e.target.value = "";
  };

  return (
    <div className="camera-assist-wrap" data-testid="camera-assist-wrap">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={(e) => void handleGalleryChange(e)}
      />

      {/* Compact Mobile-Friendly Camera Quick Bar */}
      <div className="camera-quick-bar">
        <span className="camera-status-pill" data-testid="camera-status-pill">
          <span className={`cam-dot ${statusMeta.dot}`} aria-hidden="true" />
          <span>{statusMeta.label}</span>
        </span>

        <button
          type="button"
          className="cam-mini-btn"
          onClick={() => void handleFlip()}
          disabled={retrying || busy}
          title="Ganti kamera depan / belakang"
          data-testid="btn-flip-camera"
        >
          🔄 Flip
        </button>

        <button
          type="button"
          className="cam-mini-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          title="Upload foto langsung dari galeri HP/komputer"
          data-testid="btn-gallery-upload"
        >
          🖼️ Galeri
        </button>

        <button
          type="button"
          className={`cam-mini-btn ${isProblem ? "is-alert" : ""}`}
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          data-testid="btn-camera-fix-toggle"
        >
          {isProblem ? "⚠️ Fix Hitam" : isOpen ? "Tutup Fix" : "🛠️ Fix"}
        </button>
      </div>

      {/* Expandable / Auto-Triggered Camera Troubleshooter Card */}
      {isOpen && (
        <div
          className={`camera-fix-card animate-screen-enter ${isProblem ? "is-problem" : ""}`}
          role="region"
          aria-label="Bantuan perbaikan kamera"
          data-testid="camera-fix-panel"
        >
          <div className="camera-fix-header">
            <span className="camera-fix-badge">{isProblem ? "⚠️ KAMERA BUTUH FIX" : "🛠️ BANTUAN KAMERA"}</span>
            <button
              type="button"
              className="camera-fix-close"
              onClick={onToggleOpen}
              aria-label="Tutup bantuan kamera"
            >
              ✕
            </button>
          </div>

          <p className="camera-fix-title">{copy.title}</p>
          <p className="camera-fix-desc">{copy.subtitle}</p>
          {errorDetail && <p className="camera-fix-err">{errorDetail}</p>}

          <div className="camera-fix-actions">
            <button
              type="button"
              className="cam-fix-primary"
              onClick={() => void handleRetry()}
              disabled={retrying || busy}
              data-testid="btn-reset-camera"
            >
              {retrying ? "Menyalakan ulang..." : "⚡ Reset & Nyalakan Kamera"}
            </button>

            <button
              type="button"
              className="cam-fix-secondary"
              onClick={() => void handleFlip()}
              disabled={retrying || busy}
            >
              📷 Ganti Kamera ({facingMode === "user" ? "Belakang" : "Depan"})
            </button>

            <button
              type="button"
              className="cam-fix-secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              🖼️ Upload 1–4 Foto dari Galeri
            </button>
          </div>

          {devices.length > 1 && (
            <div className="camera-device-picker">
              <label htmlFor="camera-device-select" className="field-label">
                Pilih Lensa / Perangkat Kamera ({devices.length} terdeteksi)
              </label>
              <select
                id="camera-device-select"
                className="editorial-select"
                value={selectedDeviceId ?? ""}
                onChange={(e) => void onSelectDevice(e.target.value)}
                disabled={retrying || busy}
              >
                <option value="">Otomatis (Default)</option>
                {devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Kamera #${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="camera-fix-footer-links">
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setShowBrowserGuide((v) => !v)}
            >
              {showBrowserGuide ? "Sembunyikan panduan izin" : "📖 Panduan buka izin Safari / Chrome"}
            </button>
            <button type="button" className="text-link-btn" onClick={onUseStudioPreview}>
              ✨ Pakai Studio Preview
            </button>
          </div>

          {showBrowserGuide && (
            <ol className="camera-guide-list">
              <li>
                <strong>iPhone Safari:</strong> Tap ikon <code>AA</code> / pengaturan di kiri address bar →{" "}
                <strong>Pengaturan Situs Web</strong> → Kamera → <strong>Izinkan</strong> → tap Reset Kamera.
              </li>
              <li>
                <strong>Android Chrome:</strong> Tap ikon <strong>pengaturan/gembok</strong> di kiri URL →{" "}
                <strong>Izin (Permissions)</strong> → aktifkan <strong>Kamera</strong> → tap Reset Kamera.
              </li>
              <li>
                <strong>Dari Instagram / TikTok / WA:</strong> Tap menu <code>•••</code> pojok kanan atas → pilih{" "}
                <strong>Buka di Chrome / Safari</strong> agar kamera tidak diblokir webview.
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
