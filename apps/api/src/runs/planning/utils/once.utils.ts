import { Injectable } from '@nestjs/common';

// A read made at most once, and only when it is first asked for: the facts of a run's preparation,
// which the rows of its table read in their order, each as many times as they need.
@Injectable()
export class OnceUtils {
  of<T>(read: () => Promise<T>): () => Promise<T> {
    let value: Promise<T> | null = null;
    return () => (value ??= read());
  }
}
