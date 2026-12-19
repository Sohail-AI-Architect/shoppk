import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "ShopPK - Pakistan's Online Marketplace",
    template: "%s | ShopPK",
  },
  description:
    "ShopPK is a full-stack Pakistani e-commerce marketplace for electronics, fashion, home essentials, and more, with cart, checkout, admin management, and cash on delivery support.",
  keywords: [
    "ShopPK",
    "Pakistan ecommerce",
    "online marketplace",
    "Next.js ecommerce",
    "cash on delivery",
    "admin dashboard",
    "Prisma PostgreSQL",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: appUrl,
    siteName: "ShopPK",
    title: "ShopPK - Pakistan's Online Marketplace",
    description:
      "Shop electronics, fashion, home essentials, and more on ShopPK. A full-stack marketplace demo with cart, checkout, and admin dashboard.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "ShopPK online marketplace preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ShopPK - Pakistan's Online Marketplace",
    description:
      "A full-stack Next.js marketplace demo with storefront, checkout, admin dashboard, and dark/light mode.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
