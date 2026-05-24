import type { Metadata } from "next";
import { Cairo, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/feedback/toast-provider";
import AppShell from "@/components/layout/app-shell";
import PwaRegister from "@/components/pwa/pwa-register";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { CurrentUserProvider } from "@/providers/current-user-provider";
import ErrorBoundary from "@/components/shared/error-boundary";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "M.GH.AL ERP",
  description: "نظام إنساني وطبي متكامل لإدارة المرضى والسجناء والصيدلية والمالية والتقارير.",
  applicationName: "M.GH.AL ERP",
  manifest: "/manifest.json",
  keywords: ["M.GH.AL ERP", "الإنسانية تجمعنا", "Next.js", "Prisma", "PWA"],
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${geistMono.variable} h-full scroll-smooth`}>
      <head>
        <meta charSet="UTF-8" />
      </head>
      <body className="min-h-screen bg-[var(--app-bg)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <CurrentUserProvider>
            <ToastProvider>
              <PwaRegister />
              <ErrorBoundary>
                <AppShell>{children}</AppShell>
              </ErrorBoundary>
            </ToastProvider>
          </CurrentUserProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
