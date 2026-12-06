import type { Metadata } from "next";
import { headers } from "next/headers";
import { Archivo } from "next/font/google";
import { TooltipProvider } from "@warraunty/core/ui/tooltip";
import { AuthProvider } from "@/lib/auth/auth-context";
import { THEME_SCRIPT, ThemeProvider } from "@warraunty/core/theme";
import "./globals.css";

// One family at two widths: semi-condensed for titles and plates (the voice of
// an equipment rating plate), normal width for everything you read.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "WarAunty",
  description: "Enterprise warranty and claims portal",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Set by middleware.ts for this request; the CSP only runs scripts that carry it.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} h-full antialiased`}
    >
      <head>
        {/* Sets the theme class before first paint, so there is no flash. Browsers
            hide a script's nonce from the DOM once it runs, so React would see a
            mismatch on hydration: that one difference is expected. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
