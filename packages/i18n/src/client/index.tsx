"use client";

import dayjs from "dayjs";
import * as i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import resourcesToBackend from "i18next-resources-to-backend";
import { useContext, useEffect, useRef, useState } from "react";
import {
  I18nContext,
  I18nextProvider,
  initReactI18next,
  useTranslation as useTranslationBase,
} from "react-i18next";

import { logger } from "@workspace/shared/logger";

import { getInitOptions, config, isLocale } from "../config";
import { fieldMessage } from "../field-messages";
import { loadTranslation } from "../utils";

import type {
  i18n,
  FlatNamespace,
  Namespace,
  KeyPrefix,
  Resource,
} from "i18next";
import type { FallbackNs, UseTranslationOptions } from "react-i18next";

/**
 * Points zod's error messages at `locale`. Writes zod's shared global config
 * (`globalThis.__zod_globalConfig`, which zod adopts when it loads) and loads
 * only that one locale file: importing zod here put zod and every locale on
 * pages with no forms. The mistakes people make in a field get our own words
 * (`fieldMessage`), ahead of zod's.
 */
const validationLocales = {
  ar: () => import("zod/v4/locales/ar.js"),
  en: () => import("zod/v4/locales/en.js"),
  es: () => import("zod/v4/locales/es.js"),
} satisfies Record<(typeof config.locales)[number], () => Promise<unknown>>;

declare global {
  // zod keeps its config here so every copy of zod shares it.
  // oxlint-disable-next-line no-var
  var __zod_globalConfig: Record<string, unknown> | undefined;
}

let hasValidationLocale = false;

const applyValidationLocale = (locale?: string) => {
  // Only in the browser: on the server the config is shared by every request,
  // and this would outrank the locale each API request sets.
  if (typeof window !== "undefined") {
    globalThis.__zod_globalConfig ??= {};
    globalThis.__zod_globalConfig.customError = fieldMessage(
      isLocale(locale) ? locale : config.defaultLocale,
    );
  }
  // English is zod's own default: nothing to load until another one was.
  if (locale === config.defaultLocale && !hasValidationLocale) {
    return;
  }
  hasValidationLocale = true;
  const load = isLocale(locale)
    ? validationLocales[locale]
    : validationLocales[config.defaultLocale];
  void (async () => {
    try {
      const { default: localeFn } = await load();
      globalThis.__zod_globalConfig ??= {};
      Object.assign(globalThis.__zod_globalConfig, localeFn());
    } catch (error) {
      logger.error("Error loading validation locale", error);
    }
  })();
};

// Keyed by locale: a single shared instance would let whichever locale the
// server renders first leak into every later request (and every other locale).
const clients = new Map<string, i18n>();

const getClientKey = (locale?: string, defaultLocale?: string) =>
  locale ?? defaultLocale ?? config.defaultLocale;

let iteration = 0;
const MAX_ITERATIONS = 20;

const createBackend = () =>
  resourcesToBackend(
    async (
      language: (typeof config.locales)[number],
      namespace: (typeof config.namespaces)[number],
      callback,
    ) => {
      const data = await loadTranslation(language, namespace);
      return callback(null, data);
    },
  );

export const initializeI18nClient = async ({
  locale,
  defaultLocale,
  ns,
}: {
  locale?: string;
  defaultLocale?: string;
  ns?: Namespace;
} = {}): Promise<i18n> => {
  const key = getClientKey(locale, defaultLocale);
  const cached = clients.get(key);

  if (cached) {
    return cached;
  }

  const loadedLanguages = new Set<string>();
  const loadedNamespaces = new Set<string>();
  const i18n = i18next.createInstance();

  await i18n
    .use(initReactI18next)
    .use(
      resourcesToBackend(
        async (
          language: (typeof config.locales)[number],
          namespace: (typeof config.namespaces)[number],
          callback,
        ) => {
          const data = await loadTranslation(language, namespace);

          if (!loadedLanguages.has(language)) {
            loadedLanguages.add(language);
          }

          if (!loadedNamespaces.has(namespace)) {
            loadedNamespaces.add(namespace);
          }

          return callback(null, data);
        },
      ),
    )
    .use(LanguageDetector)
    .init(
      {
        ...getInitOptions({
          locale,
          defaultLocale,
          ns,
        }),
        detection: {
          order: ["htmlTag", "cookie", "navigator"],
          caches: ["cookie"],
          lookupCookie: config.cookie,
        },
      },
      (err) => {
        if (err) {
          logger.error("Error initializing i18n client", err);
        }
      },
    );

  if (iteration >= MAX_ITERATIONS) {
    logger.debug(`Max iterations reached: ${MAX_ITERATIONS}`);

    clients.set(key, i18n);
    applyValidationLocale(i18n.language);
    return i18n;
  }

  if (loadedLanguages.size === 0 || loadedNamespaces.size === 0) {
    iteration++;

    logger.debug(
      `Keeping component from rendering if no languages or namespaces are loaded. Iteration: ${iteration}. Will stop after ${MAX_ITERATIONS} iterations.`,
    );

    throw new Error("No languages or namespaces loaded");
  }

  clients.set(key, i18n);
  applyValidationLocale(i18n.language);
  return i18n;
};

