export interface BrowserEnvironmentCheck {
  isInAppWebView: boolean;
  inAppHost: string | null;
  supportsCamera: boolean;
}

export function inspectBrowserEnvironment(): BrowserEnvironmentCheck {
  if (typeof navigator === "undefined") {
    return { isInAppWebView: false, inAppHost: null, supportsCamera: false };
  }

  const ua = navigator.userAgent || "";
  let inAppHost: string | null = null;
  if (/Instagram/i.test(ua)) inAppHost = "Instagram";
  else if (/FBAN|FBAV/i.test(ua)) inAppHost = "Facebook";
  else if (/Line\//i.test(ua)) inAppHost = "LINE";
  else if (/BytedanceWebview|Musical_ly|TikTok/i.test(ua)) inAppHost = "TikTok";

  const supportsCamera = Boolean(
    typeof window !== "undefined" &&
      window.isSecureContext &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function",
  );

  return {
    isInAppWebView: inAppHost !== null,
    inAppHost,
    supportsCamera,
  };
}
