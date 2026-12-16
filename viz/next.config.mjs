/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV === "development";

// D2 (#549): the viz service is routed under a path prefix on the API host
// (ALB listener rule /viz/* -> viz target group), so the image builds with
// VIZ_BASE_PATH=/viz. Unset locally -> no basePath -> local dev untouched.
// Next auto-prefixes headers()/rewrites() sources with the basePath, so the
// entries below keep matching without duplication.
const basePath = process.env.VIZ_BASE_PATH || undefined;

const CONTENT_SECURITY_POLICIES = `connect-src 'self'; media-src 'self'; frame-ancestors 'self' https://app.frontapp.com ${
  isDev ? "http://localhost:3000 http://localhost:3011 http://localhost:3012 chrome-extension://okjldflokifdjecnhbmkdanjjbnmlihg http://localhost:16011" : "https://uday.prossimatech.com https://*.uday.prossimatech.com chrome-extension://okjldflokifdjecnhbmkdanjjbnmlihg chrome-extension://fnkfcndbgingjcbdhaofkcnhcjpljhdn"
} moz-extension:;`;

const nextConfig = {
  basePath,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: isDev ? "http://localhost:3000" : "https://uday.prossimatech.com",
          },
          {
            key: "Content-Security-Policy",
            value: CONTENT_SECURITY_POLICIES,
          },
        ],
      },
      // Allow CORS for static files.
      {
        source: "/_next/static/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
};

export default nextConfig;
