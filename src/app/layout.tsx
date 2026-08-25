import type { Metadata } from "next";
import "./globals.css";
import { BqProvider } from "@/context/BqContext";
import { GeminiBuddy } from "@/components/GeminiBuddy";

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
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[#f8fafc] text-slate-900 selection:bg-blue-500/20">
        <BqProvider>
          {children}
          <GeminiBuddy />
        </BqProvider>
      </body>
    </html>
  );
}


