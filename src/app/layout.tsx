import Link from "next/link";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata = {
  title: "Local Apple Health Dashboard",
  description: "Local-first Apple Health XML dashboard"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="app-header">
          <div className="container header-inner">
            <h1>Apple Health Dashboard</h1>
            <nav>
              <Link href="/">Dashboard</Link>
              <Link href="/upload">Upload</Link>
              <Link href="/trends">Trends</Link>
              <Link href="/records">Records</Link>
            </nav>
          </div>
        </header>
        <main className="container page-content">{children}</main>
      </body>
    </html>
  );
}
