import { Layout, render } from "~/modules/common/layout/layout";
import { SwayApp } from "~/modules/sway/sway-app";

const SidePanel = () => {
  return (
    <Layout bare className="p-0">
      <SwayApp />
    </Layout>
  );
};

render("root", <SidePanel />);
