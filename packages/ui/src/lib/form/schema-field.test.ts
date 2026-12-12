import { describe, expect, test } from 'vitest';
import { controlOf, describedByOf, frameOf } from './schema-field';

// What a field of a schema-checked form decides: what describes its control — its description and,
// while refused, its sentence —, and the frame it is drawn in.
describe('what describes a control', () => {
  test('Given a description and a refusal, when the control is described, then by both, the description first', () => {
    expect(describedByOf('f1', { described: true, refused: true })).toBe(
      'f1-description f1-refusal',
    );
  });

  test('Given one of them, when the control is described, then by that one alone', () => {
    expect(describedByOf('f1', { described: true, refused: false })).toBe('f1-description');
    expect(describedByOf('f1', { described: false, refused: true })).toBe('f1-refusal');
  });

  test('Given neither, when the control is described, then by nothing', () => {
    expect(describedByOf('f1', { described: false, refused: false })).toBeUndefined();
  });

  test('Given a refused field, when its control is made, then it carries its id, its name, the refusal and what describes it', () => {
    expect(controlOf('f1', 'term', { described: false, refused: true })).toEqual({
      id: 'f1',
      name: 'term',
      invalid: true,
      describedBy: 'f1-refusal',
    });
  });
});

describe('the frame of a field', () => {
  test('Given a label, a legend or neither, when the field is framed, then a label, a legend — over a label — or nothing', () => {
    expect(frameOf({ label: 'Term', legend: undefined })).toBe('label');
    expect(frameOf({ label: undefined, legend: 'Actors' })).toBe('legend');
    expect(frameOf({ label: 'Term', legend: 'Actors' })).toBe('legend');
    expect(frameOf({ label: undefined, legend: undefined })).toBe('bare');
  });
});
