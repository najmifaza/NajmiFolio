/** @type {import('next').NextConfig} */

// Asset host (self-hosted uploader) needs an image allowlist entry.
function assetHostname() {
  const raw = process.env.ASSETS_UPLOAD_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
}

const assetHost = assetHostname();

const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  pageExtensions: ["ts", "tsx"],
  transpilePackages: ["next-mdx-remote"],
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.google.com",
        pathname: "**",
      },
      ...(assetHost
        ? [
            {
              protocol: "https",
              hostname: assetHost,
              pathname: "**",
            },
          ]
        : []),
    ],
  },
  sassOptions: {
    compiler: "modern",
    silenceDeprecations: ["legacy-js-api"],
  },
  experimental: {
    serverActions: {
      // Uploads go through uploadMediaAction; 10 MB covers portfolio images/video
      // without leaving a 50 MB memory-DoS surface.
      bodySizeLimit: "10mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "najmifolio.vercel.app",
          },
        ],
        destination: "https://najmifaza.my.id/:path*",
        permanent: true, // 301 redirect
      },
    ];
  },
};

export default nextConfig;
