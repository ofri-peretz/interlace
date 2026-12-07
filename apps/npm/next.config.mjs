/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // Fully static: every number is fetched in the browser from a CORS-open API.
  output: "export",
  poweredByHeader: false,
  trailingSlash: false,
  images: { unoptimized: true },
};

export default config;
