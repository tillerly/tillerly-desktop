import { STATUS } from '../../http/http.constants';
import { FakeRefusal } from '../../http/http.errors';

// What every domain's state does with its rows of views, by their id: one found — refused 404 with the
// API's code when it is not there —, one replaced, one removed.
export class RowsUtils {
  found<Row extends { id: string }>(rows: readonly Row[], id: string, code: string): Row {
    const row = rows.find((candidate) => candidate.id === id);
    if (row === undefined) throw new FakeRefusal(STATUS.notFound, code, `${id} not found`);
    return row;
  }

  // The rows with `row` in the place of the one of its id.
  replaced<Row extends { id: string }>(rows: readonly Row[], row: Row): Row[] {
    return rows.map((kept) => (kept.id === row.id ? row : kept));
  }

  // The rows without the one of `id`, refused 404 when it is not there.
  removed<Row extends { id: string }>(rows: readonly Row[], id: string, code: string): Row[] {
    this.found(rows, id, code);
    return rows.filter((kept) => kept.id !== id);
  }

  // The rows with `row` written whole in its place: the one of its id replaced, or the row added last.
  saved<Row extends { id: string }>(rows: readonly Row[], row: Row): Row[] {
    return rows.some((candidate) => candidate.id === row.id)
      ? this.replaced(rows, row)
      : rows.concat(row);
  }

  // A field of a patch: the value the body names, else the one kept.
  patched<Value>(next: Value | undefined, kept: Value): Value {
    return next === undefined ? kept : next;
  }
}
