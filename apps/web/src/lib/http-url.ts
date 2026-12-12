// Whether a text starts as an http or https URL: the one shape the dashboard turns into a link, so
// that a javascript: or data: URL written by an agent always stays text.
const HTTP_URL_START = /^https?:\/\//;

// Whether a text is an http or https URL, the one the dashboard makes a link of.
export const isHttpUrl = (text: string): boolean => HTTP_URL_START.test(text);
