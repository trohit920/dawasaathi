/**
 * @file S7 share link (wa.me with prefilled text; nothing is sent by the app itself).
 */
import { BUTTON_SECONDARY } from "../common/ui";

/** Props for ShareWhatsApp. */
export interface ShareWhatsAppProps {
  readonly text: string;
  readonly label: string;
}

/** wa.me share URL for a text. */
export function whatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** The share link. */
export function ShareWhatsApp({ text, label }: ShareWhatsAppProps): React.JSX.Element {
  return <a href={whatsAppUrl(text)} target="_blank" rel="noopener noreferrer" className={`${BUTTON_SECONDARY} w-full`}>{label}</a>;
}
