import { Layout, render } from "~/modules/common/layout/layout";
import { SwayApp } from "~/modules/sway/sway-app";

const Options = () => {
  return (
    <Layout bare className="mx-auto max-w-3xl">
      <SwayApp />
    </Layout>
  );
};

render("root", <Options />);
