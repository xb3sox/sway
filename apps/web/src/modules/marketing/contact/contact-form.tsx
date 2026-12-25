"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Card, CardContent } from "@workspace/ui-web/card";
import { Field, FieldLabel, FieldError } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui-web/select";
import { Spinner } from "@workspace/ui-web/spinner";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { sendContactForm } from "./actions";
import { SendFailure, trySend } from "./send-failure";
import { contactPrefill } from "./utils/prefill";
import {
  CONTACT_TOPICS,
  contactFormSchema,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
} from "./utils/schema";

import type { SendError } from "./send-failure";
import type { ContactFormPayload } from "./utils/schema";

interface ContactFormProps {
  /** Where to write when the form can't send. */
  readonly supportEmail: string;
}

export function ContactForm({ supportEmail }: ContactFormProps) {
  const { t } = useTranslation(["common", "marketing"]);
  const [failure, setFailure] = useState<SendError | null>(null);
  const form = useForm({
    resolver: standardSchemaResolver(contactFormSchema),
    defaultValues: {
      topic: undefined,
      name: "",
      email: "",
      message: "",
    },
  });

  // Opened from the extension's Help: start the message with its version.
  useEffect(() => {
    const prefill = contactPrefill(window.location.search);
    if (prefill && !form.getValues("message"))
      form.setValue("message", prefill);
  }, [form]);

  const topics = CONTACT_TOPICS.map((value) => ({
    value,
    label: t(`marketing:contact.form.topic.options.${value}`),
  }));

  const onSubmit = async (data: ContactFormPayload) => {
    const { error } = await trySend(() => sendContactForm(data));
    setFailure(error);
    if (error) return;

    toast.add({
      title: t("contact.form.success.title"),
      description: t("contact.form.success.description"),
      type: "success",
    });

    form.reset();
  };

  return (
    <Card className="w-full max-w-lg border-none bg-transparent shadow-none">
      <CardContent className="w-full p-0">
        <form
          id="contact-form"
          onSubmit={form.handleSubmit(onSubmit)}
          // Our words for a missing answer, not the browser's.
          noValidate
          className="flex flex-col gap-6"
        >
          <Controller
            name="topic"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="contact-form-topic">
                  {t("contact.form.topic.label")}
                </FieldLabel>
                <Select
                  items={topics}
                  name={field.name}
                  value={field.value ?? null}
                  onValueChange={field.onChange}
                  required
                >
                  <SelectTrigger
                    ref={field.ref}
                    id="contact-form-topic"
                    className="w-full"
                    aria-invalid={fieldState.invalid}
                    onBlur={field.onBlur}
                  >
                    <SelectValue
                      placeholder={t("contact.form.topic.placeholder")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {topics.map((topic) => (
                      <SelectItem key={topic.value} value={topic.value}>
                        {topic.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError>{t("contact.form.topic.placeholder")}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="contact-form-name">{t("name")}</FieldLabel>
                <Input
                  {...field}
                  id="contact-form-name"
                  autoComplete="name"
                  spellCheck={false}
                  aria-invalid={fieldState.invalid}
                  placeholder={t("contact.form.name.placeholder")}
                  maxLength={MAX_NAME_LENGTH}
                  required
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="contact-form-email">
                  {t("email")}
                </FieldLabel>
                <Input
                  {...field}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  required
                  id="contact-form-email"
                  aria-invalid={fieldState.invalid}
                  placeholder={t("contact.form.email.placeholder")}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="message"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  className="flex justify-between"
                  htmlFor="contact-form-message"
                >
                  <span>{t("message")}</span>
                  <span className="text-muted-foreground text-xs">
                    {field.value.length}/{MAX_MESSAGE_LENGTH}
                  </span>
                </FieldLabel>
                <Textarea
                  {...field}
                  id="contact-form-message"
                  aria-invalid={fieldState.invalid}
                  placeholder={t("contact.form.message.placeholder")}
                  maxLength={MAX_MESSAGE_LENGTH}
                  required
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <SendFailure
            error={failure}
            isSending={form.formState.isSubmitting}
            supportEmail={supportEmail}
          />

          <Button
            type="submit"
            className="mt-2 data-disabled:opacity-50"
            disabled={form.formState.isSubmitting}
            focusableWhenDisabled
          >
            {form.formState.isSubmitting ? (
              <Spinner className="size-5" />
            ) : (
              t("contact.form.submit")
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
