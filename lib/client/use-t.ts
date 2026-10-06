"use client";
/**
 * @file Memoised translator for client components that receive a message catalogue.
 */
import { useMemo } from "react";
import { type Messages, type Translate, translator } from "../i18n/t";

/** Translator for the given messages. */
export function useT(messages: Messages): Translate {
  return useMemo(() => translator(messages), [messages]);
}
