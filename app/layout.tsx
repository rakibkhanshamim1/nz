
import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import CartProvider from "@/lib/CartProvider";
import ToastProvider from "@/lib/ToastProvider";
import "./globals.css";

const bricolage = localFont({
  src: [
    {
      path: "./fonts/bricolage-vietnamese.woff2",
      weight: "500 800",
      style: "normal",
    },
    {
      path: "./fonts/bricolage-latin-ext.woff2",
      weight: "500 800",
      style: "normal",
    },
    {
      path: "./fonts/bricolage-latin.woff2",
      weight: "500 800",
      style: "normal",
    },
  ],
  variable: "--font-bricolage",
  display: "swap",
});

const notoBengali = localFont({
  src: [
    {
      path: "./fonts/noto-bengali-bengali.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/noto-bengali-latin-ext.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/noto-bengali-latin.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
  variable: "--font-bengali",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Neeshanz - Next Level Tees",
  description:
    "Discover premium T-shirts that blend modern style, comfort & confidence. Upgrade your everyday look with Neeshanz.",
  keywords: [
    "Online Shopping Bangladesh",
    "Fashion Store Bangladesh",
    "Online Clothing Shop Bangladesh",
    "Best Online Fashion Store in Bangladesh",
    "Men's Clothing Bangladesh",
    "Women's Clothing Bangladesh",
    "Trendy Clothes in Bangladesh",
    "Affordable Clothing Bangladesh",
    "Online Dress Shopping Bangladesh",
  ],
  authors: [{ name: "Md Shamim Mia" }],
  creator: "Md Shamim Mia",
  publisher: "Neeshanz",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://neeshanz.com",
  ),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_BD",
    url: "/",
    siteName: "Neeshanz",
    title: "Neeshanz - Next Level Tees",
    description:
      "Discover premium T-shirts that blend modern style, comfort & confidence. Upgrade your everyday look with Neeshanz.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Neeshanz - Next Level Tees",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Neeshanz - Next Level Tees",
    description:
      "Discover premium T-shirts that blend modern style, comfort & confidence. Upgrade your everyday look with Neeshanz.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    // Google Search Console → renders <meta name="google-site-verification" content="..." />
    google: "eypy0U4rXQ-igFtFGd7vJqyE1W05JANz6JSSLJj5mtQ",
    // yandex: "your-yandex-verification-code",
  },
};

// Google Tag Manager container (manage Google Analytics and other tags from tagmanager.google.com)
const GTM_ID = "GTM-NLS55XL3";

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://neeshanz.com/#website",
      name: "Neeshanz",
      alternateName: ["Neeshanz Fashion", "neeshanz.com", "neeshanz"],
      url: "https://neeshanz.com",
      description:
        "Discover premium T-shirts that blend modern style, comfort & confidence. Upgrade your everyday look with Neeshanz.",
      publisher: {
        "@id": "https://neeshanz.com/#store",
      },
      inLanguage: ["en-BD", "bn-BD"],
    },
    {
      "@type": "OnlineStore",
      "@id": "https://neeshanz.com/#store",
      name: "Neeshanz",
      alternateName: "Neeshanz Fashion",
      url: "https://neeshanz.com",
      description:
        "Discover premium T-shirts that blend modern style, comfort & confidence. Upgrade your everyday look with Neeshanz.",
      logo: {
        "@type": "ImageObject",
        url: "https://neeshanz.com/logo.png",
        width: 512,
        height: 512,
      },
      image: "https://neeshanz.com/logo.png",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.dataset.theme='dark';else if(t==='light')delete document.documentElement.dataset.theme;}catch(e){}`,
          }}
        />
        {/* Neeshanz Website SEO Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body
        className={`${bricolage.variable} ${notoBengali.variable} antialiased bg-bg text-ink`}
      >
        {/* Google Tag Manager (noscript fallback) — must be the first thing in <body> */}
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {/* Google Tag Manager — official loader; afterInteractive keeps it off the critical render path */}
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>
        <CartProvider>
          <ToastProvider>{children}</ToastProvider>
        </CartProvider>
      </body>
    </html>
  );
}
