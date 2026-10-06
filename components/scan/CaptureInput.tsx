"use client";
/**
 * @file S3 capture: the file input (rear camera on phones) is primary; an optional
 * live camera view captures a frame into a blob. Both hand a Blob to onImage. When
 * photo reading is unavailable the controls are demoted (the demo link is primary), and
 * when the live camera cannot start its button is replaced by camera-permission help and
 * a gallery picker (a second file input without the camera hint).
 */
import { useRef, useState } from "react";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_QUIET, BUTTON_SECONDARY, NOTE_CAUTION } from "../common/ui";
import { FramingGuide } from "./FramingGuide";

/** Props for CaptureInput. */
export interface CaptureInputProps {
  readonly t: Translate;
  readonly disabled: boolean;
  readonly onImage: (image: Blob) => void;
  /** True when photo reading is unavailable: render the controls as secondary. */
  readonly demoted: boolean;
}

const JPEG_QUALITY = 0.9;

/** Draw the current video frame and stop the stream. */
function grabFrame(el: HTMLVideoElement, onImage: (image: Blob) => void): void {
  const canvas = document.createElement("canvas");
  canvas.width = el.videoWidth;
  canvas.height = el.videoHeight;
  canvas.getContext("2d")?.drawImage(el, 0, 0);
  canvas.toBlob((blob) => { if (blob !== null) onImage(blob); }, "image/jpeg", JPEG_QUALITY);
  (el.srcObject as MediaStream | null)?.getTracks().forEach((track) => { track.stop(); });
}

/** Shown when the live camera could not start: how to allow it, and a gallery picker. */
function CameraHelp({ t, disabled, onImage }: { readonly t: Translate; readonly disabled: boolean; readonly onImage: (image: Blob) => void }): React.JSX.Element {
  return (
    <div className="space-y-3" data-testid="camera-help">
      <p role="status" className={NOTE_CAUTION}>{t("scan.camera.denied")}</p>
      <label className={`${BUTTON_SECONDARY} w-full cursor-pointer ${disabled ? "pointer-events-none opacity-60" : ""}`}>
        {t("scan.gallery")}
        <input type="file" accept="image/*" className="sr-only" disabled={disabled} data-testid="gallery-file" onChange={(e) => { const file = e.target.files?.[0]; if (file !== undefined) onImage(file); }} />
      </label>
    </div>
  );
}

/** Capture controls. */
export function CaptureInput({ t, disabled, onImage, demoted }: CaptureInputProps): React.JSX.Element {
  const video = useRef<HTMLVideoElement | null>(null);
  const [live, setLive] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const start = (): void => {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then((stream) => {
      const el = video.current;
      if (el !== null) {
        el.srcObject = stream;
        void el.play();
        setLive(true);
      }
    }).catch(() => { setLive(false); setCameraFailed(true); });
  };
  const capture = (): void => {
    if (video.current !== null) grabFrame(video.current, onImage);
    setLive(false);
  };
  return (
    <div className="space-y-4">
      <FramingGuide hint={t("scan.frame")}><video ref={video} playsInline muted className={live ? "h-full w-full object-cover" : "hidden"} /></FramingGuide>
      <label data-testid="capture-file" className={`${demoted ? BUTTON_SECONDARY : BUTTON_PRIMARY} w-full cursor-pointer ${disabled ? "pointer-events-none opacity-60" : ""}`}>
        {t("scan.capture")}
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={disabled} onChange={(e) => { const file = e.target.files?.[0]; if (file !== undefined) onImage(file); }} />
      </label>
      {live
        ? <button type="button" onClick={capture} className={`${BUTTON_SECONDARY} w-full`}>{t("scan.camera.capture")}</button>
        : cameraFailed ? <CameraHelp t={t} disabled={disabled} onImage={onImage} /> : <button type="button" onClick={start} disabled={disabled} data-testid="capture-live" className={demoted ? BUTTON_QUIET : `${BUTTON_SECONDARY} w-full`}>{t("scan.camera.live")}</button>}
    </div>
  );
}
