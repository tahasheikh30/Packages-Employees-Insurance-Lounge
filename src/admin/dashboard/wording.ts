import type { Task, Waiting } from "./types";

export const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** A task for one status of a queue. `what` is written for one and for several. */
export function waitingTask(waiting: Waiting, status: string, what: [string, string], to: string): Task {
  const { count, oldest_days: oldest } = waiting[status];
  const since = oldest === null || oldest === 0 ? "Since today" : `${count === 1 ? "Waiting" : "The oldest has waited"} ${days(oldest)}`;
  return { count, what: count === 1 ? what[0] : what[1], detail: since, to };
}
