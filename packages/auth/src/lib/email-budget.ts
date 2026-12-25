import { waitUntil } from "@vercel/functions";
import { createHmac } from "node:crypto";

import { inArray, sql } from "@workspace/db";
import { emailLimit } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";
import { logger } from "@workspace/shared/logger";

import { env } from "../env";
import { parseDailyLimit } from "./daily-limit";

/** What one network can send to one mailbox. */
const MAILBOX_LIMIT = { max: 4, windowSecs: 15 * 60 };

/** Invitations one person can send a day, over all their organizations. */
const INVITER_MAX = 20;

/** Expired rows removed per request. */
const EXPIRED_BATCH = 100;

/** Counting waits this long for a lock, or for the database at all. */
const LOCK_TIMEOUT_MS = 500;
const STATEMENT_TIMEOUT_MS = 1000;
/** After a failure, don't let more requests wait for the same trouble. */
const PAUSE_MS = 500;

/**
 * The day's emails, by kind of request and never by who asks: signing up and
 * confirming an address, or getting back in (link, code, password reset).
 */
export type EmailPool = "sign-up" | "sign-in";

/**
 * Two equal halves. Each sign-up needs an email; getting in mostly doesn't
 * (password, passkey, Google), but whoever does need one has no other way.
 * Of the sign-up half, the public forms take a small share, and invitations
 * at most half: new accounts always keep some.
 */
export const getDailyCaps = (
  total = parseDailyLimit(env.EMAIL_DAILY_LIMIT),
) => ({
  "sign-up": Math.floor(total / 2),
  "sign-in": Math.ceil(total / 2),
  forms: Math.floor(total / 10),
  invitations: Math.floor(total / 4),
});

/** What one network can take of a pool. The only limit people are told about. */
export const getNetworkCap = (cap: number) => Math.max(1, Math.floor(cap / 3));

/** The owner hears of a pool this full. */
export const getAlertCount = (cap: number) => Math.floor((cap * 70) / 100);

const FORMS_KEY = "forms";
const INVITATIONS_KEY = "invitations";

const inSeconds = (seconds: number) =>
  sql`now() + make_interval(secs => ${seconds})`;
const NEXT_DAY = sql`(date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc'`;

/** One spelling per inbox: no case, no `+tag`, no dots in Gmail names. */
export const normalizeMailbox = (email: string) => {
  const address = email.trim().toLowerCase();
  const at = address.lastIndexOf("@");
  if (at < 1) return address;

  const isGmail = ["gmail.com", "googlemail.com"].includes(
    address.slice(at + 1),
  );
  const name = address.slice(0, at);
  const base = name.split("+")[0] || name;

  return isGmail
    ? `${base.replaceAll(".", "")}@gmail.com`
    : `${base}@${address.slice(at + 1)}`;
};

export const hashKey = (scope: string, ...parts: string[]) =>
  `${scope}:${createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(JSON.stringify(["email-limit", scope, ...parts]))
    .digest("hex")}`;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

let pausedUntil = 0;

/**
 * Run one counting query, or fail soon. The connections are shared with
 * sign-in: a slow count must never hold them.
 */
const counting = <T>(query: (tx: Transaction) => PromiseLike<T>) =>
  db.transaction(async (tx) => {
    // Checked once connected: those that waited in line leave at once.
    if (performance.now() < pausedUntil) {
      throw new Error("Email counting is paused after a failure");
    }
    try {
      // Set for this transaction only, so it also works behind a pooler. In a
      // burst all wait for the day's one row, so don't hold it for the disk.
      await tx.execute(
        sql`select set_config('lock_timeout', ${`${LOCK_TIMEOUT_MS}ms`}, true), set_config('statement_timeout', ${`${STATEMENT_TIMEOUT_MS}ms`}, true), set_config('synchronous_commit', 'off', true)`,
      );
      return await query(tx);
    } catch (error) {
      pausedUntil = performance.now() + PAUSE_MS;
      throw error;
    }
  });

/**
 * Take one of `max` places until the row expires: the new count, or null when
 * none is left. One upsert on the database clock, so concurrent requests on
 * any instance can't overshoot.
 */
