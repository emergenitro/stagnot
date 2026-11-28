import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata = {
  title: { default: "Stagnot", template: "%s · Stagnot" },
  description: "Stagnot watches the standing water in your vases and plant trays, and drains it before Aedes mosquitoes can breed.",
  icons: { icon: "/icon.svg" },
};

export const viewport = { themeColor: "#f7f9fa" };

export default function RootLayout({ children }) {
  return (
    <html lang="en-SG" className={`${geist.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
