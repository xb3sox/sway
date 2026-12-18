import { cva } from "class-variance-authority";
import { Button as ReactEmailButton } from "react-email";

import { cn } from "@workspace/ui";

import type { VariantProps } from "class-variance-authority";
import type { ButtonProps as ReactEmailButtonProps } from "react-email";

export const buttonVariants = cva(
  "box-border block rounded-xl text-center text-base leading-6 font-semibold no-underline",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        destructive: "bg-destructive text-destructive-foreground",
        outline: "border-input bg-background border",
        secondary: "bg-secondary text-secondary-foreground",
        link: "text-primary underline-offset-4",
      },
      size: {
        default: "min-h-[48px] px-5 py-3",
        sm: "min-h-[44px] rounded-xl px-4 py-2.5",
        lg: "min-h-[52px] rounded-xl px-8 py-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = ReactEmailButtonProps &
  VariantProps<typeof buttonVariants>;

export const Button = ({ variant, size, className, ...props }: ButtonProps) => {
  return (
    <ReactEmailButton
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
};
