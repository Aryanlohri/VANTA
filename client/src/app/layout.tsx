import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { VANTA_BRAND } from "@/lib/brand";
import "./globals.css";

const manrope = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-manrope",
});

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  weight: "300 700",
  style: "normal",
  display: "swap",
  variable: "--font-space-grotesk",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: `${VANTA_BRAND.name} — AI Code Intelligence`,
  description: "AI-powered code review platform. Get instant line-by-line feedback, detect bugs, security vulnerabilities, and performance issues. Built for developers who ship.",
  keywords: ["code review", "AI", "code quality", "developer tools", "GitHub", VANTA_BRAND.name, VANTA_BRAND.author],
  authors: [{ name: VANTA_BRAND.author, url: VANTA_BRAND.profileUrl }],
  creator: VANTA_BRAND.author,
  publisher: VANTA_BRAND.author,
};

import QueryProvider from '@/lib/QueryProvider';
import { LazyMotion, domMax } from 'framer-motion';
import { ToastContainer } from '@/components/ui/Toast';
import { ShortcutSheet } from '@/components/ui/ShortcutSheet';
import { ConnectivityBanner } from '@/components/ui/ConnectivityBanner';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { TopProgressBar } from '@/components/ui/TopProgressBar';
import { VantaLoader } from '@/components/ui/VantaLoader';
import { Suspense } from 'react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${manrope.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased min-h-screen">
        <Script
          id="vanta-loader-bootstrap"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(sessionStorage.getItem('vanta_loaded')==='true'){var h=document.documentElement;h.classList.add('vanta-skip-loader');h.dataset.vantaReady='true';}}catch(e){}})();`,
          }}
        />
        <VantaLoader />
        <Suspense fallback={null}><TopProgressBar /></Suspense>
        <DemoBanner />
        <ConnectivityBanner />
        <QueryProvider>
          <LazyMotion features={domMax}>
          {children}
          </LazyMotion>
        </QueryProvider>
        <ToastContainer />
        <ShortcutSheet />
      </body>
    </html>
  );
}
