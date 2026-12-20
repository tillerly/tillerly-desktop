import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { ExternalLink } from './Link';

// `ExternalLink`: a web page or a mail opened in a new tab; an address no browser should open from
// here — `javascript:`, `data:`, an older row's —, and none at all, only the text.
describe('ExternalLink', () => {
  test.each([
    'https://acme.atlassian.net/browse/ACME-1',
    'http://127.0.0.1:4193/jira',
    'mailto:ada@acme.com',
  ])('Given %s, when it is shown, then it is a link opening it in a new tab', (href) => {
    const { container } = render(<ExternalLink href={href}>ACME-1</ExternalLink>);

    expect(container.querySelector('a')?.getAttribute('href')).toBe(href);
    expect(container.querySelector('a')?.getAttribute('target')).toBe('_blank');
  });

  test.each([
    'javascript:alert(document.cookie)//browse/ACME-1',
    'data:text/html,x',
    'JaVaScRiPt:x',
    null,
  ])('Given %s, when it is shown, then only its text is', (href) => {
    const { container } = render(<ExternalLink href={href}>ACME-1</ExternalLink>);

    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toBe('ACME-1');
  });
});
