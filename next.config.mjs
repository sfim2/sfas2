
/** @type {import('next').NextConfig} */
const localRegistration = process.env.NODE_ENV === "development" || process.env.SFIM_LOCAL_REGISTRATION === "1";

const nextConfig = {
    env: { NEXT_PUBLIC_SFIM_REGISTRATION: localRegistration ? "1" : "0" },
    // The SQLite POST route is available only in local server builds.
    pageExtensions: localRegistration ? ["tsx", "ts", "jsx", "js", "local.ts"] : ["tsx", "ts", "jsx", "js"],
    reactStrictMode: false,
    experimental: {
        taint: true
    },
    ...(localRegistration ? {} : { output: "export" }),
    distDir: localRegistration ? ".next" : "dist",
    images: {
        unoptimized: true
    },
    skipTrailingSlashRedirect: true,
    trailingSlash: true,
};

//This will allow us to preventing sensitive data from being exposed to the client
//https://nextjs.org/docs/app/building-your-application/data-fetching/fetching#preventing-sensitive-data-from-being-exposed-to-the-client

export default nextConfig;
