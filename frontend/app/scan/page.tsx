"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { Registration, ScanStats } from "@/types";
import { Button } from "@/components/ui/ui";

type ScanState =
  | { type: "idle" }
  | { type: "processing" }
  | { type: "success"; reg: Registration }
  | { type: "error"; message: string; reg?: Registration };

export default function ScanPage() {
  return (
    <ProtectedRoute roles={["admin", "volunteer"]}>
      <Scanner />
    </ProtectedRoute>
  );
}

function Scanner() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false); // avoids stale-state problems inside the scanner callback
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [state, setState] = useState<ScanState>({ type: "idle" });
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Counts for the header. A failed refresh just keeps the last numbers.
  const statsQuery = useApi<ScanStats>(() => api.scan.stats(), []);
  const stats = statsQuery.data ?? null;
  const refreshStats = () => statsQuery.refresh();

  function scheduleReset(ms: number) {
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      busyRef.current = false;
      setState({ type: "idle" });
    }, ms);
  }

  async function handleScanSuccess(decodedText: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setState({ type: "processing" });

    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([50, 50, 50]);
    }

    try {
      const result = await api.scan.checkIn(decodedText);
      setState({ type: "success", reg: result.registration });
      void refreshStats();
    } catch (err) {
      let message = "Invalid QR code.";
      let reg: Registration | undefined;

      if (err instanceof ApiError) {
        message = err.message;
        if (err.details && typeof err.details === "object" && "registration" in err.details) {
          reg = (err.details as { registration: Registration }).registration;
        }
      }
      setState({ type: "error", message, reg });
    }

    scheduleReset(3500);
  }

  // Keep a ref to the latest handler so the camera callback never goes stale
  const handlerRef = useRef(handleScanSuccess);
  useEffect(() => {
    handlerRef.current = handleScanSuccess;
  });

  useEffect(() => {
    const html5QrCode = new Html5Qrcode("qr-reader", { verbose: false });

    const startPromise = html5QrCode
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (text) => void handlerRef.current(text),
        () => {} // ignore per-frame "no QR found" errors
      )
      .then(() => true)
      .catch((err) => {
        console.error(err);
        setCameraError("Could not access camera. You can still upload a photo of the QR below.");
        return false;
      });

    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
      // Wait for start to finish before stopping (works with React Strict Mode)
      void startPromise.then(async (started) => {
        if (!started) return;
        try {
          await html5QrCode.stop();
          html5QrCode.clear();
        } catch (e) {
          console.error(e);
        }
      });
    };
  }, []);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file || busyRef.current) return;

    busyRef.current = true;
    setState({ type: "processing" });

    let decodedText: string;
    try {
      // Separate scanner so the live camera isn't involved
      const fileScanner = new Html5Qrcode("qr-file-reader", { verbose: false });
      try {
        decodedText = await fileScanner.scanFile(file, false);
      } finally {
        try {
          fileScanner.clear();
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.error(err);
      setState({ type: "error", message: "Could not find a valid QR code in that image." });
      scheduleReset(3000);
      return;
    }

    busyRef.current = false; // let handleScanSuccess take over
    await handleScanSuccess(decodedText);
  }

  const showOverlay = state.type === "idle";

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-paper text-ink">
      <style jsx global>{`
        #qr-reader {
          border: none !important;
          width: 100% !important;
          height: 100% !important;
          padding: 0 !important;
        }
        #qr-reader__scan_region {
          width: 100% !important;
          height: 100% !important;
          min-height: 0 !important;
          background: transparent !important;
        }
        #qr-reader video {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
        }
        #qr-reader canvas {
          display: none !important;
        }
        /* hide the library's own shaded box + white corner brackets */
        #qr-shaded-region {
          display: none !important;
        }
        #qr-reader__dashboard,
        #qr-reader__dashboard_section,
        #qr-reader__dashboard_section_csr,
        #qr-reader__dashboard_section_swaplink,
        #qr-reader__header_message,
        #qr-reader__status_span {
          display: none !important;
        }
        @keyframes scanline {
          0% {
            top: 0%;
          }
          50% {
            top: calc(100% - 4px);
          }
          100% {
            top: 0%;
          }
        }
      `}</style>

      {/* Off-screen target used only for decoding uploaded images */}
      <div
        id="qr-file-reader"
        aria-hidden="true"
        className="pointer-events-none fixed left-[-9999px] top-0 h-[1000px] w-[1000px]"
      />

      {/* Header */}
      <div className="relative z-40 flex items-center justify-between border-b border-mist bg-paper/80 px-5 py-4 backdrop-blur-md">
        <div>
          <h1 className="font-display text-2xl uppercase tracking-wider text-spot">Door Scanner</h1>
          <p className="text-xs text-muted">Signed in as {user?.name}</p>
        </div>
        {stats && (
          <div className="flex gap-6 text-right">
            <div>
              <p className="caps text-[0.625rem] text-muted">Approved</p>
              <p className="font-display text-2xl text-ink">{stats.approved}</p>
            </div>
            <div>
              <p className="caps text-[0.625rem] text-muted">Checked in</p>
              <p className="font-display text-2xl text-success">{stats.checked_in}</p>
            </div>
          </div>
        )}
      </div>

      {/* Camera viewport */}
      <div className="relative flex-1 overflow-hidden bg-black">
        {/* Live camera */}
        <div id="qr-reader" className="absolute inset-0 z-0" />

        {/* Scan frame + dim layer (no text here) */}
        {showOverlay && !cameraError && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="relative h-[250px] w-[250px] rounded-3xl border-2 border-neon/50 shadow-[0_0_0_9999px_rgba(15,10,18,0.75)]">
              <div
                className="absolute inset-x-3 h-1 rounded-full bg-neon shadow-[0_0_15px_3px_rgba(255,62,154,0.8)]"
                style={{ animation: "scanline 2s ease-in-out infinite" }}
              />
              <div className="absolute left-0 top-0 size-8 rounded-tl-3xl border-l-4 border-t-4 border-neon" />
              <div className="absolute right-0 top-0 size-8 rounded-tr-3xl border-r-4 border-t-4 border-neon" />
              <div className="absolute bottom-0 left-0 size-8 rounded-bl-3xl border-b-4 border-l-4 border-neon" />
              <div className="absolute bottom-0 right-0 size-8 rounded-br-3xl border-b-4 border-r-4 border-neon" />
            </div>
          </div>
        )}

        {/* Text + upload button: separate layer ABOVE the dim shadow */}
        {showOverlay && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-5 px-4 pb-8 pt-6 text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-neon">
              {cameraError ? "Camera unavailable" : "Point at the student's QR code"}
            </p>

            <div className="pointer-events-auto">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={onFileChange}
              />
              <Button
                variant="secondary"
                className="gap-2 rounded-full border-mist/50 bg-paper/70 text-ink backdrop-blur hover:bg-fog"
                onClick={() => fileInputRef.current?.click()}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                Upload QR from gallery
              </Button>
            </div>
          </div>
        )}

        {/* Camera error message (upload button above stays usable) */}
        {showOverlay && cameraError && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[calc(100%-9rem)] flex-col items-center justify-center bg-paper/90 p-6 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-signal/10">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-8 text-signal">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
            <p className="max-w-sm text-lg font-semibold text-signal">{cameraError}</p>
            <Button
              variant="secondary"
              className="pointer-events-auto mt-6"
              onClick={() => window.location.reload()}
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Result overlay */}
        {(state.type === "success" || state.type === "error") && (
          <div
            className={cn(
              "absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center transition-colors duration-300",
              state.type === "success" ? "bg-success text-paper" : "bg-signal text-paper"
            )}
          >
            <h2 className="font-display text-[4.5rem] uppercase leading-none tracking-widest drop-shadow-md">
              {state.type === "success" ? "Valid" : "Denied"}
            </h2>
            <p className="mt-4 max-w-md text-xl font-bold">
              {state.type === "success" ? "Checked in successfully" : state.message}
            </p>

            {state.reg && (
              <div className="mt-8 w-full max-w-sm rounded-2xl bg-black/10 p-6 text-left shadow-inner">
                <p className="text-xs uppercase tracking-wider opacity-70">Student</p>
                <p className="text-2xl font-bold">{state.reg.name}</p>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider opacity-70">Reg no</p>
                    <p className="font-mono text-lg font-semibold">{state.reg.reg_number}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider opacity-70">Stay</p>
                    <p className="text-lg font-semibold capitalize">
                      {state.reg.stay_type === "HOSTELLER" ? "Hosteller" : "Day Scholar"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Processing overlay */}
        {state.type === "processing" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-paper/80 backdrop-blur-sm">
            <span className="size-12 animate-spin rounded-full border-4 border-spot border-t-transparent" />
            <p className="mt-4 text-sm font-semibold text-spot">Verifying...</p>
          </div>
        )}
      </div>
    </div>
  );
}