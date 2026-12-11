// A table of handlers, one per case of a union told apart by its `Key` (a scan's `outcome`, a body's
// `kind`, a result's `ended`): each handler takes its own case, narrowed, then what every case is given
// (`Context`), and answers `Answer`. The compiler holds it total over the cases.
export type CaseTable<
  Union extends Record<Key, PropertyKey>,
  Key extends keyof Union,
  Context,
  Answer,
> = {
  [Case in Union[Key]]: (value: Extract<Union, Record<Key, Case>>, context: Context) => Answer;
};
