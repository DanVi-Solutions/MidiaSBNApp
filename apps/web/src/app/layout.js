import { Geist, Geist_Mono } from "next/font/google";
import { BrandSplash } from "@/components/splash/BrandSplash";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { SPLASH_INIT_SCRIPT } from "@/lib/brandSplash";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Servus",
    template: "%s | Servus",
  },
  description: "Escalas, agenda e ministérios da igreja em um só lugar.",
  applicationName: "Servus",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "./",
    siteName: "Servus",
    images: [
      {
        url: "/icons/icon-192.png",
        width: 192,
        height: 192,
        alt: "Servus",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary",
  },
  appleWebApp: {
    capable: true,
    title: "Servus",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: { url: "/icon.svg?v=servus", type: "image/svg+xml", sizes: "any" },
    apple: "/icons/apple-touch-icon.png?v=servus",
  },
};

export const viewport = {
  themeColor: "#05070c",
};

const THEME_INIT_SCRIPT = `(function(){var t="light";try{var p=window.localStorage.getItem("servus_theme_v1");if(p==="dark"||p==="light"){t=p;}else if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches){t="dark";}}catch(e){}document.documentElement.dataset.theme=t;})();`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT + SPLASH_INIT_SCRIPT,
          }}
        />
      </head>
      <body>
        <BrandSplash />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
