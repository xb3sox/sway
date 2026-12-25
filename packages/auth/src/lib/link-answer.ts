import {
  getLinkProblemPath,
  getLinkReason,
  isEmailLimit,
  LinkKind,
  LinkReason,
} from "./link";

/** Opened by a person in a browser, not read by one of our apps. */
export const isPageVisit = (request: Request) =>
  request.method === "GET" &&
  !!request.headers.get("accept")?.includes("text/html");

/**
 * Both kinds of email confirmation use one route. Read without checking the
 * signature, so only for the words on the screen.
 */
const isEmailChange = (token: string | null) => {
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(token?.split(".")[1] ?? "", "base64url").toString(),
    );
    return !!payload && typeof payload === "object" && "updateTo" in payload;
  } catch {
    return false;
  }
};

const getLinkKind = ({ pathname, searchParams }: URL) => {
  const route = pathname.replace(/^\/api\/auth/, "");
  if (route === "/verify-email") {
    return isEmailChange(searchParams.get("token"))
      ? LinkKind.CHANGE_EMAIL
      : LinkKind.CONFIRM_EMAIL;
  }
  if (route === "/magic-link/verify") return LinkKind.MAGIC_LINK;
  if (route.startsWith("/reset-password/")) return LinkKind.RESET_PASSWORD;
  if (route === "/delete-user/callback") return LinkKind.DELETE_ACCOUNT;
  return null;
};

const getCode = async (response: Response) => {
  try {
    const body: unknown = await response.clone().json();
    return body &&
      typeof body === "object" &&
      "code" in body &&
      typeof body.code === "string"
      ? body.code
      : null;
  } catch {
    return null;
  }
};

const getProblem = async (kind: LinkKind, url: URL, response: Response) => {
  if (response.status >= 400) {
    const { status } = response;
    return getLinkReason({ kind, status, code: await getCode(response) });
  }

  const location = new URL(response.headers.get("location") ?? "", url);
  // The mobile app and the extension explain it themselves.
  if (!/^https?:$/.test(location.protocol)) return null;

  const code = location.searchParams.get("error");
  if (code) return isEmailLimit(code) ? null : getLinkReason({ kind, code });

  // An email that was already confirmed signs nobody in, and says nothing.
  return kind === LinkKind.CONFIRM_EMAIL &&
    !response.headers.get("set-cookie")?.includes("session_token")
    ? LinkReason.DONE
    : null;
};

/**
 * Better Auth answers a link that no longer works with JSON, or sends the
 * visitor on with a code no page reads. This sends them to the screen that
 * explains it, also for links already in someone's inbox.
 */
export const answerLink = async (request: Request, response: Response) => {
  if (!isPageVisit(request)) return response;

  const url = new URL(request.url);
  const kind = getLinkKind(url);
  if (!kind) return response;

  const reason = await getProblem(kind, url, response);
  if (!reason) return response;

  const headers = new Headers({
    location: getLinkProblemPath({
      kind,
      reason,
      redirectTo:
        kind === LinkKind.CONFIRM_EMAIL || kind === LinkKind.MAGIC_LINK
          ? (url.searchParams.get("callbackURL") ?? undefined)
          : undefined,
    }),
  });
  for (const cookie of response.headers.getSetCookie()) {
    headers.append("set-cookie", cookie);
  }
  return new Response(null, { status: 302, headers });
};
