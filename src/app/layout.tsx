import type { Metadata } from "next";
import { JetBrains_Mono, Onest } from "next/font/google";
import { DemoSwitcher } from "@/components/demo-switcher";
import { BRAND } from "@/lib/solvale-data";
import "./globals.css";

const onest = Onest({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND.name} — Clean Energy, Battery Storage & EV Charging (Concept Demo)`,
  description: BRAND.description,
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${onest.variable} ${jetBrainsMono.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {children}
        <DemoSwitcher />
      </body>
    </html>
  );
}
