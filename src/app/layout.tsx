import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ionetech DTE — Facturación Electrónica",
  description: "Sistema Web de Facturación Electrónica y Control de CAF — Ionetech SpA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
