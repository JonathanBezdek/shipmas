import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { TAGLINE } from "@/lib/agent-docs";
import "./globals.css";

const description = TAGLINE;

export const metadata: Metadata = {
  metadataBase: new URL("https://shipmas.dev"),
  title: "shipmas: launch clips from merged pull requests, in Slack",
  description,
  keywords: ["launch clip", "pull request", "Slack"],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "shipmas",
    description,
    url: "https://shipmas.dev",
    images: [{ url: "/shipmas-og-1200x630.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/shipmas-og-1200x630.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
