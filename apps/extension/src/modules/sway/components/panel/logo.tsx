import { cn } from "@workspace/ui";

/**
 * The YOVLO mark (store-assets/src/mark-small.svg): a chat bubble with a Y
 * cut out. The tile takes the theme's primary, so it matches the panel.
 */
export const Logo = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 128 128"
    className={cn("size-6 shrink-0", className)}
    aria-hidden
  >
    <rect width="128" height="128" rx="30" className="fill-primary" />
    <g transform="translate(64 64) scale(1.42) translate(-64 -64)">
      <path
        fill="#fff"
        d="M50 30h28c13.25 0 24 10.75 24 24v6c0 13.25-10.75 24-24 24H58l-17.5 13.6c-1.97 1.53-4.8-.2-4.33-2.65L38.9 82.2C31.13 78.25 26 70.2 26 60v-6c0-13.25 10.75-24 24-24z"
      />
      <path
        fill="none"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary"
        d="M51 45l13 13 13-13M64 58v13"
      />
    </g>
  </svg>
);
