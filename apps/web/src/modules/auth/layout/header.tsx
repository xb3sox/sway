import React, { memo } from "react";

interface AuthHeaderProps {
  readonly title: React.ReactNode;
  readonly description: React.ReactNode;
}

export const AuthHeader = memo<AuthHeaderProps>(({ title, description }) => {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-3xl font-bold tracking-tight text-balance">
        {title}
      </h1>
      <p className="text-muted-foreground text-sm text-pretty">{description}</p>
    </div>
  );
});

AuthHeader.displayName = "AuthHeader";
