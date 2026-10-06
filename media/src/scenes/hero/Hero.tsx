/**
 * @file Hero film: seven scenes on the hero timing, English captions.
 */
import { Stage } from "../../components/Stage";
import { programTiming } from "../../lib/timing";
import { S1Table } from "./S1Table";
import { S2Problem } from "./S2Problem";
import { S3Map } from "./S3Map";
import { S4Moment } from "./S4Moment";
import { S5Safety } from "./S5Safety";
import { S6Proof } from "./S6Proof";
import { S7Close } from "./S7Close";

const SCENES = { S1: S1Table, S2: S2Problem, S3: S3Map, S4: S4Moment, S5: S5Safety, S6: S6Proof, S7: S7Close };

/** The hero film. */
export function Hero(): React.JSX.Element {
  return <Stage timing={programTiming("hero")} scenes={SCENES} captionLanguage="en" />;
}
