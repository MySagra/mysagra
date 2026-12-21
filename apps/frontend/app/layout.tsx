import type { Metadata, Viewport } from "next";
import { Inter, Work_Sans } from "next/font/google";
import { Providers } from "@/components/shell/providers";
import { getI18n } from "@/lib/i18n/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const workSans = Work_Sans({ subsets: ["latin"], variable: "--font-work-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "MyAmministratore", template: "%s · MyAmministratore" },
  description: "Pannello di gestione MySagra",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
  ],
};

// Direction contract, kept in the emitted markup so the finish review can audit the build
const CONTRACT = `<!--
THESIS: MyAmministratore owns the two moments of a sagra, the night of service and the week of setup, as two modes behind one switch; it refuses the one-table-per-entity admin ("phpMyAdmin but nicer").
OWN-WORLD: MySagra family. Warm off-white #FAFAF7 / white surfaces / ink #111111 by day, warm near-black #121211 by night; yellow #FECC01 only on primary actions, selection, the mode switch's live dot and focus. Inter bold headings, Work Sans UI, tabular numerals. 8/12/20 radii, pill buttons, hairline borders, soft and lifted shadows.
STORY: In Servizio the manager finds an order in seconds, marks dishes sold out with one tap and glances at takings; in Allestimento a volunteer follows "Pronti per aprire" from an empty sagra to a working one.
FIRST VIEWPORT: Top bar with sagra name, Servizio | Allestimento segmented switch, customer-app status, search. Below, full-width order search; dish tiles (2/3 width) to toggle sold out; takings and latest orders (1/3); end-of-night strip. Phone: bottom tabs Ordini, Esauriti, Incasso, Altro.
FORM: Servizio / Allestimento, #1 of 7 ranked structures, seed aac603e8.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  return (
    <html lang={locale} suppressHydrationWarning className={`${inter.variable} ${workSans.variable}`}>
      <body>
        <template dangerouslySetInnerHTML={{ __html: CONTRACT }} />
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
