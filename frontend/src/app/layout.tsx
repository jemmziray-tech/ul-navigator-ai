import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { Providers } from "./providers";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { AdultAccessBoundary } from "@/components/adult-access";

export const metadata: Metadata = {
  title: { default: "UL Navigator AI", template: "%s · UL Navigator AI" },
  description:
    "An independent companion for adults aged 18 and over exploring University of Limerick courses, semester modules and student services with official source links.",
  metadataBase: new URL("https://ul-navigator-ai.vercel.app"),
  applicationName: "UL Navigator AI",
  icons: {
    icon: [{ url: "/icons/navigator.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/navigator-180.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "UL Navigator AI", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "UL Navigator AI", title: "UL Navigator AI", description: "For adults aged 18 and over: courses, modules and answers grounded in official UL sources." },
  twitter: { card: "summary", title: "UL Navigator AI", description: "For adults aged 18 and over: courses, modules and answers grounded in official UL sources." },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7ef" },
    { media: "(prefers-color-scheme: dark)", color: "#101c18" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IE" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh">
        <Providers><AdultAccessBoundary>{children}</AdultAccessBoundary></Providers>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
