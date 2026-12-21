import { redirect } from "next/navigation";

import { pathsConfig } from "~/config/paths";

export default function YovloPage() {
  redirect(pathsConfig.dashboard.user.index);
}
