import type { Metadata } from "next";
import { Archivo, Inter, Noto_Serif_Display } from "next/font/google";
import "./globals.css";

const fontSans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const fontSerif = Noto_Serif_Display({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const fontArchivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://clause-guard-rho.vercel.app"),
  title: {
    default: "ClauseGuard | AI Contract Search With Citations",
    template: "%s | ClauseGuard",
  },
  description:
    "AI contract search for small legal teams. Ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal.",
  authors: [{ name: "Shehzad Akhtar" }],
  creator: "Shehzad Akhtar",
  publisher: "ClauseGuard",
  category: "Legal Technology",
  // Default-deny: only the marketing group opts back in to index/follow.
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }],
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
      className={`${fontSans.variable} ${fontSerif.variable} ${fontArchivo.variable} font-sans h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-background text-foreground antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
