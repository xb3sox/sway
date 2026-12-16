interface SecurityHeader {
  key: string;
  value: string;
}

interface SecurityHeadersOptions {
  isProduction: boolean;
}

const HSTS = "max-age=63072000; includeSubDomains; preload";

const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "browsing-topics=()",
].join(", ");

/**
 * Baseline headers for every web response. The CSP holds only directives
 * that work with static rendering; a nonce-based `script-src` would force
 * dynamic rendering on every page.
 */
export const getSecurityHeaders = ({
  isProduction,
}: SecurityHeadersOptions): SecurityHeader[] => {
  const csp = [
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    { key: "Content-Security-Policy", value: csp },
    ...(isProduction
      ? [{ key: "Strict-Transport-Security", value: HSTS }]
      : []),
  ];
};
