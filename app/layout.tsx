import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/standard.css";
import "./globals.css";
import { profile, siteUrl } from "./data";

const title = `${profile.name} — ${profile.title}`;
const description =
  "Mobile apps in React Native and Flutter, Next.js front ends and NestJS services. See my projects, experience and contact details.";
const image = {
  url: new URL("og.jpg", siteUrl).href, // 1200 x 630, in /public
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: `${profile.name}, ${profile.title}, in 3D lettering beside a phone`,
};

// Favicons are picked up automatically from app/favicon.ico, app/icon1.svg, app/icon2.png and app/apple-icon.png.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  authors: [{ name: profile.name, url: siteUrl }],
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: profile.name,
    title,
    description,
    locale: "en_US",
    images: [image],
  },
  twitter: { card: "summary_large_image", title, description, images: [{ url: image.url, alt: image.alt }] },
};

export const viewport: Viewport = { themeColor: "#051416" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
