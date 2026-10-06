/**
 * @file A program's stage: white paper, every scene in its own Sequence (timing from
 * the TTS step), burned-in captions and the placeholder-voice label on top.
 */
import { AbsoluteFill, Sequence } from "remotion";
import type { ProgramTiming } from "../lib/timing";
import { COLOR, fontFor } from "../lib/theme";
import { Captions } from "./Captions";
import { PlaceholderVoice } from "./Labels";
import { ProgramContext } from "./Program";
import { useLayout } from "./scale";

/** Scene components by scene id. */
export type SceneMap = Readonly<Record<string, React.FC>>;

/** Render all scenes of a program with captions and the voice label. */
export function Stage({ timing, scenes, captionLanguage, captionBottom, voiceLabel = true, captionScale = 1 }: { readonly timing: ProgramTiming; readonly scenes: SceneMap; readonly captionLanguage: string; readonly captionBottom?: number; readonly voiceLabel?: boolean; readonly captionScale?: number }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <ProgramContext.Provider value={{ timing, language: timing.language }}>
    <AbsoluteFill style={{ background: COLOR.paper, color: COLOR.ink, fontFamily: fontFor(timing.language) }}>
      {timing.scenes.map((s) => {
        const Scene = scenes[s.id];
        return Scene === undefined ? null : <Sequence key={s.id} from={s.from} durationInFrames={s.durationInFrames} name={s.id}><Scene /></Sequence>;
      })}
      <Captions timing={timing} language={captionLanguage} bottom={captionBottom ?? u(40)} scale={captionScale} />
      {voiceLabel ? <PlaceholderVoice language={timing.language} /> : null}
    </AbsoluteFill>
    </ProgramContext.Provider>
  );
}
