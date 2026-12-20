import { ThemeFont, ThemeRadius } from "@workspace/ui";

import { version } from "../../package.json";
import { getStoreLinks } from "../modules/marketing/install/stores";
import { publicEnv as env } from "./public-env";

export const appConfig = {
  name: env.NEXT_PUBLIC_PRODUCT_NAME,
  url: env.NEXT_PUBLIC_URL,
  locale: env.NEXT_PUBLIC_DEFAULT_LOCALE,
  version,
  stores: getStoreLinks({
    chrome: env.NEXT_PUBLIC_CHROME_STORE_URL,
    edge: env.NEXT_PUBLIC_EDGE_STORE_URL,
  }),
  theme: {
    mode: env.NEXT_PUBLIC_THEME_MODE,
    color: env.NEXT_PUBLIC_THEME_COLOR,
    radius: ThemeRadius.MEDIUM,
    font: ThemeFont.SANS,
  },
} as const;
