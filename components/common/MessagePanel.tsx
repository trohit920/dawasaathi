/**
 * @file A plain message screen for errors and empty states: a shaped mark, a title, one
 * sentence of direction and the actions that fix it. Never a stack trace.
 */
import { VerdictMark, type MarkKind } from "./Mark";

/** Props for MessagePanel. */
export interface MessagePanelProps {
  readonly title: string;
  readonly body: string;
  readonly mark?: MarkKind;
  /** Heading level: h1 when the panel is the whole page. */
  readonly as?: "h1" | "h2";
  readonly children?: React.ReactNode;
  readonly testId?: string;
}

/** The panel. */
export function MessagePanel({ title, body, mark = "empty", as = "h1", children, testId }: MessagePanelProps): React.JSX.Element {
  const Heading = as;
  return (
    <div className="space-y-4" data-testid={testId}>
      <VerdictMark kind={mark} />
      <Heading className="text-h2 font-extrabold">{title}</Heading>
      <p className="max-w-[38em] text-lead text-ink-soft">{body}</p>
      {children === undefined ? null : <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">{children}</div>}
    </div>
  );
}
