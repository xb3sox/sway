"use client";

import { useLayoutEffect } from "react";

export type DraftField = "name" | "email" | "password";
export type DraftState = "clean" | "dirty" | "saving";
export type OnDraftChange = (field: DraftField, state: DraftState) => void;

export function useSettingsDraft(
  field: DraftField,
  dirty: boolean,
  saving: boolean,
  onChange?: OnDraftChange,
) {
  useLayoutEffect(() => {
    onChange?.(field, saving ? "saving" : dirty ? "dirty" : "clean");
    return () => onChange?.(field, "clean");
  }, [field, dirty, saving, onChange]);
}
