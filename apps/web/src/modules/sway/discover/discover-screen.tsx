"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui-web/dialog";
import { Field, FieldGroup, FieldLabel } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import { Progress } from "@workspace/ui-web/progress";
import { Spinner } from "@workspace/ui-web/spinner";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { pathsConfig } from "~/config/paths";
import { EmptyState } from "~/modules/sway/components/empty-state";
import {
  invalidateSway,
  swayMutations,
  swayQueries,
} from "~/modules/sway/lib/api";

type DatingProfileData = {
  displayName: string;
  bio: string | null;
  prompts: Array<{ question: string; answer: string }> | null;
  photos: Array<{ url: string; note?: string }> | null;
  languages: string[] | null;
  platform: string;
  status: string;
};

const profilePayload = (
  profile: DatingProfileData,
  overrides: { displayName?: string; bio?: string },
) => ({
  displayName: overrides.displayName ?? profile.displayName,
  bio: overrides.bio ?? profile.bio ?? "",
  prompts: profile.prompts ?? [],
  photos: (profile.photos ?? []) as Array<{ url: string }>,
  languages: (profile.languages ?? ["en"]) as Array<"en" | "ar">,
  platform: profile.platform as "tinder" | "bumble" | "hinge" | "other",
  status: profile.status as "draft" | "published",
});

