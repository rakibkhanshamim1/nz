/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Product images are uploaded to this server and served from /uploads/... (same origin),
    // so no remote image hosts are needed. Add one here only if you start using an external CDN.
    remotePatterns: [],
    // WebP only: AVIF at Next's default quality visibly blurs fine detail (fabric, text on products)
    formats: ["image/webp"],
    // Reasonable device sizes covering the product image breakpoints
    deviceSizes: [390, 640, 768, 1024, 1280, 1920],
    imageSizes: [180, 260, 300, 400, 560, 640],
  },
  experimental: {
    serverActions: {
      // One product image (max 5 MB) is sent per server action call
      bodySizeLimit: "6mb",
    },
  },
  // Public API of the mobile app: /api/products etc. The handlers live in app/api/app/.
  // Paths are listed one by one so the website's own /api routes are never captured.
  async rewrites() {
    return [
      "home",
      "categories",
      "products",
      "products/:slug",
      "locations",
      "payment-methods",
      "content/:page",
      "checkout/quote",
      "orders",
      "orders/:orderNumber", // also covers orders/lookup and orders/track
      "auth/otp",
      "auth/verify",
      "auth/google/exchange",
      "auth/me",
      "auth/addresses",
      "auth/addresses/:id",
    ].map((path) => ({
      source: `/api/${path}`,
      // /api/auth/google itself is the website's sign-in page, so the app's exchange has its own name
      destination: `/api/app/${path === "auth/google/exchange" ? "auth/google" : path}`,
    }));
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=()",
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
    ];

    return [
      // Security headers on all routes
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // Cache-control: no-store on API routes that return user data
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      // No Cache-Control rule for /_next/static here: in production Next.js already serves those
      // (content-hashed) files as immutable, and in dev the file names never change, so forcing
      // "immutable" made browsers keep running stale code after every edit.
    ];
  },
};

export default nextConfig;
