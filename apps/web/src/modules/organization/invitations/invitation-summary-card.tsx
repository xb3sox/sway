import { useTranslation } from "@workspace/i18n";
import { relativeTime } from "@workspace/shared/utils";
import { Avatar, AvatarImage, AvatarFallback } from "@workspace/ui-web/avatar";
import { Badge } from "@workspace/ui-web/badge";
import { Card } from "@workspace/ui-web/card";

import type { Invitation } from "@workspace/auth";

interface InvitationSummaryCardProps {
  readonly invitation: Invitation;
  readonly organization: {
    slug: string | null;
    name: string;
    logo: string | null;
  };
}

export const InvitationSummaryCard = ({
  invitation,
  organization,
}: InvitationSummaryCardProps) => {
  const { t, i18n } = useTranslation("common");

  return (
    <Card className="flex w-full items-center gap-4 p-4">
      <Avatar className="size-10">
        <AvatarImage
          src={organization.logo ?? undefined}
          alt={organization.name}
        />
        <AvatarFallback>
          <span className="text-muted-foreground text-xl uppercase">
            {organization.name.charAt(0)}
          </span>
        </AvatarFallback>
      </Avatar>

      <div className="flex w-full min-w-0 flex-col text-sm">
        <span className="truncate font-medium">{organization.name}</span>
        <span className="text-muted-foreground">
          {t("expires")}{" "}
          {relativeTime(new Date(invitation.expiresAt), i18n.language)}
        </span>
      </div>

      <Badge variant="outline" className="ml-auto">
        {t(invitation.role)}
      </Badge>
    </Card>
  );
};
