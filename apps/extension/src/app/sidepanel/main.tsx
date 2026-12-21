import "~/lib/jitless";
import { render, Shell } from "~/modules/common/layout/layout";
import { App } from "~/modules/yovlo/app";

render(
  "root",
  <Shell>
    <App />
  </Shell>,
);
