import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        // Send the old Vercel address to the main domain so Google lists only one site.
        // Vercel Cron does not follow redirects, and Search Console reads its files on each host.
        source: "/:path((?!api/|google[0-9a-f]+\\.html$).*)",
        has: [{ type: "host", value: "finance-studio-ten.vercel.app" }],
        destination: "https://finance-studio.whiteeorangee.com/:path",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
