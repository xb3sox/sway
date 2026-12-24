export interface CommonEmailProps {
  readonly locale?: string;
}

const AuthEmailTemplate = {
  RESET_PASSWORD: "reset-password",
  MAGIC_LINK: "magic-link",
  SIGN_IN_OTP: "sign-in-otp",
  CONFIRM_EMAIL: "confirm-email",
  EXISTING_ACCOUNT: "existing-account",
  DELETE_ACCOUNT: "delete-account",
  CHANGE_EMAIL: "change-email",
  ORGANIZATION_INVITATION: "organization-invitation",
} as const;

type AuthEmailTemplate =
  (typeof AuthEmailTemplate)[keyof typeof AuthEmailTemplate];

type AuthEmailVariables = Record<
  Exclude<
    AuthEmailTemplate,
    | typeof AuthEmailTemplate.ORGANIZATION_INVITATION
    | typeof AuthEmailTemplate.SIGN_IN_OTP
  >,
  { url: string }
> & {
  [AuthEmailTemplate.SIGN_IN_OTP]: { url: string; otp: string };
  [AuthEmailTemplate.CHANGE_EMAIL]: {
    url: string;
    newEmail: string;
  };
  [AuthEmailTemplate.EXISTING_ACCOUNT]: { url: string; resetUrl: string };
  [AuthEmailTemplate.ORGANIZATION_INVITATION]: {
    url: string;
    inviter: string;
    organization: string;
  };
};

/** Marketing emails: each needs consent and an unsubscribe link. */
export const LifecycleEmailTemplate = {
  WELCOME: "welcome",
  ACTIVATION: "activation",
  TRIAL_ENDING: "trial-ending",
  TRIAL_ENDED: "trial-ended",
  WIN_BACK: "win-back",
} as const;

export type LifecycleEmailTemplate =
  (typeof LifecycleEmailTemplate)[keyof typeof LifecycleEmailTemplate];

type LifecycleEmailVariables = Record<
  LifecycleEmailTemplate,
  { url: string; unsubscribeUrl: string }
>;

/** The one message the waitlist promises, with its own unsubscribe link. */
const WaitlistEmailTemplate = {
  WAITLIST_LAUNCH: "waitlist-launch",
} as const;

type WaitlistEmailVariables = Record<
  (typeof WaitlistEmailTemplate)[keyof typeof WaitlistEmailTemplate],
  { url: string; unsubscribeUrl: string }
>;

export const EmailTemplate = {
  ...AuthEmailTemplate,
  ...LifecycleEmailTemplate,
  ...WaitlistEmailTemplate,
  CONTACT_FORM: "contact-form",
} as const;

export type EmailTemplate = (typeof EmailTemplate)[keyof typeof EmailTemplate];

export type EmailVariables = AuthEmailVariables &
  LifecycleEmailVariables &
  WaitlistEmailVariables & {
    [EmailTemplate.CONTACT_FORM]: {
      /** Support topic; shown in the subject so the inbox can be triaged. */
      topic?: string;
      name: string;
      email: string;
      message: string;
    };
  };
