import type { Metadata } from "next";
import { Darker_Grotesque } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import "@/styles/globals.scss";

const darkerGrotesque = Darker_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-darker-grotesque",
  display: "swap",
});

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
      className={`${darkerGrotesque.variable} ${GeistMono.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
