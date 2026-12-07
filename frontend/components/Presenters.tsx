/**
 * The event's presenters: DSC (Data Science Club) and VIT Bhopal.
 * Logos are used exactly as supplied (PRODUCT.md, Brand Commitments):
 * - DSC is blue line-art on white, so it sits on its own white tile on dark grounds.
 * - VIT Bhopal uses the official white lockup on dark grounds.
 */
import Image from "next/image";
import { cn } from "@/lib/utils";

export function DscLogo({ size = 40, className }: { size?: number; className?: string }) {
  // Source is 92x92: never shown above ~48px.
  const px = Math.min(size, 48);
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-[6px] bg-white", className)}
      style={{ width: px, height: px }}
    >
      <Image
        src="/logos/dsc-logo.png"
        alt="DSC, Data Science Club"
        width={92}
        height={92}
        sizes="48px"
        loading="eager"
        className="size-full"
      />
    </span>
  );
}

export function VitBhopalLogo({ height = 32, className }: { height?: number; className?: string }) {
  return (
    <Image
      src="/logos/vit-bhopal-logo-white.png"
      alt="VIT Bhopal University"
      width={4000}
      height={1580}
      sizes="160px"
      loading="eager"
      className={cn("w-auto shrink-0", className)}
      style={{ height }}
    />
  );
}

/** "DSC × VIT Bhopal present" lockup. */
export default function Presenters({
  size = "md",
  label = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  label?: boolean;
  className?: string;
}) {
  const dsc = size === "sm" ? 32 : size === "lg" ? 48 : 44;
  const vit = size === "sm" ? 30 : size === "lg" ? 48 : 42;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <span className="flex items-center gap-3">
        <DscLogo size={dsc} />
        <svg viewBox="0 0 10 10" className="size-2.5 text-muted" aria-hidden>
          <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <VitBhopalLogo height={vit} />
      </span>
      {label && <span className="caps text-[0.6875rem] text-muted">present</span>}
    </div>
  );
}
