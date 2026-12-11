import { TICKET_KEY_SLOT } from '@tillerly/contracts/connectors/trackers/trackers.constants';
import type { TicketUrlTemplate } from '@tillerly/contracts/connectors/trackers/trackers.types';

// The slots of the parts of a key a template's key pattern captures: {1}, {2}…
const KEY_PART_SLOT = /\{(\d+)\}/g;

// The parts of a key its template's pattern captures, the whole key first; null when the key does not
// match it. A template with no pattern takes the whole key.
const keyPartsOf = ({ keyPattern }: TicketUrlTemplate, key: string): string[] | null =>
  keyPattern === null ? [key] : new RegExp(keyPattern).exec(key);

// A part of a key, URL-encoded a path segment at a time: a project's path with its groups
// (group/project) stays a path on its tracker's site, never one segment.
const encodedPart = (part: string): string => part.split('/').map(encodeURIComponent).join('/');

// The template with the key written in its slots, each part URL-encoded; null when the key does not
// match its pattern.
const filledWith = (template: TicketUrlTemplate, key: string): string | null => {
  const parts = keyPartsOf(template, key);
  return (
    parts &&
    template.template
      .replace(TICKET_KEY_SLOT, encodeURIComponent(key))
      .replace(KEY_PART_SLOT, (_slot, index: string) => encodedPart(parts[Number(index)] ?? ''))
  );
};

// The address of a ticket on its tracker, outside the dashboard: the page of a ticket the API
// answered for its site (ticketUrlTemplate, built by the tracker's adapter), with the key — or the
// parts of it the template names — written in its slots. Without either, null: the caller shows the
// text without a link. A pull request's page is the API's to answer too (pullRequestUrl, built by the
// code host's adapter): the dashboard knows no vendor's paths.
export const ticketUrl = ({
  ticketUrlTemplate,
  key,
}: {
  ticketUrlTemplate: TicketUrlTemplate | null | undefined;
  key: string | null;
}): string | null => (ticketUrlTemplate && key ? filledWith(ticketUrlTemplate, key) : null);
