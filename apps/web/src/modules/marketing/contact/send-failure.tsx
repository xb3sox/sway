"use client";

import { useOffline } from "next/offline";

import { Trans, useTranslation } from "@workspace/i18n";
import { captureException } from "@workspace/monitoring-web";
import { FieldError } from "@workspace/ui-web/field";

/**
 * Where to write when a form can't send: public already, in the privacy policy.
 * Never `CONTACT_EMAIL`, which can be somebody's own mailbox.
 */
const SUPPORT_EMAIL = "privacy@yovlo.co";

/**
 * Why a support form did not send. The server only names the reason; the
 * page, which knows its language, has the words.
 */
export type SendError = "failed" | "invalid" | "tooMany";

export interface SendResult {
  readonly error: SendError | null;
}

/** An action that breaks is a failure to explain, not a page to lose. */
export const trySend = async (
  send: () => Promise<SendResult>,
): Promise<SendResult> => {
  try {
    return await send();
  } catch (error) {
    captureException(error);
    return { error: "failed" };
  }
};

interface SendFailureProps extends SendResult {
  readonly isSending: boolean;
}

/** Beside the form, read out loud, and there until the next try. */
export const SendFailure = ({ error, isSending }: SendFailureProps) => {
  const { t } = useTranslation("marketing");
  // Next.js holds the message and sends it when the connection is back.
  const isWaiting = useOffline() && isSending;
  const reason = isWaiting ? "offline" : isSending ? null : error;

  return reason ? (
    <FieldError data-slot="form-error">
      <Trans
        t={t}
        i18nKey={`contact.form.error.${reason}`}
        values={{ email: SUPPORT_EMAIL }}
        components={{ email: <SupportLink /> }}
      />
    </FieldError>
  ) : null;
};

interface SupportLinkProps {
  readonly children?: React.ReactNode;
}

const SupportLink = ({ children }: SupportLinkProps) => (
  <a
    href={`mailto:${SUPPORT_EMAIL}`}
    dir="ltr"
    className="font-medium underline underline-offset-4"
  >
    {children}
  </a>
);
