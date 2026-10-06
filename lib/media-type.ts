/**
 * @file Image media types accepted by the image check and the extraction API (shared,
 * dependency-free, so guards never import the SDK adapter).
 */

/** Image media types accepted by the API and by our image check. */
export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp";
