import type { Metadata } from "next";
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

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ),
  title: {
    default: "ShopPK — Pakistan's Online Marketplace",
    template: "%s | ShopPK",
  },
  description:
    "ShopPK is a modern online marketplace: electronics, fashion, home and more with cash on delivery nationwide.",
  openGraph: {
    type: "website",
    siteName: "ShopPK",
    title: "ShopPK — Pakistan's Online Marketplace",
    description:
      "ShopPK is a modern online marketplace: electronics, fashion, home and more with cash on delivery nationwide.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ShopPK — Pakistan's Online Marketplace",
    description:
      "ShopPK is a modern online marketplace: electronics, fashion, home and more with cash on delivery nationwide.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
