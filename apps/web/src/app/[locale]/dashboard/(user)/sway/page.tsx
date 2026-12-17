import { redirect } from "next/navigation";

import { pathsConfig } from "~/config/paths";

export default function SwayPage() {
  redirect(pathsConfig.dashboard.user.index);
}
