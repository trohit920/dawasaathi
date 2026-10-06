"use client";
/**
 * @file S3 controller: consent, capture, compress (drops EXIF/GPS), upload with the
 * consent header, then open the confirm screen. Server error codes map to messages.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compressImage } from "@/lib/client/compress-image";
import { installIdHeaders } from "@/lib/client/install-id";
import { useFlow } from "@/lib/client/use-flow";
import { useT } from "@/lib/client/use-t";
import type { StripExtraction } from "@/lib/match/extraction-types";
import { readingFromExtraction, readingHintFields } from "@/lib/match/reading";
import { isMessageKey } from "@/lib/i18n/keys";
import type { Messages } from "@/lib/i18n/t";
import { CaptureInput } from "./CaptureInput";
import { ConsentGate } from "./ConsentGate";
import { type UploadState, UploadStatus } from "./UploadStatus";

/** Props for ScanFlow. */
export interface ScanFlowProps {
  readonly locale: string;
  readonly messages: Messages;
}

const UNAVAILABLE = new Set(["EXTRACTION_UNAVAILABLE", "BUDGET_EXCEEDED", "BUDGET_UNAVAILABLE", "RATE_LIMIT_UNAVAILABLE"]);

/** Response body shapes from /api/scan. */
interface ScanBody { readonly status?: string; readonly code?: string; readonly messageKey?: string; readonly extraction?: StripExtraction; readonly hints?: readonly { readonly componentIndex: number | null; readonly field: string }[] }

/** The scan screen. */
export function ScanFlow({ locale, messages }: ScanFlowProps): React.JSX.Element {
  const t = useT(messages);
  const router = useRouter();
  const { dispatch } = useFlow();
  const [consented, setConsented] = useState(false);
  const [upload, setUpload] = useState<UploadState>({ kind: "idle" });
  const onImage = async (image: Blob): Promise<void> => {
    setUpload({ kind: "uploading" });
    dispatch({ type: "CAPTURED", source: { kind: "scan" } });
    try {
      const form = new FormData();
      const prepared = await compressImage(image).catch(() => null);
      if (prepared === null) {
        setUpload({ kind: "error", messageKey: "scan.error.prepare", unavailable: false });
        dispatch({ type: "RESET" });
        return;
      }
      form.append("image", prepared, "strip.jpg");
      const response = await fetch("/api/scan", { method: "POST", body: form, headers: { "x-consent": "v1", ...installIdHeaders() } });
      const body = (await response.json()) as ScanBody;
      if (response.ok && body.status === "ok" && body.extraction !== undefined) {
        const imported = readingFromExtraction(body.extraction);
        const hintFields = [...imported.hintFields, ...readingHintFields(body.hints ?? [], imported.reading.components.length)];
        dispatch({ type: "EXTRACTED", source: { kind: "scan" }, reading: imported.reading, hintFields });
        router.push(`/${locale}/confirm`);
        return;
      }
      const key = body.messageKey !== undefined && isMessageKey(body.messageKey) ? body.messageKey : "scan.error.internal";
      setUpload({ kind: "error", messageKey: key, unavailable: UNAVAILABLE.has(body.code ?? "") });
    } catch {
      setUpload({ kind: "error", messageKey: "scan.error.upstream", unavailable: false });
    }
  };
  if (!consented) {
    return <ConsentGate t={t} locale={locale} onAccept={() => { setConsented(true); }} />;
  }
  const unavailable = upload.kind === "error" && upload.unavailable;
  return (
    <div className="flex flex-col gap-4">
      <div className={unavailable ? "order-2" : ""}><CaptureInput t={t} disabled={upload.kind === "uploading"} demoted={unavailable} onImage={(image) => { void onImage(image); }} /></div>
      <div className={unavailable ? "order-1" : ""}><UploadStatus t={t} state={upload} locale={locale} /></div>
    </div>
  );
}
