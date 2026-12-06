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
        title: "Layar kamera terdeteksi gelap",
        subtitle:
          "Kamera kadang tertahan pada perangkat virtual atau sedang freeze. Coba mulai ulang kamera, ganti lensa, atau unggah foto langsung dari galeri.",
      };
    case "permission_denied":
      return {
        title: "Izin kamera belum diaktifkan",
        subtitle:
          "Ketuk ikon gembok atau pengaturan di address bar browser, izinkan akses kamera, lalu mulai ulang kamera di bawah.",
      };
    case "device_busy":
      return {
        title: "Kamera sedang digunakan aplikasi lain",
        subtitle:
          "Tutup aplikasi panggilan video atau kamera lain yang sedang aktif, lalu tekan Mulai Ulang Kamera.",
      };
    case "no_camera":
      return {
        title: "Kamera tidak ditemukan pada perangkat ini",
        subtitle:
          "Kamu tetap dapat menyelesaikan sesi ini dengan mengunggah 1–4 foto dari galeri atau mencoba Mode Contoh.",
      };
    case "virtual_studio":
      return {
        title: "Mode Contoh aktif",
        subtitle:
          "Menampilkan potret contoh agar kamu bisa mencoba alur photobooth. Aktifkan kamera asli atau unggah fotomu kapan saja.",
      };
    case "initializing":
      return {
        title: "Menghubungkan ke kamera...",
        subtitle:
          "Jika layar masih gelap lebih dari beberapa detik, gunakan tombol Mulai Ulang Kamera atau Ganti Lensa di bawah.",
      };
    default:
      return {
        title: "Pengaturan & Bantuan Kamera",
        subtitle:
          "Ganti kamera depan/belakang, pilih perangkat lain, atau unggah foto dari galeri dengan filter yang sama.",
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
      ? { dot: "is-green", label: facingMode === "user" ? "Kamera Depan" : "Kamera Belakang" }
      : health === "initializing"
        ? { dot: "is-amber", label: "Menghubungkan..." }
        : health === "virtual_studio"
          ? { dot: "is-blue", label: "Mode Contoh" }
          : { dot: "is-red", label: "Perlu Bantuan Kamera" };

  const copy = getDiagnosisCopy(health);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetryCamera();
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

      <div className="camera-quick-bar">
        <span className="camera-status-pill" data-testid="camera-status-pill">
          <span className={`cam-dot ${statusMeta.dot}`} aria-hidden="true" />
          <span>{statusMeta.label}</span>
        </span>

        <div className="camera-quick-actions">
          <button
            type="button"
            className="cam-mini-btn"
            onClick={() => void handleFlip()}
            disabled={retrying || busy}
            title="Ganti kamera depan / belakang"
            data-testid="btn-flip-camera"
          >
            Balik
          </button>

          <button
            type="button"
            className="cam-mini-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            title="Unggah foto dari galeri"
            data-testid="btn-gallery-upload"
          >
            Galeri
          </button>

          <button
            type="button"
            className={`cam-mini-btn ${isProblem ? "is-alert" : ""}`}
            onClick={onToggleOpen}
            aria-expanded={isOpen}
            data-testid="btn-camera-fix-toggle"
          >
            {isProblem ? "Perbaiki" : isOpen ? "Tutup" : "Bantuan"}
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          className={`camera-fix-card animate-screen-enter ${isProblem ? "is-problem" : ""}`}
          role="region"
          aria-label="Bantuan kamera"
          data-testid="camera-fix-panel"
        >
          <div className="camera-fix-header">
            <span className="camera-fix-badge">
              {isProblem ? "Pemulihan Kamera" : "Pengaturan Kamera"}
            </span>
            <button
              type="button"
              className="camera-fix-close"
              onClick={onToggleOpen}
              aria-label="Tutup panel kamera"
            >
              ×
            </button>
          </div>

          <p className="camera-fix-title">{copy.title}</p>
          <p className="camera-fix-sub">{copy.subtitle}</p>
          {errorDetail && <p className="camera-fix-tech">{errorDetail}</p>}

          <div className="camera-fix-actions">
            <button
              type="button"
              className="pill-btn pill-btn-primary pill-btn-sm"
              onClick={() => void handleRetry()}
              disabled={retrying || busy}
              data-testid="btn-retry-camera"
            >
              {retrying ? "Menghubungkan ulang..." : "Mulai Ulang Kamera"}
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-secondary pill-btn-sm"
              onClick={() => void handleFlip()}
              disabled={retrying || busy}
            >
              Ganti ke Kamera {facingMode === "user" ? "Belakang" : "Depan"}
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-secondary pill-btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              Unggah 1–4 Foto dari Galeri
            </button>
          </div>

          {devices.length > 1 && (
            <div className="camera-device-picker">
              <label htmlFor="camera-device-select" className="camera-device-label">
                Pilih perangkat kamera:
              </label>
              <select
                id="camera-device-select"
                className="calm-select"
                value={selectedDeviceId ?? ""}
                onChange={(e) => {
                  if (e.target.value) void onSelectDevice(e.target.value);
                }}
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Kamera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="camera-fix-footer">
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setShowBrowserGuide((v) => !v)}
            >
              {showBrowserGuide ? "Sembunyikan panduan browser" : "Panduan izin Safari & Chrome"}
            </button>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => {
                onUseStudioPreview();
                onToggleOpen();
              }}
              data-testid="btn-use-studio-preview"
            >
              Pakai Mode Contoh
            </button>
          </div>

          {showBrowserGuide && (
            <ol className="camera-guide-list">
              <li>
                <strong>iPhone (Safari):</strong> Ketuk ikon <code>aA</code> / gembok di address bar → <em>Pengaturan Situs Web</em> → <em>Kamera: Izinkan</em>, lalu muat ulang halaman.
              </li>
              <li>
                <strong>Android (Chrome):</strong> Ketuk ikon pengaturan di kiri alamat web → <em>Izin</em> → aktifkan <em>Kamera</em>.
              </li>
              <li>
                <strong>Dibuka dari Instagram / TikTok / WA:</strong> Ketuk menu titik tiga (⋮) di pojok kanan atas lalu pilih <em>Buka di Safari / Chrome</em> agar kamera berjalan stabil.
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
