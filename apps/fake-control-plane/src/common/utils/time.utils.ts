// The example's dates: an instant `ms` before another, as the contracts write a date (ISO 8601).
export class TimeUtils {
  isoBefore(start: Date, ms: number): string {
    return new Date(start.getTime() - ms).toISOString();
  }
}
