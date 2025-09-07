import { DatabaseSync } from "node:sqlite";

export function createDb(path: string): DatabaseSync {
    const db = new DatabaseSync(path);

    return db;
}
