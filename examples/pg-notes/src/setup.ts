import { sql } from "typegres";
import { clearQueryHistory, conn } from "./db";
import { Note, User } from "./api";

let ready: Promise<void> | undefined;

export const prepareApi = (): Promise<void> => {
  ready ??= (async () => {
    await conn.execute(sql`
      CREATE TABLE users (
        id serial PRIMARY KEY,
        username text NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await conn.execute(sql`
      CREATE TABLE notes (
        id serial PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title text NOT NULL,
        completed boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await conn.execute(sql`CREATE INDEX notes_user_id_idx ON notes(user_id)`);
    await conn.execute(sql`CREATE INDEX notes_title_idx ON notes USING gin (to_tsvector('simple', title))`);

    const [mrTypegres, mrsCapnWeb] = await User.insert(
      { username: "Mr. Typegres" },
      { username: "Mrs. Cap'n Web" },
    )
      .returning(({ users }) => ({ id: users.id }))
      .execute();

    await Note.insert(
      { user_id: mrTypegres!.id, title: "Build amazing type-safe queries" },
      { user_id: mrTypegres!.id, title: "Demonstrate RPC capabilities" },
      { user_id: mrsCapnWeb!.id, title: "Enable seamless browser-server communication" },
    ).execute();

    clearQueryHistory();
  })();
  return ready;
};