const createI18nClientFromResources = ({
  locale,
  defaultLocale,
  ns,
  resources,
}: {
  locale?: string;
  defaultLocale?: string;
  ns?: Namespace;
  resources: Resource;
}) => {
  const instance = i18next.createInstance();

  void instance
    .use(initReactI18next)
    .use(createBackend())
    .init({
      ...getInitOptions({ locale, defaultLocale, ns }),
      resources,
      // Resources are already bundled, so initialise synchronously: SSR must
      // render the requested locale on the first pass, not the fallback.
      initAsync: false,
      partialBundledLanguages: true,
      react: { useSuspense: false },
    });

  return instance;
};

/**
 * Adds a route's namespaces to the client the provider above created, before
 * its children render, so server and browser render the same text. Lets a
 * layout ship only the strings its pages use instead of all of them.
 */
export const I18nResources = ({
  resources,
  children,
}: {
  resources: Resource;
  children: React.ReactNode;
}) => {
  // The context, not useTranslation(): that would load every default
  // namespace, the very thing this component exists to avoid.
  const { i18n: instance } = useContext(I18nContext);

  for (const [language, namespaces] of Object.entries(resources)) {
    for (const [namespace, data] of Object.entries(namespaces)) {
      if (!instance.hasResourceBundle(language, namespace)) {
        instance.addResourceBundle(language, namespace, data, true, true);
      }
    }
  }

  return children;
};

export const useTranslation = <
  Ns extends FlatNamespace | FlatNamespace[] | undefined = undefined,
  KPrefix extends KeyPrefix<FallbackNs<Ns>> = undefined,
>(
  ns?: Ns,
  options?: UseTranslationOptions<KPrefix>,
) => useTranslationBase<Ns, KPrefix>(ns, options);

export const getI18n = async ({
  locale,
  defaultLocale,
  ns,
}: {
  locale?: string;
  defaultLocale?: string;
  ns?: Namespace;
}): Promise<i18n> => {
  const key = getClientKey(locale, defaultLocale);
  const instance = clients.get(key);

  if (!instance) {
    return initializeI18nClient({ locale, defaultLocale, ns });
  }

  await instance.changeLanguage(locale);
  dayjs.locale(locale);
  applyValidationLocale(locale ?? instance.language);

  if (ns) {
    await instance.loadNamespaces(ns);
  }
  return instance;
};

export const I18nProvider = ({
  children,
  locale,
  defaultLocale,
  ns,
  resources,
}: {
  children: React.ReactNode;
  locale?: string;
  defaultLocale?: string;
  ns?: Namespace;
  resources?: Resource;
}) => {
  const [i18nClient, setI18nClient] = useState<i18n | null>(() => {
    if (!resources) {
      return null;
    }

    const key = getClientKey(locale, defaultLocale);
    const cached = clients.get(key);

    if (cached) {
      return cached;
    }

    const instance = createI18nClientFromResources({
      locale,
      defaultLocale,
      ns,
      resources,
    });

    clients.set(key, instance);
    applyValidationLocale(instance.language);
    return instance;
  });

  useEffect(() => {
    if (i18nClient) {
      return;
    }

    void (async () => {
      setI18nClient(await getI18n({ locale, defaultLocale, ns }));
    })();
  }, [i18nClient, locale, defaultLocale, ns]);

  // Last locale asked of each client instance (a slower initialisation can
  // replace the client after a newer locale was requested).
  const requested = useRef({
    client: i18nClient,
    locale: i18nClient?.language,
  });

  // `dayjs.locale` and `z.config` (applyValidationLocale) mutate
  // process-global state. Doing that from the render body runs on every
  // render (and on renders React may discard), so it belongs in an effect.

  useEffect(() => {
    if (i18nClient) {
      // Skip a locale already requested: changeLanguage always emits
      // "languageChanged", which re-rendered every translated component right
      // after hydration. Compared with the last request, not `language`, so a
      // switch back during a pending load still goes through.
      if (
        requested.current.client !== i18nClient ||
        requested.current.locale !== locale
      ) {
        requested.current = { client: i18nClient, locale };
        void i18nClient.changeLanguage(locale);
      }
      dayjs.locale(locale);
      applyValidationLocale(locale);
    }
  }, [locale, i18nClient]);

  if (!i18nClient) {
    return null;
  }

  return <I18nextProvider i18n={i18nClient}>{children}</I18nextProvider>;
};

export type { ParseKeys as TranslationKey } from "i18next";
