import { createHmac } from "node:crypto";

import { env } from "../../env";

/**
 * One client per IPv4 address or IPv6 /64 (a single host usually holds a
 * whole /64, so per-address keys would let it dodge the limit).
 */
export const clientBucket = (ip: string) =>
  ip.includes(":") ? expandIpv6(ip).slice(0, 4).join(":") + "::/64" : ip;

/** Full eight groups of an IPv6 address ("::" expanded, zone dropped). */
const expandIpv6 = (ip: string) => {
  const [head = "", tail] = ip.toLowerCase().split("%")[0]!.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const fill =
    tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  return [...left, ...fill, ...right].map((group) =>
    group.replace(/^0+(?=.)/, ""),
  );
};

/**
 * The client's IP as the platform proxy reports it, hashed with a scope so
 * each limit counts apart: never stored raw. There are few enough addresses
 * to try them all, so the hash takes a key that is not in the database.
 */
export const clientKey = (scope: string, headers: Headers) => {
  const ip =
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(JSON.stringify(["client", scope, clientBucket(ip)]))
    .digest("hex");
};
