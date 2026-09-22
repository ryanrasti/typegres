import { typegres, type Driver, type QueryResult, type TransactionOptions } from "typegres";
import type { CompiledSql } from "typegres/sql-builder";
import { PgliteDriver } from "typegres/drivers/pglite";

export type QueryHistoryEntry = {
  sql: string;
  params: readonly unknown[];
  timestamp: number;
};

const history: QueryHistoryEntry[] = [];

const record = (query: CompiledSql) => {
  history.push({ sql: query.text, params: query.values, timestamp: Date.now() });
};

class HistoryDriver implements Driver {
  readonly dialect = "postgres" as const;

  constructor(private readonly inner: Driver) {}

  execute = async (query: CompiledSql): Promise<QueryResult> => {
    record(query);
    return this.inner.execute(query);
  };

  runInTransaction<T>(
    opts: TransactionOptions,
    callback: (execute: Driver["execute"]) => Promise<T>,
  ): Promise<T> {
    return this.inner.runInTransaction(opts, (execute) =>
      callback((query) => {
        record(query);
        return Promise.resolve(execute(query));
      }),
    );
  }

  close(): Promise<void> {
    return this.inner.close();
  }
}

export const db = typegres();
export const conn = db.connect(new HistoryDriver(await PgliteDriver.create()));

export const queryHistory = (): QueryHistoryEntry[] => history.slice();
export const clearQueryHistory = () => {
  history.length = 0;
};
