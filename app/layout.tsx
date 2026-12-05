import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Literata, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

// Body: Atkinson Hyperlegible Next, designed for low-vision readers. Headings: Literata.
// The two Noto faces supply Hindi and Kannada glyphs the Latin fonts do not have.
const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Literata({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva", display: "swap" });
const knda = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-knda", display: "swap" });

export const metadata: Metadata = {
  title: "Scamuraii: practise scam calls safely",
  description: "Practice calls that teach you to spot scams, in English, Hindi and Kannada.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${body.variable} ${display.variable} ${deva.variable} ${knda.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col text-[1.125rem] leading-relaxed"><ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
