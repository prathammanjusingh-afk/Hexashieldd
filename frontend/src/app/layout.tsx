import type { Metadata } from "next";
import { Sora, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import "./globals.css";
import { HexaShieldProvider } from "@/lib/hexashield-context";
import { PageTransition } from "@/components/layout/PageTransition";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "HexaShield — Passive web security posture inspection",
  description:
    "Non-invasive website security inspection covering TLS certificates, HTTP defense headers, cookie attributes, and DNS anti-spoofing records.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${sora.variable} ${plusJakarta.variable} ${spaceMono.variable}`}
    >
      <body className="min-h-screen bg-[#080A0C] text-[#F1F4F6] font-sans antialiased selection:bg-[#9AA5AE]/25 selection:text-[#F1F4F6]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-[8px] focus:bg-[#E9AE55] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#080A0C]"
        >
          Skip to content
        </a>
        <HexaShieldProvider>
          <PageTransition>{children}</PageTransition>
        </HexaShieldProvider>
      </body>
    </html>
  );
}
