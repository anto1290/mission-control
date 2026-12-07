declare module 'node:sqlite' {
  export interface Statement {
    all(...params: unknown[]): unknown[];
    get(...params: unknown[]): unknown;
    run(...params: unknown[]): unknown;
  }
  export class DatabaseSync {
    constructor(path: string, opts?: Record<string, unknown>);
    query(sql: string, params?: unknown[]): { rows: unknown[] };
    prepare(sql: string): Statement;
    close(): void;
  }
}

