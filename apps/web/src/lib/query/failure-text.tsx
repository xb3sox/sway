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
  const isOurs = isKey(key, i18n);

  // A key says it in the page's language; the server only guesses that one.
  if (message && (!isOurs || key === "common:error.general")) return message;
  return isOurs ? i18n.t(key) : t("error.general");
};

/** Beside the form, read out loud, and there until the next try. */
export const FormError = ({ error }: FailureProps) =>
  error ? (
    <FieldError data-slot="form-error">
      <FailureText error={error} />
    </FieldError>
  ) : null;
