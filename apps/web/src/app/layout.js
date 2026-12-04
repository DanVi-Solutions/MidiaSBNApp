import { Geist_Mono, Outfit } from "next/font/google";
import { BrandSplash } from "@/components/splash/BrandSplash";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { SPLASH_INIT_SCRIPT } from "@/lib/brandSplash";
import { SITE_URL } from "@/lib/siteUrl";
import appleTouchIcon from "../../public/icons/apple-touch-icon.png";
import shareIcon from "../../public/icons/icon-192.png";
import tabIcon from "./icon.svg";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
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
        url: shareIcon.src,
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
    icon: { url: tabIcon.src, type: "image/svg+xml", sizes: "any" },
    apple: appleTouchIcon.src,
  },
  verification: {
    google: "MEl_-o2NAROU3Drb7yBy8gTLLvYrwIhF95H--eGZ7H4",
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
      className={`${outfit.variable} ${geistMono.variable}`}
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
