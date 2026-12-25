import type { Metadata } from "next";
import { Onest } from "next/font/google";
import { DemoSwitcher } from "@/components/demo-switcher";
import { SiteChatbot } from "@/components/site-chatbot";
import { PageMotion } from "@/components/page-motion";
import { BRAND } from "@/lib/solvale-data";
import "./globals.css";

const onest = Onest({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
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
    <html lang="en" className={`${onest.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {children}
        <PageMotion />
        <DemoSwitcher />
        <SiteChatbot />
      </body>
    </html>
  );
}
