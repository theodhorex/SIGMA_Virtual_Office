import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { IdleLogoutWatcher } from "@/components/idle-logout-watcher";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Virtual Office",
  description: "Kantor virtual 2D multipemain",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={jakarta.className}>
      <body className="min-h-screen bg-[#F7F8FA] text-[#20262E] antialiased">
        <IdleLogoutWatcher />
        {children}
      </body>
    </html>
  );
}
