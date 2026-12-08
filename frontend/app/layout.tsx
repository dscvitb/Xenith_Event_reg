import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Bricolage_Grotesque, Geist_Mono } from "next/font/google";
import Footer from "@/components/Footer";
import MotionProvider from "@/components/MotionProvider";
import Navbar from "@/components/Navbar";
import { Toaster } from "@/components/ui/Toast";
import "./globals.css";

// Marquee and neon lettering: thin weights read as tubes, heavy weights as signage.
const shoulders = Big_Shoulders({
  variable: "--font-shoulders",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  adjustFontFallback: false,
});

// Text voice: a grotesque with a little wobble in it.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Xenith 2.0 | A stand-up comedy night by DSC, VIT Bhopal",
    template: "%s | Xenith 2.0",
  },
  description:
    "Register for Xenith 2.0, the stand-up comedy night by DSC, the Data Science Club of VIT Bhopal. Upload your payment screenshot and get your QR ticket.",
};

export const viewport: Viewport = {
  themeColor: "#0f0a12",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${shoulders.variable} ${bricolage.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <MotionProvider>
          <Navbar />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
          <Footer />
          <Toaster />
        </MotionProvider>
      </body>
    </html>
  );
}
