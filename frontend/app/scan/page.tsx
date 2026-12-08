"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { cn, stayLabel } from "@/lib/utils";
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
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isMounted = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** True while a ticket is being checked or its result is on screen. A ref, not state:
   *  the camera callback is created once, so it would only ever see the first render's state. */
  const busy = useRef(false);
  /** Latest decode handler, so the camera callback (registered once) never goes stale. */
  const onDecode = useRef<(text: string) => void>(() => {});
  
  const [state, setState] = useState<ScanState>({ type: "idle" });
  const [stats, setStats] = useState<ScanStats | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  async function refreshStats() {
    try {
      const s = await api.scan.stats();
      setStats(s);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (isMounted.current) return; // Prevent double-init in React Strict Mode
    isMounted.current = true;

    void refreshStats();
    
    const html5QrCode = new Html5Qrcode("qr-reader", { verbose: false });
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: "environment" },
        { 
          fps: 10, 
          qrbox: { width: 280, height: 280 },
          aspectRatio: 1.0
        },
        (text) => onDecode.current(text),
        () => {} // ignore scan errors (happens every frame when no QR is visible)
      )
      .catch(() => {
        setCameraError("Couldn't open the camera. You can still upload a photo of the QR.");
      });

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode.stop().then(() => html5QrCode.clear()).catch(console.error);
      }
    };
  }, []);

  async function handleScanSuccess(decodedText: string) {
    // The camera reports the same QR ~10 times a second: only the first one counts.
    if (busy.current) return;
    busy.current = true;
    setState({ type: "processing" });
    
    if (navigator.vibrate) navigator.vibrate([50, 50, 50]);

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

    // Show the result for 3.5 seconds, then get ready for the next person.
    setTimeout(() => {
      busy.current = false;
      setState({ type: "idle" });
    }, 3500);
  }

  useEffect(() => {
    onDecode.current = (text) => void handleScanSuccess(text);
  });

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset the input so the same file can be picked again.
    e.target.value = "";
    if (!file || busy.current) return;

    // scanFile only decodes (it doesn't call the camera callback), and it can't
    // run on the instance that owns the live camera, so use a separate reader.
    const reader = new Html5Qrcode("qr-file-reader", { verbose: false });
    let decoded: string;
    try {
      decoded = await reader.scanFile(file, false);
    } catch {
      busy.current = true;
      setState({ type: "error", message: "Couldn't find a QR code in that image." });
      setTimeout(() => {
        busy.current = false;
        setState({ type: "idle" });
      }, 3000);
      return;
    } finally {
      reader.clear();
    }
    await handleScanSuccess(decoded);
  }

  const uploadButton = (
    <>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        ref={fileInputRef}
        onChange={onFileChange}
      />
      <Button
        variant="secondary"
        className="rounded-full gap-2 border-mist/50 bg-paper/50 text-ink hover:bg-fog backdrop-blur"
        onClick={() => fileInputRef.current?.click()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4" aria-hidden>
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        Upload QR from gallery
      </Button>
    </>
  );

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col bg-paper text-ink overflow-hidden">
      
      {/* Global styles to hide the library's default UI */}
      <style jsx global>{`
        #qr-reader {
          border: none !important;
          width: 100% !important;
          height: 100% !important;
        }
        #qr-reader video {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
        }
        #qr-reader__dashboard_section_csr,
        #qr-reader__header_message,
        #qr-reader__status_span,
        #qr-reader__dashboard_section {
          display: none !important;
        }
      `}</style>

      {/* Header */}
      <div className="relative z-20 flex items-center justify-between border-b border-mist bg-paper/80 px-5 py-4 backdrop-blur-md">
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

      {/* Camera Viewport */}
      <div className="relative flex-1 overflow-hidden bg-black">
        
        <div id="qr-reader" className="absolute inset-0 z-0" />
        <div id="qr-file-reader" className="hidden" aria-hidden />
        
        {/* Scan overlay frame */}
        {state.type === "idle" && !cameraError && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center">
            <div className="relative size-72 overflow-hidden rounded-3xl border-2 border-neon/50 shadow-[0_0_0_9999px_rgba(15,10,18,0.85)]">
                <div className="absolute inset-x-0 h-1 bg-neon shadow-[0_0_15px_3px_rgba(255,62,154,0.8)] animate-[scan_2s_ease-in-out_infinite]" />
                <div className="absolute left-0 top-0 size-8 rounded-tl-3xl border-l-4 border-t-4 border-neon" />
                <div className="absolute right-0 top-0 size-8 rounded-tr-3xl border-r-4 border-t-4 border-neon" />
                <div className="absolute bottom-0 left-0 size-8 rounded-bl-3xl border-b-4 border-l-4 border-neon" />
                <div className="absolute bottom-0 right-0 size-8 rounded-br-3xl border-b-4 border-r-4 border-neon" />
              </div>
            
            <p className="mt-8 text-center text-sm font-semibold uppercase tracking-widest text-neon">
              Point at the student&apos;s QR code
            </p>
            <div className="pointer-events-auto mt-12">{uploadButton}</div>
          </div>
        )}

        {cameraError && state.type === "idle" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-paper/90 p-6 text-center">
            <div className="size-16 rounded-full bg-signal/10 flex items-center justify-center mb-4">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-8 text-signal">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
            <p className="text-signal text-lg font-semibold max-w-sm">{cameraError}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {uploadButton}
              <Button variant="ghost" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </div>
          </div>
        )}

        {/* Results Overlay */}
        {state.type !== "idle" && state.type !== "processing" && (
          <div
            className={cn(
              "absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center transition-colors duration-300",
              state.type === "success" ? "bg-success text-paper" : "bg-signal text-paper"
            )}
          >
            <h2 className="font-display text-[5rem] leading-none uppercase tracking-widest drop-shadow-md">
              {state.type === "success" ? "Valid" : "Denied"}
            </h2>
            <p className="mt-4 text-xl font-bold max-w-md">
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
                  {stayLabel(state.reg.stay_type) && (
                    <div>
                      <p className="text-xs uppercase tracking-wider opacity-70">Stay</p>
                      <p className="text-lg font-semibold">{stayLabel(state.reg.stay_type)}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {state.type === "processing" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-paper/80 backdrop-blur-sm">
            <span className="size-12 animate-spin rounded-full border-4 border-spot border-t-transparent" />
            <p className="mt-4 text-sm font-semibold text-spot">Verifying…</p>
          </div>
        )}
      </div>
    </div>
  );
}