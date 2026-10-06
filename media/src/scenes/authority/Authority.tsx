/**
 * @file Authority clip (English master and Hindi version), formal, captions in the
 * clip's language.
 */
import { Stage } from "../../components/Stage";
import { programTiming } from "../../lib/timing";
import { A } from "./A";
import { B } from "./B";
import { C } from "./C";
import { D } from "./D";
import { E } from "./E";
import { F } from "./F";
import { G } from "./G";
import { H } from "./H";

const SCENES = { A, B, C, D, E, F, G, H };

/** English authority clip. */
export function AuthorityEn(): React.JSX.Element {
  return <Stage timing={programTiming("authority-en")} scenes={SCENES} captionLanguage="en" />;
}

/** Hindi authority clip. */
export function AuthorityHi(): React.JSX.Element {
  return <Stage timing={programTiming("authority-hi")} scenes={SCENES} captionLanguage="hi" />;
}
