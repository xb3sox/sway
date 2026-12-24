import type { ReactNode } from "react";

/** Plain rows with a line between them: a bold name, then what is true of it. */
export const Facts = ({
  rows,
  as: Title = "h3",
}: {
  rows: { title: string; body: string[]; action?: ReactNode }[];
  as?: "h2" | "h3";
}) => (
  <div className="divide-y border-y">
    {rows.map(({ title, body, action }) => (
      <section
        key={title}
        className="grid gap-x-8 gap-y-1 py-[22px] text-[17px] leading-[1.55] lg:grid-cols-[220px_minmax(0,1fr)]"
      >
        <Title className="font-bold text-pretty">{title}</Title>
        <div className="text-muted-foreground grid max-w-[42em] gap-2">
          {body.map((text) => (
            <p key={text} className="text-pretty">
              {text}
            </p>
          ))}
          {action}
        </div>
      </section>
    ))}
  </div>
);
