import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "محفظتي مصر | نظام إدارة المحافظ الإلكترونية والمبيعات",
  description:
    "منصة SaaS متكاملة لإدارة المحافظ الإلكترونية (فودافون كاش، أورنج كاش، اتصالات كاش، إنستاباي) والأرصدة النقدية والأرباح اليومية للمحلات في مصر.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={cairo.variable}>
      <body className="min-h-screen antialiased bg-[var(--bg-main)] text-[var(--text-primary)]">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="mahfaztymasr-theme"
        >
          {children}
          <Toaster
            position="top-center"
            richColors
            dir="rtl"
            toastOptions={{
              style: {
                fontFamily: "var(--font-cairo), Cairo, sans-serif",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
