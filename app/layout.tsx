import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const fraunces = localFont({
  src: "../public/studio/fraunces.woff2",
  weight: "100 900",
  variable: "--font-fraunces",
  display: "swap",
});

const manrope = localFont({
  src: "../public/studio/manrope.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Balle Balle | Mehndi & Dholki Rentals",
  icons: { icon: "/studio/bloom.svg" },
  description:
    "Customize South Asian event rentals with curated styling, delivery, and pickup options.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${manrope.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full font-sans text-ink">{children}</body>
    </html>
  );
}
