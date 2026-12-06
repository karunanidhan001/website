import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { THEME_SCRIPT, ThemeProvider } from "@warraunty/core/theme";
import { TooltipProvider } from "@warraunty/core/ui/tooltip";
import { SessionProvider } from "@/lib/auth/session";
import "./globals.css";

// One family at two widths: semi-condensed for titles and plates (the voice of
// an equipment rating plate), normal width for everything you read.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Your equipment | WarAunty",
  description: "Every warranty you saved in the WarAunty app, grouped by the machine it covers",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} h-full antialiased`}
    >
      <head>
        {/* Sets the theme class before first paint, so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>
          <SessionProvider>
            <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
