import type { Metadata, Viewport } from "next";
import { Darker_Grotesque } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import "@/styles/globals.scss";

const darkerGrotesque = Darker_Grotesque({
  subsets: ["latin"],
  variable: "--font-darker-grotesque",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#281B3B",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://vlat247.me"),
  title: {
    default: "Vladislav Solomonov — Frontend Engineer & Designer",
    template: "%s — Vladislav Solomonov",
  },
  description:
    "Interactive 3D cosmic portfolio of Vladislav Solomonov — Frontend Engineer & Designer based in Astana, Kazakhstan.",
  openGraph: {
    type: "website",
    url: "https://vlat247.me",
    siteName: "vlat247.me",
    title: "Vladislav Solomonov — Frontend Engineer & Designer",
    description:
      "Interactive 3D cosmic portfolio of Vladislav Solomonov — Frontend Engineer & Designer based in Astana, Kazakhstan.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Vladislav Solomonov — Frontend Engineer & Designer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vladislav Solomonov — Frontend Engineer & Designer",
    description:
      "Interactive 3D cosmic portfolio of Vladislav Solomonov — Frontend Engineer & Designer based in Astana, Kazakhstan.",
    images: ["/og-image.png"],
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
