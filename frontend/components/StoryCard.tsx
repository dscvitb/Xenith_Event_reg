"use client";

/**
 * 1080x1920 share card for WhatsApp status / Instagram story.
 * No QR, reg number, phone or email: the card is meant to be posted publicly.
 */
import { useEffect, useState } from "react";
import { Button, Card, CardBody, CardHeader } from "@/components/ui/ui";
import { downloadDataUrl } from "@/lib/utils";

type Props = { name: string; eventName: string; date: string; venue: string };

const W = 1080;
const H = 1920;

/**
 * next/font registers fonts under generated family names, so read the real
 * family list from the CSS variables set in app/layout.tsx.
 */
function fontFamily(cssVar: "--font-shoulders" | "--font-bricolage"): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
  return value ? `${value}, system-ui, sans-serif` : "system-ui, sans-serif";
}

// Helper to load images into the canvas
const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
};

async function drawCard({ name, eventName, date, venue }: Props): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const display = fontFamily("--font-shoulders");
  const text = fontFamily("--font-bricolage");

  // ── 1. Background & Spotlight ──────────────────────────────────────
  ctx.fillStyle = "#0f0a12"; // Night
  ctx.fillRect(0, 0, W, H);

  const spot = ctx.createRadialGradient(W / 2, 400, 100, W / 2, 400, 1000);
  spot.addColorStop(0, "rgba(255, 62, 154, 0.15)"); // Neon glow
  spot.addColorStop(1, "rgba(15, 10, 18, 0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // ── 2. Load Logos ──────────────────────────────────────────────────
  try {
    const dscLogo = await loadImage("/logos/dsc-logo.png");
    const vitLogo = await loadImage("/logos/vit-bhopal-logo-white.png");

    ctx.drawImage(dscLogo, 80, 80, 140, 140);
    ctx.drawImage(vitLogo, W - 80 - 240, 100, 240, 80);
  } catch {
    // Draw the card without the logos rather than not at all.
  }

  ctx.textAlign = "center";

  // ── 3. Top Text ────────────────────────────────────────────────────
  ctx.fillStyle = "#a796ab"; // Muted
  ctx.font = `600 36px ${text}`;
  ctx.fillText("I'M GOING TO", W / 2, 400);

  ctx.fillStyle = "#ffe4f1"; // Neon Core
  ctx.font = `800 140px ${display}`;
  ctx.shadowColor = "#ff3e9a";
  ctx.shadowBlur = 40;
  ctx.fillText(eventName.toUpperCase(), W / 2, 540);
  
  ctx.shadowBlur = 0; // Reset

  // ── 4. The Ticket ──────────────────────────────────────────────────
  ctx.fillStyle = "#170f1c"; // Booth
  ctx.beginPath();
  ctx.roundRect(90, 680, 900, 760, 48);
  ctx.fill();

  // Ticket border
  ctx.strokeStyle = "#ff3e9a";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Side notches
  ctx.fillStyle = "#0f0a12";
  for (const x of [90, 990]) {
    ctx.beginPath();
    ctx.arc(x, 1060, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff3e9a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, 1060, 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tear line
  ctx.strokeStyle = "#35273f"; // Mist
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 16]);
  ctx.beginPath();
  ctx.moveTo(160, 1060);
  ctx.lineTo(920, 1060);
  ctx.stroke();
  ctx.setLineDash([]);

  // ── 5. Ticket Content ──────────────────────────────────────────────
  const fitText = (value: string, y: number, size: number, color: string, weight = "700", max = 780) => {
    let s = size;
    do {
      ctx.font = `${weight} ${s}px ${text}`;
      s -= 2;
    } while (ctx.measureText(value).width > max && s > 20);
    ctx.fillStyle = color;
    ctx.fillText(value, W / 2, y, max);
  };

  fitText(name, 880, 80, "#f7efe4", "800");
  
  ctx.fillStyle = "#a796ab";
  ctx.font = `500 40px ${text}`;
  ctx.fillText("has a ticket", W / 2, 960);

  // Divider
  ctx.fillStyle = "#211729"; // Fog
  ctx.fillRect(200, 1150, 680, 2);

  // Date & Venue
  fitText(date, 1240, 52, "#ffc46b", "700"); // Spot
  fitText(venue, 1320, 44, "#ddd0d6", "500");

  // ── 6. Footer ──────────────────────────────────────────────────────
  ctx.fillStyle = "#f7efe4";
  ctx.font = `800 56px ${display}`;
  ctx.fillText("SEE YOU THERE!", W / 2, 1620);

  ctx.fillStyle = "#a796ab";
  ctx.font = `600 32px ${text}`;
  ctx.fillText("PRESENTED BY DSC, VIT BHOPAL", W / 2, 1750);

  return canvas.toDataURL("image/png");
}

export default function StoryCard({ name, eventName, date, venue }: Props) {
  const [image, setImage] = useState("");

  useEffect(() => {
    let active = true;
    
    // Wait for the web fonts, or the canvas falls back to a system font.
    void document.fonts.ready
      .then(() => drawCard({ name, eventName, date, venue }))
      .then((dataUrl) => {
        if (active && dataUrl) setImage(dataUrl);
      });

    return () => {
      active = false;
    };
  }, [name, eventName, date, venue]);

  if (!image) {
    return (
      <Card>
        <CardBody className="flex h-64 items-center justify-center">
          <span className="animate-pulse text-muted">Generating your story card…</span>
        </CardBody>
      </Card>
    );
  }

  const fileName = "xenith-story-card.png";
  const download = () => downloadDataUrl(image, fileName);

  const share = async () => {
    try {
      const blob = await (await fetch(image)).blob();
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") download();
    }
  };

  return (
    <Card>
      <CardHeader 
        title="Share on your story" 
        description="Safe to post. It has no QR or personal details except your name." 
      />
      <CardBody className="flex flex-col items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- canvas data: URL */}
        <img
          src={image}
          alt="Preview of your story card" 
          className="w-56 rounded-xl border border-mist shadow-2xl" 
        />
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => void share()}>Share</Button>
          <Button variant="secondary" onClick={download}>
            Download card
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}