import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@/styles/globals.scss";

export const metadata: Metadata = {
  title: {
    default: "Vladislav Solomonov",
    template: "%s — Vladislav Solomonov",
  },
  description: "Developer, mathematician, and creative coder.",
  openGraph: {
    type: "website",
    title: "Vladislav Solomonov",
    description: "Developer, mathematician, and creative coder.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
