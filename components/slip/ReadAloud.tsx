"use client";
/**
 * @file S7 read aloud with the phone's own speech voices. The request is read in the
 * page's language; medicine names and compositions are read with an English voice where
 * the phone has one (they are printed in English on the strip). Says plainly when the
 * phone has no voice for this language (English parts are still read when it can).
 */
import { useState } from "react";
import { BUTTON_SECONDARY, NOTE_CAUTION } from "../common/ui";

/** One spoken part and the language it is in. */
export interface SpeechPart {
  readonly text: string;
  /** BCP-47 tag, for example "hi-IN" or "en-IN". */
  readonly tag: string;
}

/** Props for ReadAloud. */
export interface ReadAloudProps {
  readonly parts: readonly SpeechPart[];
  /** The page's language tag (the "no voice" message is about this language). */
  readonly tag: string;
  readonly label: string;
  readonly noVoice: string;
}

/** A voice for a tag (matched on the language part), or undefined. */
function voiceFor(voices: readonly SpeechSynthesisVoice[], tag: string): SpeechSynthesisVoice | undefined {
  const lang = (tag.split("-")[0] ?? tag).toLowerCase();
  return voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase()) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang));
}

/** The read-aloud button. */
export function ReadAloud({ parts, tag, label, noVoice }: ReadAloudProps): React.JSX.Element {
  const [missing, setMissing] = useState(false);
  const speak = (): void => {
    const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
    const voices = synth?.getVoices() ?? [];
    const local = voiceFor(voices, tag);
    setMissing(local === undefined);
    if (synth === undefined) {
      return;
    }
    synth.cancel();
    for (const part of parts) {
      const voice = voiceFor(voices, part.tag) ?? local;
      if (voice === undefined) continue;
      const utterance = new SpeechSynthesisUtterance(part.text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      synth.speak(utterance);
    }
  };
  return (
    <div className="space-y-2">
      <button type="button" onClick={speak} className={`${BUTTON_SECONDARY} w-full`}>{label}</button>
      {missing ? <p role="status" className={NOTE_CAUTION} data-testid="no-voice">{noVoice}</p> : null}
    </div>
  );
}