export const DiscoverScreen = () => {
  const { t } = useTranslation("sway");
  const router = useRouter();
  const queryClient = useQueryClient();

  const profile = useQuery(swayQueries.profile.get());
  const matches = useQuery(swayQueries.matches.list());

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [analysis, setAnalysis] = useState<{
    data: {
      score: number;
      summary: string;
      strengths: string[];
      improvements: Array<{ title: string; detail: string }>;
    };
    engine: string;
    notes: string[];
  } | null>(null);
  const [bioVariants, setBioVariants] = useState<
    Array<{ text: string; language: string }>
  >([]);
  const [importOpen, setImportOpen] = useState(false);
  const [matchForm, setMatchForm] = useState({
    displayName: "",
    platform: "other" as "tinder" | "bumble" | "hinge" | "other",
    bio: "",
    interests: "",
    userInterests: "",
  });

  const saveProfile = useMutation({
    ...swayMutations.profile.upsert,
    onSuccess: () => {
      invalidateSway(queryClient);
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const saveProfileWithToast = () => {
    saveProfile.mutate(
      current
        ? profilePayload(current, {
            displayName: effectiveName,
            bio: effectiveBio,
          })
        : {
            displayName: effectiveName || t("discover.you"),
            bio: effectiveBio,
            prompts: [],
            photos: [],
            languages: ["en"] as Array<"en" | "ar">,
            platform: "other" as const,
            status: "draft" as const,
          },
    );
    toast.add({ title: t("discover.save"), type: "success" });
  };

  const analyze = useMutation({
    ...swayMutations.profile.analyze,
    onSuccess: (data) => {
      setAnalysis(data);
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const improveBio = useMutation({
    ...swayMutations.profile.improveBio,
    onSuccess: (data) => {
      setBioVariants(data.data.variants);
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const createMatch = useMutation({
    ...swayMutations.matches.create,
    onSuccess: () => {
      invalidateSway(queryClient);
      setImportOpen(false);
      setMatchForm({
        displayName: "",
        platform: "other",
        bio: "",
        interests: "",
        userInterests: "",
      });
      toast.add({ title: t("discover.save"), type: "success" });
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const skipMatch = useMutation({
    ...swayMutations.matches.updateStatus,
    onSuccess: () => {
      invalidateSway(queryClient);
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const startConversation = useMutation({
    ...swayMutations.conversations.create,
    onSuccess: (conversation) => {
      invalidateSway(queryClient);
      router.push(
        pathsConfig.dashboard.user.conversations.conversation(conversation.id),
      );
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const current = profile.data;
  // null = untouched local field; "" = user explicitly cleared it.
  const effectiveName = displayName ?? current?.displayName ?? "";
  const effectiveBio = bio ?? current?.bio ?? "";

  return (
    <div className="flex flex-col gap-6 py-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("discover.title")}
        </h1>
        <p className="text-muted-foreground text-sm">
          {t("discover.subtitle")}
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("discover.profileSection")}
          </CardTitle>
          {!current ? (
            <CardDescription>{t("discover.profileMissing")}</CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="display-name">
                {t("discover.name")}
              </FieldLabel>
              <Input
                id="display-name"
                value={effectiveName}
                onChange={(e) => setDisplayName(e.target.value)}
                onBlur={(e) => {
                  if (current && e.target.value !== current.displayName) {
                    saveProfile.mutate(
                      profilePayload(current, { displayName: e.target.value }),
                    );
                  }
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bio">{t("discover.bio")}</FieldLabel>
              <Textarea
                id="bio"
                rows={4}
                value={effectiveBio}
                onChange={(e) => setBio(e.target.value)}
                onBlur={(e) => {
                  if (current && e.target.value !== current.bio) {
                    saveProfile.mutate(
                      profilePayload(current, { bio: e.target.value }),
                    );
                  }
                }}
              />
            </Field>
          </FieldGroup>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => analyze.mutate()}
              disabled={analyze.isPending || !effectiveName.trim()}
            >
              {analyze.isPending ? <Spinner /> : null}
              {t("discover.analyze")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => improveBio.mutate()}
              disabled={improveBio.isPending || !effectiveName.trim()}
            >
              {improveBio.isPending ? <Spinner /> : null}
              {t("discover.improveBio")}
            </Button>
            <Button
              size="sm"
              onClick={saveProfileWithToast}
              disabled={saveProfile.isPending}
            >
              {saveProfile.isPending ? <Spinner /> : null}
              {t("discover.save")}
            </Button>
          </div>

          {analysis ? (
            <div className="bg-accent/40 flex flex-col gap-3 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t("discover.score")}
                </span>
                <Badge variant="secondary">{analysis.data.score}/100</Badge>
              </div>
              <Progress value={analysis.data.score} />
              <p className="text-muted-foreground text-sm">
                {analysis.data.summary}
              </p>
              {analysis.data.strengths.length ? (
                <div>
                  <p className="text-xs font-medium">
                    {t("discover.strengths")}
                  </p>
                  <ul className="mt-1 list-inside list-disc text-sm">
                    {analysis.data.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {analysis.data.improvements.length ? (
                <div>
                  <p className="text-xs font-medium">
                    {t("discover.improvements")}
                  </p>
                  <ul className="mt-1 flex flex-col gap-1 text-sm">
                    {analysis.data.improvements.map((i) => (
                      <li key={i.title}>
                        <span className="font-medium">{i.title}</span> —{" "}
                        {i.detail}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {bioVariants.length ? (
            <div className="flex flex-col gap-2">
              {bioVariants.map((variant) => (
                <div
                  key={variant.text}
                  className="flex items-start justify-between gap-2 rounded-lg border p-3"
                >
                  <p className="text-sm">“{variant.text}”</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setBio(variant.text);
                      if (current) {
                        saveProfile.mutate(
                          profilePayload(current, {
                            bio: variant.text,
                            displayName: effectiveName,
                          }),
                        );
                      }
                    }}
                  >
                    {t("discover.saveBio")}
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">
            {t("discover.matchesSection")}
          </h2>
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger render={<Button size="sm" />}>
              {t("discover.addMatch")}
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>{t("discover.importTitle")}</DialogTitle>
              <DialogDescription>
                {t("discover.importDescription")}
              </DialogDescription>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="match-name">
                    {t("discover.name")}
                  </FieldLabel>
                  <Input
                    id="match-name"
                    value={matchForm.displayName}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        displayName: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="match-bio">
                    {t("discover.bio")}
                  </FieldLabel>
                  <Textarea
                    id="match-bio"
                    rows={4}
                    value={matchForm.bio}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, bio: e.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="match-interests">
                    {t("discover.interests")}
                  </FieldLabel>
                  <Input
                    id="match-interests"
                    value={matchForm.interests}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, interests: e.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="user-interests">
                    {t("discover.yourInterests")}
                  </FieldLabel>
                  <Input
                    id="user-interests"
                    value={matchForm.userInterests}
                    onChange={(e) =>
                      setMatchForm({
                        ...matchForm,
                        userInterests: e.target.value,
                      })
                    }
                  />
                </Field>
              </FieldGroup>
              <Button
                onClick={() =>
                  createMatch.mutate({
                    displayName: matchForm.displayName,
                    platform: matchForm.platform,
                    bio: matchForm.bio,
                    interests: matchForm.interests
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                    userInterests: matchForm.userInterests
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                disabled={
                  createMatch.isPending || !matchForm.displayName.trim()
                }
              >
                {createMatch.isPending ? <Spinner /> : null}
                {t("discover.addMatch")}
              </Button>
            </DialogContent>
          </Dialog>
        </div>

        {matches.isPending ? (
          <div className="bg-accent/40 h-40 animate-pulse rounded-xl" />
        ) : (matches.data ?? []).length === 0 ? (
          <EmptyState
            title={t("discover.noMatches")}
            description={t("discover.noMatchesDescription")}
            action={
              <Button size="sm" onClick={() => setImportOpen(true)}>
                {t("discover.addMatch")}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(matches.data ?? []).map((match) => (
              <Card key={match.id} className="gap-3">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      {match.displayName}
                      {match.age ? `, ${match.age}` : ""}
                    </CardTitle>
                    <Badge variant="outline">{match.platform}</Badge>
                  </div>
                  {typeof match.compatibility?.score === "number" ? (
                    <CardDescription className="flex items-center gap-2">
                      {t("discover.compatibility")}
                      <span
                        className={cn(
                          match.compatibility.score >= 60
                            ? "text-success"
                            : "text-muted-foreground",
                          "font-medium",
                        )}
                      >
                        {match.compatibility.score}%
                      </span>
                    </CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {match.bio ? (
                    <p className="text-muted-foreground line-clamp-2 text-sm">
                      {match.bio}
                    </p>
                  ) : null}
                  {(match.compatibility?.reasons ?? []).length ? (
                    <p className="text-muted-foreground line-clamp-1 text-xs italic">
                      {match.compatibility?.reasons?.[0]}
                    </p>
                  ) : null}
                  {(match.sharedInterests ?? []).length ? (
                    <div className="flex flex-wrap gap-1">
                      {(match.sharedInterests ?? [])
                        .slice(0, 4)
                        .map((interest) => (
                          <Badge key={interest} variant="secondary">
                            {interest}
                          </Badge>
                        ))}
                    </div>
                  ) : null}
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startConversation.mutate(match.id)}
                      disabled={startConversation.isPending}
                    >
                      {t("discover.startConversation")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        skipMatch.mutate({ id: match.id, status: "skipped" })
                      }
                      disabled={skipMatch.isPending}
                    >
                      {t("discover.skipMatch")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
