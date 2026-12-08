"use client";

/**
 * 1080x1920 share card for WhatsApp status / Instagram story.
 * No QR, reg number, phone or email: the card is public.
 *
 * Drawn on a canvas, so the colours are the hex values of the globals.css
 * tokens. Content stays clear of the top and bottom strips that story apps cover.
 */
import { useEffect, useState } from "react";
import { Alert, Button, Card, CardBody, CardHeader, Skeleton } from "@/components/ui/ui";
import { downloadDataUrl } from "@/lib/utils";

type Props = { name: string; eventName: string; date: string; venue: string };

const W = 1080;
const H = 1920;
const FILE_NAME = "xenith-story-card.png";

const C = {
  paper: "#0f0a12",
  brick: "#2a1a26",
  mist: "#35273f",
  ink: "#f7efe4",
  silver: "#cbbfd0",
  muted: "#a796ab",
  neon: "#ff3e9a",
  neonHot: "#ff70b4",
  neonCore: "#ffe4f1",
  spot: "#ffc46b",
};

type Ctx = CanvasRenderingContext2D;
type Fonts = { display: string; body: string };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

/** next/font renames the families, so read them from the CSS variables. */
async function loadFonts(): Promise<Fonts> {
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-shoulders").trim() || "system-ui, sans-serif";
  const body = css.getPropertyValue("--font-bricolage").trim() || "system-ui, sans-serif";
  await Promise.all(
    [`300 100px ${display}`, `800 100px ${display}`, `500 40px ${body}`, `700 40px ${body}`].map((f) =>
      document.fonts.load(f),
    ),
  );
  return { display, body };
}

/** Sets the largest font (up to `size`) at which `value` fits in `max` px. */
function fit(ctx: Ctx, value: string, size: number, max: number, weight: number, family: string): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(value).width > max && s > 20) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

/** Tracked caps, centred on x. */
function caps(ctx: Ctx, value: string, x: number, y: number, spacing: number) {
  ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(value.toUpperCase(), x + spacing / 2, y);
  ctx.letterSpacing = "0px";
}

/** The club's back wall with a warm spotlight on it. */
function drawRoom(ctx: Ctx) {
  ctx.fillStyle = C.brick;
  ctx.fillRect(0, 0, W, H);

  const bw = 270;
  const bh = 96;
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  for (let row = 0; row * bh < H; row++) {
    ctx.fillRect(0, row * bh, W, 5);
    for (let x = row % 2 ? bw / 2 : 0; x < W; x += bw) ctx.fillRect(x, row * bh, 5, bh);
  }

  const glow = (x: number, y: number, r: number, inner: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(W / 2, 640, 760, "rgba(255, 62, 154, 0.22)");
  glow(W / 2, 1330, 800, "rgba(255, 196, 107, 0.20)");

  const shade = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1200);
  shade.addColorStop(0, "rgba(15, 10, 18, 0)");
  shade.addColorStop(1, "rgba(15, 10, 18, 0.94)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
}

/** Presenter lockup, logos as supplied: DSC on its white tile, VIT in white. */
function drawPresenters(ctx: Ctx, fonts: Fonts, dsc: HTMLImageElement, vit: HTMLImageElement) {
  const tile = 132;
  const vitH = 132;
  const vitW = (vit.naturalWidth / vit.naturalHeight) * vitH;
  const gap = 92;
  const left = (W - tile - gap - vitW) / 2;
  const top = 170;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(left, top, tile, tile, 18);
  ctx.fill();
  ctx.drawImage(dsc, left + 6, top + 6, tile - 12, tile - 12);

  const cx = left + tile + gap / 2;
  const cy = top + tile / 2;
  ctx.strokeStyle = C.muted;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 13);
  ctx.lineTo(cx + 13, cy + 13);
  ctx.moveTo(cx + 13, cy - 13);
  ctx.lineTo(cx - 13, cy + 13);
  ctx.stroke();

  ctx.drawImage(vit, left + tile + gap, top, vitW, vitH);

  ctx.fillStyle = C.muted;
  ctx.font = `700 28px ${fonts.body}`;
  caps(ctx, "present", W / 2, 372, 12);
}

/** Event name as a pink neon sign, with a trailing version number in amber. */
function drawSign(ctx: Ctx, fonts: Fonts, eventName: string) {
  const [, word = eventName, version = ""] = eventName.trim().match(/^(.*?)\s+(\d+(?:\.\d+)?)$/) ?? [];
  const title = word.toUpperCase();

  ctx.fillStyle = C.silver;
  ctx.font = `700 38px ${fonts.body}`;
  caps(ctx, "I'm going to", W / 2, 462, 8);

  fit(ctx, title, 330, 900, 300, fonts.display);
  ctx.fillStyle = C.neonCore;
  for (const [color, blur] of [
    [C.neon, 90],
    [C.neon, 45],
    [C.neonHot, 18],
  ] as const) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillText(title, W / 2, 760);
  }
  ctx.shadowBlur = 0;

  if (version) {
    ctx.save();
    ctx.translate(866, 864);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.fillStyle = C.spot;
    ctx.font = `800 120px ${fonts.display}`;
    ctx.fillText(version, 0, 0);
    ctx.restore();
  }

  ctx.fillStyle = C.ink;
  fit(ctx, "A STAND-UP COMEDY NIGHT", 68, version ? 640 : 900, 800, fonts.display);
  ctx.fillText("A STAND-UP COMEDY NIGHT", version ? 425 : W / 2, 850);
}

