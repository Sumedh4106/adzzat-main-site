import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import SEO from './SEO';

describe('SEO — JSON-LD escaping', () => {
  it('escapes </script> in JSON-LD so a data-sourced value cannot break out', () => {
    const malicious = '</script><script>window.__xss__=1</script>';
    render(
      <MemoryRouter>
        <SEO title="t" jsonLd={[{ '@type': 'BlogPosting', headline: malicious }]} />
      </MemoryRouter>,
    );
    const ld = document.querySelector('script[type="application/ld+json"]');
    expect(ld).not.toBeNull();
    // The raw closing tag must NOT appear; it must be unicode-escaped.
    expect(ld.innerHTML).not.toContain('</script>');
    expect(ld.innerHTML).toContain('\\u003c/script');
    // And the payload is still valid JSON that parses back to the original.
    expect(JSON.parse(ld.innerHTML).headline).toBe(malicious);
    expect(window.__xss__).toBeUndefined();
  });
});
