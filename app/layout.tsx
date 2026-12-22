import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Wallpaper from "@/components/wallpaper";
import "./globals.css";

// iPhones and Macs use their own San Francisco (see globals.css). Inter is the closest match elsewhere.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Broke Till Friday",
  description: "Survive a month as an international student anywhere in the world, with an AI game master.",
};

// Runs before the first paint, so a saved theme never flashes the wrong colours.
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Wallpaper />
        {children}
      </body>
    </html>
  );
}
