import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter, UnifrakturMaguntia, Orbitron, Exo_2 } from "next/font/google";
import "./globals.css";
import HUD from "@/components/HUD";
import { SocketProvider } from "@/providers/SocketProvider";
import GlobalBanner from "@/components/GlobalBanner";
import NeonNavbar from "@/components/NeonNavbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const unifra = UnifrakturMaguntia({ subsets: ["latin"], weight: "400", variable: "--font-unifra" });
const orbitron = Orbitron({ subsets: ["latin"], variable: "--font-orbitron" });
const exo2 = Exo_2({ subsets: ["latin"], variable: "--font-exo2" });

export const metadata: Metadata = {
  title: {
    default: "LangQuest — Co‑op Language Quests",
    template: "%s • LangQuest",
  },
  description:
    "An AI-powered, co-op, quest-based language learning game with CFG/CYK parsing, DFA micro-checks, and cinematic UX.",
  applicationName: "LangQuest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${unifra.variable} ${orbitron.variable} ${exo2.variable} antialiased`}>
        <SocketProvider>
          <div className="min-h-dvh flex flex-col bg-arcane">
            <HUD />
            <GlobalBanner />

            {/* Global Fixed Navbar */}
            <NeonNavbar />

            {/* Main content with top padding to clear fixed navbar */}
            <div className="flex-1 pt-16">{children}</div>

            {/* Global Footer */}
            <footer className="py-6 text-center text-sm opacity-70 border-t border-white/10">
              {new Date().getFullYear()} LangQuest · Crafted with neon & syntax
            </footer>
          </div>
        </SocketProvider>
      </body>
    </html>
  );
}
