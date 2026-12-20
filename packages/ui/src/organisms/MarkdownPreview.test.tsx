import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { MarkdownPreview } from './MarkdownPreview';

// A Markdown text rendered for reading (D168): HTML reads as text and makes no element, an image is
// its words and its address and is never loaded, GitHub's tables and headings are made, a
// javascript: link loses its address, and a link to no whole URL is its words alone.

const imageLabel = (alt: string, url: string) => `image ${alt} at ${url}`;

describe('MarkdownPreview', () => {
  test('Given HTML in the text, when it is rendered, then the tags read as text and no element of them is made', () => {
    const { container } = render(
      <MarkdownPreview
        text={'Say <error> then <script>alert(1)</script> and <img src=x onerror=alert(1)>.'}
        imageLabel={imageLabel}
      />,
    );

    screen.getByText(/Say <error> then <script>alert\(1\)<\/script>/);
    expect(container.querySelector('script, img, error')).toBeNull();
  });

  test('Given an image, when it is rendered, then it is its words and its address, never loaded', () => {
    const { container } = render(
      <MarkdownPreview text="![a chart](https://example.test/chart.png)" imageLabel={imageLabel} />,
    );

    screen.getByText('image a chart at https://example.test/chart.png');
    expect(container.querySelector('img')).toBeNull();
  });

  test('Given GitHub’s Markdown, when it is rendered, then a table and a heading are made', () => {
    render(
      <MarkdownPreview
        text={'## Title\n\n| a | b |\n| - | - |\n| 1 | 2 |\n'}
        imageLabel={imageLabel}
      />,
    );

    screen.getByRole('heading', { name: 'Title', level: 2 });
    screen.getByRole('table');
  });

  test('Given a javascript: link, when it is rendered, then its address is dropped', () => {
    render(<MarkdownPreview text="[click](javascript:alert(1))" imageLabel={imageLabel} />);

    expect(screen.getByText('click').getAttribute('href') ?? '').not.toContain('javascript');
  });

  test('Given a link to a whole URL and one to a placeholder, when they are rendered, then the first is a link, the second its words alone, never a page of the dashboard', () => {
    render(
      <MarkdownPreview
        text={
          '[the runbook](https://example.test/runbook) and [View Trace](<link to the trace or the error in the logs>)'
        }
        imageLabel={imageLabel}
      />,
    );

    expect(screen.getByRole('link', { name: 'the runbook' }).getAttribute('href')).toBe(
      'https://example.test/runbook',
    );
    screen.getByText('View Trace');
    expect(screen.queryByRole('link', { name: 'View Trace' })).toBeNull();
  });
});
