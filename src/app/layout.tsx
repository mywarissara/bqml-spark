import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BqProvider } from "@/context/BqContext";
import { GeminiBuddy } from "@/components/GeminiBuddy";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BigQuery ML Playground",
  description: "A modern visual interface for BQML training and evaluation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col selection:bg-zinc-500/30 font-sans antialiased">
        <BqProvider>
          {children}
          <GeminiBuddy />
        </BqProvider>
      </body>
    </html>
  );
}


