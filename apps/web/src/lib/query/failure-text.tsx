"use client";

import { isKey, useTranslation } from "@workspace/i18n";
import { FieldError } from "@workspace/ui-web/field";

import { describeFailure } from "./failure";

interface FailureProps {
  readonly error: unknown;
}

/** Why a request failed, in the language of the page. */
export const FailureText = ({ error }: FailureProps) => {
  const { t, i18n } = useTranslation("common");
  const { key, message } = describeFailure(error);

  // A key says it in the page's language; the server only guesses that one.
  if (key !== "common:error.general" && isKey(key, i18n)) return i18n.t(key);
  // Without a translation, the server sends the key itself as the message.
  return message && message !== key ? message : t("error.general");
};

/** Beside the form, read out loud, and there until the next try. */
export const FormError = ({ error }: FailureProps) =>
  error ? (
    <FieldError data-slot="form-error">
      <FailureText error={error} />
    </FieldError>
  ) : null;
