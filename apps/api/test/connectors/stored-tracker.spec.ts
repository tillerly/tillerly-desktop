import { describe, expect, test } from 'vitest';
import { storedTrackerSchema } from '../../src/connectors/trackers/trackers.validators';

// `storedTrackerSchema`: a tracker as a column stores it — a kind read as it is, none as none, and a
// value the code no longer reads as no tracker, never a refusal.
describe('storedTrackerSchema', () => {
  test('Given a kind, none, and a value no kind reads, when parsed, then the kind, none and none', () => {
    expect(storedTrackerSchema.parse('jira')).toBe('jira');
    expect(storedTrackerSchema.parse(null)).toBeNull();
    expect(storedTrackerSchema.parse('Not A Kind!')).toBeNull();
  });
});
