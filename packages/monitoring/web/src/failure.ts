/** One alert rule per area (docs/runbook.md, "Monitoring and paging"). */
export type FailureArea =
  | "server"
  | "sign-in"
  | "email"
  | "drafts"
  | "payments";

export interface FailureContext {
  area: FailureArea;
  /** The route pattern (`/api/users/:id`), never the visited path. */
  route?: string;
  /** A code from `CODES`, when the error itself has none. */
  code?: string;
}

const AREAS: [RegExp, FailureArea][] = [
  [/^\/api\/yovlo\/(draft|cloud)$/, "drafts"],
  [/^\/api\/billing\//, "payments"],
  [/^\/api\/auth\/|\/auth\//, "sign-in"],
];

export const areaOfRoute = (route = ""): FailureArea =>
  AREAS.find(([pattern]) => pattern.test(route))?.[1] ?? "server";
