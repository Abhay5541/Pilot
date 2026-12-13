import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import { CartProvider } from "@/components/CartContext";
import { PostHogProvider } from "@/components/PostHogProvider";
import { Toaster } from "@/components/base/toast/toast";
import "./globals.css";

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-oswald",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Theatre Snacks — QR Interval Ordering",
  description:
    "Scan, order snacks from your seat, pay with UPI, and collect pre-packed at the interval.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${inter.variable} dark antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-bg text-ink font-body">
        <PostHogProvider>
          <CartProvider>{children}</CartProvider>
          <Toaster />
        </PostHogProvider>
      </body>
    </html>
  );
}
