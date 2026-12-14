import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "PFO Wallet | Foresight Paths",
  description: "Pi Browser-connected, read-only Pi account observer and internal PFO/PFOs wallet workspace.",
  applicationName: "Foresight Paths",
  viewport: { width: "device-width", initialScale: 1, maximumScale: 1 }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Script src="https://sdk.minepi.com/pi-sdk.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
