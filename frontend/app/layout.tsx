import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { AppProviders } from "@/providers/AppProviders";

export const metadata: Metadata = {
  title: {
    default: "BLOODLINK — Donate blood. Save a life.",
    template: "%s | BLOODLINK",
  },
  description:
    "BLOODLINK connects willing blood donors with people who need blood, with privacy-first discovery and clinically responsible guidance.",
  applicationName: "BLOODLINK",
  manifest: "/manifest.json",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
  openGraph: {
    title: "BLOODLINK",
    description: "Community blood donation, donor discovery and emergency response.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#8B1538",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Extensions may inject attributes (e.g. data-qb-installed) into <html>
  // before hydration; suppressing attribute warnings there is the documented remedy.
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <AppProviders>
          <Header />
          <main id="main-content" className="flex-1">{children}</main>
          <Footer />
          {/* WebSocket signalling is optional; messaging currently polls REST every 10-30s. */}
        </AppProviders>
      </body>
    </html>
  );
}
