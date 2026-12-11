import { ORGANIZATION_PAGE, ORGANIZATIONS_PAGE, PROMPT_BLOCKS_PAGE } from '@/features/platform';
import { SIGN_IN_PAGE } from '@/features/sign-in';
import type { PageDescriptor } from '@/lib/pages/page';

// Every page of the control panel, once, in the order its header offers them: the router mounts each
// at its place under the panel's base, the header offers those that have an entry — Organizations,
// then Prompt blocks. The sign-in page is outside the frame: no one is known there yet.
export const PAGES: readonly PageDescriptor[] = [
  SIGN_IN_PAGE,
  ORGANIZATIONS_PAGE,
  ORGANIZATION_PAGE,
  PROMPT_BLOCKS_PAGE,
];
