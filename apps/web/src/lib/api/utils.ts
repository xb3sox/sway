import { publicEnv } from "~/config/public-env";

export const getBaseUrl = () => {
  if (typeof window !== "undefined") return window.location.origin;
  if (publicEnv.NEXT_PUBLIC_URL) return publicEnv.NEXT_PUBLIC_URL;
  // eslint-disable-next-line no-restricted-properties, turbo/no-undeclared-env-vars
  const vercelUrl = process.env.VERCEL_URL;
  if (vercelUrl) return `https://${vercelUrl}`;
  // eslint-disable-next-line no-restricted-properties, turbo/no-undeclared-env-vars
  return `http://localhost:${process.env.PORT ?? 3000}`;
};
