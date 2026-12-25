"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { captureException } from "@workspace/monitoring-web";

/** The layout with the translations is what failed, so they are here. */
const COPY = {
  en: {
    title: "Something went wrong",
    description: "Something went wrong on our side. Try again in a minute.",
    retry: "Try again",
  },
  es: {
    title: "Algo salió mal",
    description:
      "Algo ha fallado por nuestra parte. Inténtalo otra vez en un minuto.",
    retry: "Intentar de nuevo",
  },
  ar: {
    title: "حدث خطأ ما",
    description: "حدث خطأ من جهتنا. حاول مرة أخرى بعد دقيقة.",
    retry: "حاول مجددًا",
  },
} as const;

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const [, segment] = usePathname().split("/");
  const locale = segment === "ar" || segment === "es" ? segment : "en";
  const copy = COPY[locale];

  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
        {error.digest && <code>{error.digest}</code>}
        <p>
          <button onClick={() => retry()}>{copy.retry}</button>
        </p>
      </body>
    </html>
  );
}
