import { APIError } from "better-auth/api";

import {
  endLateSubscriptions,
  getProviderCustomerIds,
  hasChargeableSubscription,
} from "../../lib/open-subscription";
import { OrganizationHooks } from "./types";

const customerIdsByOrganization = new WeakMap<object, string[]>();

export const { beforeDeleteOrganization, afterDeleteOrganization } = {
  beforeDeleteOrganization: async ({ organization }) => {
    if (await hasChargeableSubscription(organization.id)) {
      throw new APIError("BAD_REQUEST", {
        code: "organization:error.openSubscription",
        message:
          "You cannot delete this organization because it has a subscription that can still charge.",
      });
    }

    customerIdsByOrganization.set(
      organization,
      await getProviderCustomerIds(organization.id),
    );
  },
  afterDeleteOrganization: async ({ organization }) => {
    await endLateSubscriptions(
      customerIdsByOrganization.get(organization) ?? [],
    );
    customerIdsByOrganization.delete(organization);
  },
} satisfies OrganizationHooks;
