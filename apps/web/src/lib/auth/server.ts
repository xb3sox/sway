import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { hasAdminPermission } from "@workspace/auth";
import { auth } from "@workspace/auth/server";
import { ExecutionSide, Platform } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";

import { pathsConfig } from "~/config/paths";

import type { User } from "@workspace/auth/server";

const getHeaders = async () => {
  const newHeaders = new Headers(await headers());
  newHeaders.set(
    "x-client-platform",
    `${Platform.WEB}-${ExecutionSide.SERVER}`,
  );
  return newHeaders;
};

export const getSession = cache(async () => {
  return auth.api.getSession({
    headers: await getHeaders(),
  });
});

/**
 * For every admin page and its metadata, before it loads data: the layout
 * can't stop a page from rendering, so without this the page's own request
 * fails (403) and answers a normal user with an error first.
 */
export const requireAdmin = cache(async () => {
  const session = await getSession();
  if (!session?.user) redirect(pathsConfig.auth.login);
  if (!hasAdminPermission(session.user))
    redirect(pathsConfig.dashboard.user.index);
  return session.user;
});

export const getOrganization = cache(
  async ({ id, slug }: { slug?: string; id?: string }) => {
    try {
      return await auth.api.getOrganization({
        query: {
          organizationId: id,
          organizationSlug: slug,
        },
        headers: await getHeaders(),
      });
    } catch (error) {
      logger.error(error);
      return null;
    }
  },
);

export const getInvitation = cache(async ({ id }: { id: string }) => {
  try {
    return await auth.api.getInvitation({
      query: {
        id,
      },
      headers: await getHeaders(),
    });
  } catch {
    return null;
  }
});

export const getUser = cache(async ({ id }: { id: string }) => {
  try {
    return (await auth.api.getUser({
      query: { id },
      headers: await getHeaders(),
    })) as User;
  } catch {
    return null;
  }
});

export const getMemberByUserId = cache(
  async ({
    organizationId,
    userId,
  }: {
    organizationId: string;
    userId: string;
  }) => {
    try {
      return (
        (
          await auth.api.listMembers({
            query: {
              organizationId,
              filterField: "userId",
              filterValue: userId,
              filterOperator: "eq",
            },
            headers: await getHeaders(),
          })
        ).members[0] ?? null
      );
    } catch {
      return null;
    }
  },
);