/** The ticket stub: a light slab with punched notches and a tear line. */
function drawTicket(ctx: Ctx, fonts: Fonts, { name, date, venue }: Props) {
  const x = 90;
  const y = 940;
  const w = W - 2 * x;
  const h = 640;
  const tear = y + 330;
  const notch = 44;

  // Built on its own canvas so the notches can be cut out without erasing the wall.
  const stub = document.createElement("canvas");
  stub.width = W;
  stub.height = H;
  const s = stub.getContext("2d")!;
  s.fillStyle = C.ink;
  s.beginPath();
  s.roundRect(x, y, w, h, 48);
  s.fill();
  s.globalCompositeOperation = "destination-out";
  for (const nx of [x, x + w]) {
    s.beginPath();
    s.arc(nx, tear, notch, 0, Math.PI * 2);
    s.fill();
  }

  ctx.shadowColor = "rgba(255, 62, 154, 0.45)";
  ctx.shadowBlur = 80;
  ctx.shadowOffsetY = 24;
  ctx.drawImage(stub, 0, 0);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = "rgba(15, 10, 18, 0.3)";
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 16]);
  ctx.beginPath();
  ctx.moveTo(x + notch + 24, tear);
  ctx.lineTo(x + w - notch - 24, tear);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = C.neon;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 150, y + 48, 300, 62, 31);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.font = `700 28px ${fonts.body}`;
  caps(ctx, "Admit one", W / 2, y + 89, 6);

  const who = name.trim().toUpperCase();
  fit(ctx, who, 128, w - 120, 800, fonts.display);
  ctx.fillStyle = C.paper;
  ctx.fillText(who, W / 2, y + 232, w - 120);
  ctx.fillStyle = "rgba(15, 10, 18, 0.65)";
  ctx.font = `500 38px ${fonts.body}`;
  ctx.fillText("has a ticket", W / 2, y + 292);

  const row = (label: string, value: string, top: number) => {
    ctx.fillStyle = "rgba(15, 10, 18, 0.6)";
    ctx.font = `700 24px ${fonts.body}`;
    caps(ctx, label, W / 2, top, 6);
    ctx.fillStyle = C.paper;
    fit(ctx, value, 52, w - 120, 700, fonts.body);
    ctx.fillText(value, W / 2, top + 62, w - 120);
  };
  row("When", date, tear + 82);
  row("Where", venue, tear + 202);
}

async function drawCard(props: Props): Promise<string> {
  const [fonts, dsc, vit] = await Promise.all([
    loadFonts(),
    loadImage("/logos/dsc-logo.png"),
    loadImage("/logos/vit-bhopal-logo-white.png"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  ctx.textAlign = "center";

  drawRoom(ctx);
  drawPresenters(ctx, fonts, dsc, vit);
  drawSign(ctx, fonts, props.eventName);
  drawTicket(ctx, fonts, props);

  ctx.fillStyle = C.ink;
  ctx.font = `800 76px ${fonts.display}`;
  ctx.fillText("SEE YOU THERE!", W / 2, 1695);
  ctx.fillStyle = C.muted;
  ctx.font = `700 27px ${fonts.body}`;
  caps(ctx, "DSC, the Data Science Club · VIT Bhopal", W / 2, 1752, 4);

  return canvas.toDataURL("image/png");
}

export default function StoryCard({ name, eventName, date, venue }: Props) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    drawCard({ name, eventName, date, venue }).then(
      (url) => {
        if (!active) return;
        setImage(url);
        setFailed(false);
      },
      (err) => {
        console.error("[StoryCard]", err);
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [name, eventName, date, venue, attempt]);

  const download = () => downloadDataUrl(image, FILE_NAME);

  const share = async () => {
    try {
      const blob = await (await fetch(image)).blob();
      const file = new File([blob], FILE_NAME, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download();
      }
    } catch (e) {
      // User closed the share sheet: do nothing. Otherwise fall back to download.
      if ((e as Error).name !== "AbortError") download();
    }
  };

  return (
    <Card>
      <CardHeader title="Share on your story" description="Safe to post. It has no QR or personal details except your name." />
      <CardBody className="flex flex-col items-center gap-5">
        {failed ? (
          <Alert
            tone="danger"
            title="Couldn't make your story card"
            className="w-full"
            action={
              <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Retry
              </Button>
            }
          >
            Check your connection and try again.
          </Alert>
        ) : !image ? (
          <Skeleton className="aspect-[9/16] w-64 rounded-2xl" />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- canvas data: URL */}
            <img
              src={image}
              alt={`Story card: ${name} is going to ${eventName}, ${date}, ${venue}`}
              width={W}
              height={H}
              className="h-auto w-64 -rotate-2 rounded-2xl border border-mist shadow-[0_30px_60px_-30px_rgb(0_0_0/0.95)] transition-transform duration-500 ease-out-expo hover:rotate-0 hover:scale-[1.03]"
            />
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => void share()}>Share</Button>
              <Button variant="secondary" onClick={download}>
                Download card
              </Button>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
