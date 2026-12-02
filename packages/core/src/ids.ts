/** Random, collision-safe id for groups and tabs. */
export function createId(): string {
  return crypto.randomUUID();
}
