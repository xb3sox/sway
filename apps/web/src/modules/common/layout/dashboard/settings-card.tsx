import { cva } from "class-variance-authority";
import * as React from "react";
import { createContext, useContext, useMemo } from "react";

import { cn } from "@workspace/ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";

import type { VariantProps } from "class-variance-authority";

const settingsCardVariant = cva(
  "bg-card h-fit w-full min-w-0 overflow-hidden rounded-xl",
  {
    variants: {
      variant: {
        default: "dark:border-input",
        destructive: "border-destructive/25",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const SettingsCardContext = createContext<
  {
    disabled: boolean;
  } & VariantProps<typeof settingsCardVariant>
>({
  disabled: false,
  variant: "default",
});

const SettingsCard = ({
  className,
  variant,
  disabled = false,
  ...props
}: React.ComponentProps<typeof Card> &
  VariantProps<typeof settingsCardVariant> & { disabled?: boolean }) => {
  const value = useMemo(() => ({ disabled, variant }), [disabled, variant]);
  return (
    <SettingsCardContext.Provider value={value}>
      <Card
        className={cn(
          settingsCardVariant({ variant: disabled ? "default" : variant }),
          "pb-0",
          {
            "text-muted-foreground cursor-not-allowed": disabled,
          },
          className,
        )}
        {...props}
      />
    </SettingsCardContext.Provider>
  );
};

const SettingsCardHeader = ({
  className,
  ...props
}: React.ComponentProps<typeof CardHeader>) => (
  <CardHeader className={cn("space-y-1 p-4 sm:p-5", className)} {...props} />
);

const SettingsCardTitle = ({
  className,
  ...props
}: React.ComponentProps<typeof CardTitle>) => (
  <CardTitle className={cn("text-[15px] sm:text-base", className)} {...props} />
);

const SettingsCardDescription = ({
  className,
  ...props
}: React.ComponentProps<typeof CardDescription>) => {
  const { disabled } = useContext(SettingsCardContext);

  return (
    <CardDescription
      className={cn(
        "pb-1.5 text-[13px] leading-relaxed",
        {
          "text-muted-foreground": !disabled,
        },
        className,
      )}
      {...props}
    />
  );
};

const SettingsCardContent = ({
  className,
  ...props
}: React.ComponentProps<typeof CardContent>) => {
  return (
    <CardContent
      className={cn("-mt-2 px-4 pb-4 sm:px-5 sm:pb-5", className)}
      {...props}
    />
  );
};

const settingsCardFooterVariant = cva(
  "flex min-h-12 cursor-auto flex-wrap justify-between gap-2 border-t px-4 py-2.5 text-xs leading-tight sm:px-5 [.border-t]:pt-2.5",
  {
    variants: {
      variant: {
        default: "bg-muted/50 text-muted-foreground",
        destructive:
          "border-t-destructive/25 bg-destructive/5 dark:bg-destructive/10 border-t",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const SettingsCardFooter = ({
  className,
  ...props
}: React.ComponentProps<typeof CardFooter>) => {
  const { variant, disabled } = useContext(SettingsCardContext);
  return (
    <CardFooter
      className={cn(
        settingsCardFooterVariant({ variant: disabled ? "default" : variant }),
        className,
      )}
      {...props}
    />
  );
};

export {
  SettingsCard,
  SettingsCardHeader,
  SettingsCardContent,
  SettingsCardFooter,
  SettingsCardTitle,
  SettingsCardDescription,
};