const claim = async (
  key: string,
  max: number,
  expiresAt: ReturnType<typeof inSeconds>,
) => {
  const expired = sql`"email_limit"."expires_at" <= now()`;
  const [row] = await counting((tx) =>
    tx
      .insert(emailLimit)
      .values({ key, count: 1, expiresAt })
      .onConflictDoUpdate({
        target: emailLimit.key,
        set: {
          count: sql`case when ${expired} then 1 else "email_limit"."count" + 1 end`,
          expiresAt: sql`case when ${expired} then excluded.expires_at else "email_limit"."expires_at" end`,
        },
        setWhere: sql`${expired} or "email_limit"."count" < ${max}`,
      })
      .returning({ count: emailLimit.count }),
  );

  return row?.count ?? null;
};

/** Expired rows, a batch at a time, never blocking. */
const sweepExpired = () =>
  counting((tx) =>
    tx.delete(emailLimit).where(
      inArray(
        emailLimit.key,
        tx
          .select({ key: emailLimit.key })
          .from(emailLimit)
          .where(sql`${emailLimit.expiresAt} <= now()`)
          .limit(EXPIRED_BATCH)
          .for("update", { skipLocked: true }),
      ),
    ),
  );

/**
 * Count one request for an email from this network. Each pool apart, so a busy
 * shared network that signs up doesn't keep others from getting in.
 */
export const claimNetworkRequest = async (network: string, pool: EmailPool) => {
  waitUntil(
    sweepExpired().catch((error) =>
      logger.error("Failed to sweep the email limits", error),
    ),
  );
  return (
    (await claim(
      hashKey("network", network, pool),
      getNetworkCap(getDailyCaps()[pool]),
      NEXT_DAY,
    )) !== null
  );
};

/** Take one of the emails this network can send to this mailbox. */
export const claimMailbox = async (email: string, network: string) =>
  (await claim(
    hashKey("mailbox-network", normalizeMailbox(email), network),
    MAILBOX_LIMIT.max,
    inSeconds(MAILBOX_LIMIT.windowSecs),
  )) !== null;

const giveBack = (...keys: string[]) =>
  counting((tx) =>
    tx
      .update(emailLimit)
      .set({ count: sql`greatest(${emailLimit.count} - 1, 0)` })
      .where(inArray(emailLimit.key, keys)),
  );

/** Once a day for each pool, counts only. Takes a place in it like any other. */
const alertOwner = async (pool: EmailPool) => {
  const to = env.CONTACT_EMAIL;
  const alertKey = `alert:${pool}`;
  if (!to || (await claim(alertKey, 1, NEXT_DAY)) === null) return;

  const cap = getDailyCaps()[pool];
  const isCounted = (await claim(pool, cap, NEXT_DAY)) !== null;
  try {
    if (!isCounted) {
      throw new Error("No email left today for the alert");
    }
    await sendEmail({
      to,
      template: EmailTemplate.CONTACT_FORM,
      variables: {
        topic: "Email limit",
        name: "YOVLO",
        email: to,
        message: `${getAlertCount(cap)} of today's ${cap} ${pool} emails are used. At ${cap}, no more of them go out until 00:00 UTC. What to do: docs/runbook.md, "Email limits".`,
      },
    });
  } catch (error) {
    // Let the next email try again.
    await giveBack(alertKey, ...(isCounted ? [pool] : []));
    throw error;
  }
};

/** Take one of the day's emails from its pool. */
export const claimDailyEmail = async (pool: EmailPool) => {
  const cap = getDailyCaps()[pool];
  const count = await claim(pool, cap, NEXT_DAY);
  if (count === null) return false;

  if (count >= getAlertCount(cap)) {
    waitUntil(
      alertOwner(pool).catch((error) =>
        logger.error("Failed to send the email limit alert", error),
      ),
    );
  }
  return true;
};

/** Take one of the invitations this person can send today. */
export const claimInviter = async (userId: string) =>
  (await claim(hashKey("inviter", userId), INVITER_MAX, NEXT_DAY)) !== null;

/** One of the day's emails for an invitation, from the invitations' share. */
export const claimInvitationEmail = async () =>
  (await claim(INVITATIONS_KEY, getDailyCaps().invitations, NEXT_DAY)) !==
    null && (await claimDailyEmail("sign-up"));

/** One of the day's emails for a public form, from the forms' small share. */
export const claimFormEmail = async () =>
  (await claim(FORMS_KEY, getDailyCaps().forms, NEXT_DAY)) !== null &&
  (await claimDailyEmail("sign-up"));
