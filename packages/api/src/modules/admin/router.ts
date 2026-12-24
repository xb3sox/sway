import { Hono } from "hono";

import { env } from "../../env";
import { enforceAdmin, enforceAuth } from "../../middleware";
import { toWaitlistCsv } from "../waitlist/csv";
import { listWaitlist } from "../waitlist/queries";
import { getCustomersCount } from "./customers/queries";
import { customersRouter } from "./customers/router";
import { getOrganizationsCount } from "./organizations/queries";
import { organizationsRouter } from "./organizations/router";
import { getUsersCount } from "./users/queries";
import { usersRouter } from "./users/router";

export const adminRouter = new Hono()
  .use(enforceAuth)
  .use(enforceAdmin)
  .route("/users", usersRouter)
  .route("/organizations", organizationsRouter)
  .route("/customers", customersRouter)
  .get("/waitlist", async (c) =>
    c.body(
      toWaitlistCsv(
        await listWaitlist(),
        // The admin may export from a preview address.
        env.NEXT_PUBLIC_URL ?? new URL(c.req.url).origin,
      ),
      200,
      {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="yovlo-waitlist.csv"',
        "Cache-Control": "no-store",
      },
    ),
  )
  .get("/summary", async (c) => {
    const [users, organizations, customers] = await Promise.all([
      getUsersCount(),
      getOrganizationsCount(),
      getCustomersCount(),
    ]);

    return c.json({ users, organizations, customers });
  });
