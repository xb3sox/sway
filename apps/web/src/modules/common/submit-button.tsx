"use client";

import { useId } from "react";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";

interface SubmitButtonProps extends React.ComponentProps<typeof Button> {
  /** From `useEarlyInput`: false until the page's scripts run. */
  readonly isReady: boolean;
}

/** Shows by itself when the page's scripts are late, or at once without any. */
const FormNote = ({ id }: { readonly id: string }) => {
  const { t } = useTranslation("common");

  return (
    <p
      id={id}
      className="form-note text-muted-foreground order-last basis-full text-sm"
    >
      {t("formNotReady")}
    </p>
  );
};

/**
 * Off until the form can handle a submit, which also stops the Enter key. If
 * that never happens, a note says what to do; screen readers get it at once.
 */
export const SubmitButton = ({
  isReady,
  disabled,
  focusableWhenDisabled,
  ...props
}: SubmitButtonProps) => {
  const noteId = useId();

  return (
    <>
      {!isReady && <FormNote id={noteId} />}
      <Button
        {...props}
        type="submit"
        disabled={!isReady || disabled}
        // A button that keeps the focus would still let the Enter key through.
        focusableWhenDisabled={isReady && focusableWhenDisabled}
        aria-describedby={isReady ? undefined : noteId}
      />
    </>
  );
};
