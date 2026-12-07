import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/s/files/**" }],
    // `/_next/image` does not resize on Cloudflare Workers — it returns the
    // source bytes unchanged at every width, so srcset/sizes had no effect and
    // every page shipped full-size originals. This loader sends resize work to
    // Shopify's CDN (free) and to pre-generated local derivatives instead.
    // See src/lib/images/loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/images/loader.ts",
    // Align the srcset WIDTH DESCRIPTORS with the actual derivative widths.
    // Next's default deviceSizes (…640,750,828,1080,1200,…) do not match the
    // local derivatives (400/800/1200/1600) or the banner (640/1024/1600/2400),
    // so the loader rounded an off-list descriptor UP to the next derivative:
    // e.g. an 828 descriptor for a ~782px need mapped to the 1200 file instead
    // of 800 (measured 1.5x waste on desktop gallery slots). These sizes make
    // the descriptors land on real files, so an ~800px need selects the 800w
    // file. Shopify (resizes to any exact width) is unaffected in correctness.
    deviceSizes: [400, 640, 800, 1024, 1200, 1600, 2400],
    imageSizes: [256, 384],
  },
  experimental: {
    // Let the client router reuse fetched pages briefly so revisiting the
    // shop or switching categories renders instantly instead of re-streaming.
    staleTimes: { dynamic: 180, static: 300 },
  },
};

export default nextConfig;
