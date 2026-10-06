"use client";
/**
 * @file React hook over the flow reducer, persisted in sessionStorage (I/O adapter).
 * `ready` is false until the stored state has been read, so pages do not redirect on
 * the first render.
 */
import { useCallback, useEffect, useState } from "react";
import { EMPTY, type FlowAction, type FlowState, reduce } from "../flow/scan-state";
import { loadFlow, loadFlowChecked, saveFlow } from "../flow/session-store";

/** Flow state, a dispatcher that persists, and whether storage has been read. */
export function useFlow(): { state: FlowState; dispatch: (action: FlowAction) => FlowState; ready: boolean; corrupt: boolean } {
  const [state, setState] = useState<FlowState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [corrupt, setCorrupt] = useState(false);
  useEffect(() => {
    const loaded = loadFlowChecked();
    setState(loaded.state);
    setCorrupt(loaded.corrupt);
    setReady(true);
  }, []);
  const dispatch = useCallback((action: FlowAction): FlowState => {
    const next = reduce(loadFlow(), action);
    saveFlow(next);
    setState(next);
    setCorrupt(false);
    return next;
  }, []);
  return { state, dispatch, ready, corrupt };
}
