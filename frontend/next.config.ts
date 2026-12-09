import type { NextConfig } from "next";

const authServiceUrl =
	process.env.AUTH_SERVICE_URL ?? "http://localhost:8081";

const nextConfig: NextConfig = {
	env: {
		NEXT_PUBLIC_AUTH_SERVICE_ORIGIN: new URL(authServiceUrl).origin,
	},
	async rewrites() {
		return [
			{
				source: "/api/:path*",
				destination: `${process.env.BACKEND_URL ?? "http://localhost:8080"}/:path*`,
			},
			{
				source: "/auth-api/:path*",
				destination: `${authServiceUrl}/:path*`,
			},
			{
				source: "/payment-api/:path*",
				destination: `${process.env.PAYMENT_SERVICE_URL ?? "http://localhost:8082"}/:path*`,
			},
		];
	},
};

export default nextConfig;
