import type { Metadata } from "next";
import "./globals.css";
import Nav from "./components/Nav";

export const metadata: Metadata = {
  title: "CarPool Manager",
  description: "Gestione equipaggi car-sharing intelligente",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen bg-gray-50">
        <Nav />
        <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
        <footer className="text-center text-xs text-gray-400 py-6">
          Credit: EF e GPT-5 Plus
        </footer>
      </body>
    </html>
  );
}
