"use client";
/**
 * @file State for the confirm screen: loads the reading (or a demo by id), keeps the
 * editable Reading, and confirms exactly that Reading into the flow.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { deriveExtraction } from "@/lib/demo/derive-extraction";
import { demoById } from "@/lib/demo/gallery";
import { demoIdOf } from "@/lib/flow/scan-state";
import { useFlow } from "@/lib/client/use-flow";
import { BLANK_READING_COMPONENT, editComponent, type Reading, type ReadingComponent, readingFromExtraction, readingProblems, type ReadingProblem } from "@/lib/match/reading";

/** What the confirm screen needs. */
export interface ConfirmState {
  readonly ready: boolean;
  /** Stored data was malformed (shown as "could not load your strip"). */
  readonly corrupt: boolean;
  readonly restart: () => void;
  readonly reading: Reading | null;
  readonly setReading: (next: Reading) => void;
  readonly hintFields: readonly string[];
  readonly problems: readonly ReadingProblem[];
  readonly demoId: string | null;
  readonly confirm: () => void;
  readonly setComponent: (index: number, patch: Partial<ReadingComponent> | null) => void;
  readonly addComponent: () => number;
}

/** Confirm-screen state and actions. */
export function useConfirm(locale: string): ConfirmState {
  const router = useRouter();
  const demoParam = useSearchParams().get("demo");
  const { state, dispatch, ready, corrupt } = useFlow();
  const [reading, setReadingState] = useState<Reading | null>(null);
  /** Any edit invalidates a previous confirmation immediately (back to "extracted"). */
  const setReading = (next: Reading): void => {
    setReadingState(next);
    dispatch({ type: "EDITED", reading: next });
  };
  useEffect(() => {
    if (!ready) return;
    const spec = demoParam === null ? undefined : demoById(demoParam);
    const current = state.stage === "empty" || state.stage === "captured" ? null : state;
    if (current === null && spec !== undefined) {
      const imported = readingFromExtraction(deriveExtraction(spec));
      dispatch({ type: "EXTRACTED", source: { kind: "demo", demoId: spec.id }, reading: imported.reading, hintFields: imported.hintFields });
      return;
    }
    if (current !== null && reading === null) setReadingState(current.reading);
  }, [ready, state, demoParam, dispatch, reading]);
  const hintFields = state.stage === "extracted" ? state.hintFields : [];
  const demoId = demoIdOf(state);
  const confirm = (): void => {
    if (reading === null || readingProblems(reading).length > 0) return;
    dispatch({ type: "EDITED", reading });
    dispatch({ type: "CONFIRMED" });
    router.push(`/${locale}/result${demoId === null ? "" : `?demo=${demoId}`}`);
  };
  const setComponent = (i: number, patch: Partial<ReadingComponent> | null): void => {
    if (reading === null) return;
    setReading(patch === null ? { ...reading, components: reading.components.filter((_, j) => j !== i) } : editComponent(reading, i, patch));
  };
  const addComponent = (): number => {
    if (reading === null) return -1;
    setReading({ ...reading, components: [...reading.components, BLANK_READING_COMPONENT] });
    return reading.components.length;
  };
  return { ready, corrupt, restart: () => { dispatch({ type: "RESET" }); }, reading, setReading, hintFields, problems: reading === null ? [] : readingProblems(reading), demoId, confirm, setComponent, addComponent };
}
