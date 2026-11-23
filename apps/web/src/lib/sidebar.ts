import { cookies } from "next/headers";

/** Must match `SIDEBAR_COOKIE_NAME` in `@workspace/ui-web/sidebar`. */
const SIDEBAR_COOKIE_NAME = "sidebar_state";

export const getSidebarDefaultOpen = async () => {
  const cookieStore = await cookies();
  return cookieStore.get(SIDEBAR_COOKIE_NAME)?.value !== "false";
};
