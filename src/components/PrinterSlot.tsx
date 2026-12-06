"use client";

import type { StripPaperTheme } from "@/config/brand";
import { Photostrip } from "@/components/Photostrip";

interface PrinterSlotProps {
  leftFrames: readonly (string | null)[];
  rightFrames: readonly (string | null)[];
  stripTheme: StripPaperTheme;
  cityA?: string;
  cityB?: string;
  distanceKm?: number;
  liveVideoRef: React.RefObject<HTMLVideoElement | null>;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export function PrinterSlot({
  leftFrames,
  rightFrames,
  stripTheme,
  cityA,
  cityB,
  distanceKm,
  liveVideoRef,
  virtualCanvasRef,
}: PrinterSlotProps) {
  return (
    <div className="printer-stage animate-screen-enter" data-testid="printer-stage">
      <div className="printer-housing">
        <div className="printer-meta">
          <span>SEEYOU BABE · BOOTH 01</span>
          <span>
            <span className="printer-led" />
            PRINTING
          </span>
        </div>
        <div className="printer-mouth" />
      </div>

      <div className="printer-exit-mask">
        <div className="printer-strip-motion">
          <Photostrip
            leftFrames={leftFrames}
            rightFrames={rightFrames}
            stripTheme={stripTheme}
            activeCell={null}
            cameraStream={null}
            useVirtualStudio={false}
            liveVideoRef={liveVideoRef}
            virtualCanvasRef={virtualCanvasRef}
            countdownDigit={null}
            flashingRow={null}
            stepBadgeRow={null}
            showFooter
            cityA={cityA}
            cityB={cityB}
            distanceKm={distanceKm}
          />
        </div>
      </div>
    </div>
  );
}
