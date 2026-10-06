/**
 * @file Program context: the timing and language a scene renders for, so the same scene
 * components serve every aspect ratio and both languages.
 */
import { createContext, useContext } from "react";
import { type ProgramTiming, TimingLookupError } from "../lib/timing";

/** What a scene needs to know about its program. */
export interface ProgramInfo {
  readonly timing: ProgramTiming;
  readonly language: string;
}

/** Program context (set by Stage). */
export const ProgramContext = createContext<ProgramInfo | null>(null);

/** Current program; throws outside a Stage. */
export function useProgram(): ProgramInfo {
  const info = useContext(ProgramContext);
  if (info === null) throw new TimingLookupError("scene rendered outside a Stage");
  return info;
}
