import { Injectable } from '@nestjs/common';

// A run's cost as a person reads it: an amount in US dollars, as its harness reports it, written
// "$1.23" (D112).
//
// Claude Code reports the cost of a run in US dollars, and the dashboard shows them as they are (D112).
@Injectable()
export class MoneyUtils {
  // "$1.23": an amount as the last line of a run's log writes it.
  dollars(amount: number): string {
    return `$${amount.toFixed(2)}`;
  }
}
