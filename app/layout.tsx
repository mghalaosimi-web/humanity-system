import type { Metadata } from "next";
import { Cairo, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/feedback/toast-provider";
import AppShell from "@/components/layout/app-shell";
import PwaRegister from "@/components/pwa/pwa-register";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { CurrentUserProvider } from "@/providers/current-user-provider";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "نظام المؤسسة الإنسانية",
  description:
    "نظام مؤسسي إنساني لإدارة الحالات المرضية والإنسانية والسجناء والعلاجات والاعتمادات المالية.",
  applicationName: "نظام المؤسسة الإنسانية",
  manifest: "/manifest.json",
  keywords: [
    "humanity-system",
    "نظام المؤسسة الإنسانية",
    "Prisma",
    "Next.js",
    "PWA",
  ],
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
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${geistMono.variable} h-full scroll-smooth`}
    >
      <head>
        <meta charSet="UTF-8" />
      </head>
      <body className="min-h-screen bg-[var(--app-bg)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <CurrentUserProvider>
            <ToastProvider>
              <PwaRegister />
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </CurrentUserProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
