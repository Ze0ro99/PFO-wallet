import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "PFO Wallet", description: "Private Pi account view and internal PFO/PFOs accounting" };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
