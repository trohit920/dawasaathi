/**
 * @file The footer shows the local demo note only when given one.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Footer } from "../Footer";

test("local demo note is shown when active and absent otherwise", () => {
  const on = renderToStaticMarkup(<Footer disclaimer="d" dataLine={null} reviewLine={null} localDemoLine="Local demo mode: reports are kept in memory only." />);
  expect(on).toContain('data-testid="local-demo-note"');
  expect(on).toContain("Local demo mode: reports are kept in memory only.");
  expect(renderToStaticMarkup(<Footer disclaimer="d" dataLine={null} reviewLine={null} />)).not.toContain("local-demo-note");
});
