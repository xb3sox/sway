import { Hono } from "hono";
import { createMiddleware } from "hono/factory";

import { Permissions, User } from "@workspace/auth";
import {
  isPlusOnSale,
  isRegionalCountry,
  resolveVariantIdForCountry,
} from "@workspace/billing";
import * as mobile from "@workspace/billing-mobile/server";
import {
  checkoutSchema,
  getBillingPortalSchema,
  getSummarySchema,
  getUsageSchema,
} from "@workspace/billing-web/schema";
import * as web from "@workspace/billing-web/server";
import {
  getCustomersByReferenceId,
  getCustomersWithPurchasesByReferenceId,
} from "@workspace/billing/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException } from "@workspace/shared/utils";

import {
  enforceAuth,
  enforceOrganizationPermission,
  validate,
} from "../../middleware";

/** Set by Vercel's edge from the visitor's IP; absent elsewhere → full price. */
const COUNTRY_HEADER = "x-vercel-ip-country";

const enforceAccessToReference = (permissions: Permissions["billing"]) =>
  createMiddleware<
    {
      Variables: {
        user: User;
      };
    },
    string,
    {
      out: {
        json: {
          referenceId?: string;
        };
      };
    }
  >(async (c, next) => {
    const referenceId =
      c.req.valid("json")?.referenceId ??
      c.req.query("referenceId") ??
      c.var.user.id;
    const user = c.var.user;

    if (referenceId === user.id) {
      return next();
    }

    return enforceOrganizationPermission({
      organizationId: referenceId,
      permissions: {
        billing: permissions,
      },
    })(c, next);
  });

export const billingRouter = new Hono()
  .get(
    "/summary",
    validate("query", getSummarySchema),
    enforceAuth,
    enforceAccessToReference(["read"]),
    async (c) =>
      c.json(
        await getCustomersWithPurchasesByReferenceId(
          c.req.valid("query").referenceId ?? c.var.user.id,
        ),
      ),
  )
  .get(
    "/usage/:meterId",
    validate("query", getUsageSchema),
    enforceAuth,
    enforceAccessToReference(["read"]),
    async (c) => {
      const customers = await getCustomersByReferenceId(
        c.req.valid("query").referenceId,
        {
          provider: web.provider,
        },
      );

      const usage = await Promise.all(
        customers.map(async (customer) =>
          web.getUsage({
            ...c.req.valid("query"),
            meterId: c.req.param("meterId"),
            externalId: customer.externalId,
          }),
        ),
      );

      return c.json({
        usage: usage.reduce((acc, curr) => acc + curr.usage, 0),
      });
    },
  )
  .post(
    "/checkout",
    validate("json", checkoutSchema),
    enforceAuth,
    enforceAccessToReference(["create"]),
    async (c) => {
      // New purchases only: the portal and the webhooks never check this.
      if (!isPlusOnSale()) {
        throw new HttpException(HttpStatusCode.FORBIDDEN, {
          code: "billing:error.plusNotOnSale",
        });
      }
      const payload = c.req.valid("json");
      // The visitor's country picks the price, never the client.
      const id = resolveVariantIdForCountry(
        payload.variant.id,
        c.req.header(COUNTRY_HEADER),
      );
      // A regional price whose full price is unset is not on sale.
      if (!id) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "billing:error.variantNotFound",
        });
      }
      return c.json(
        await web.checkout({
          user: c.var.user,
          ...payload,
          variant: { ...payload.variant, id },
        }),
      );
    },
  )
  .get("/region", (c) => {
    // The answer depends on the visitor's country: no shared cache.
    c.header("Cache-Control", "no-store");
    return c.json({
      regional: isRegionalCountry(c.req.header(COUNTRY_HEADER)),
    });
  })
  .get(
    "/portal",
    validate("query", getBillingPortalSchema),
    enforceAuth,
    enforceAccessToReference(["update", "delete"]),
    async (c) =>
      c.json(
        await web.getBillingPortal({
          user: c.var.user,
          ...c.req.valid("query"),
        }),
      ),
  )
  .post(`/webhook/${web.provider}`, (c) => web.webhookHandler(c.req.raw))
  .post(`/webhook/${mobile.provider}`, (c) => mobile.webhookHandler(c.req.raw));
