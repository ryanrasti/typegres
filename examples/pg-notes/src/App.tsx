import { useCallback, useEffect, useState } from "react";
import type { NotesApi } from "./api";
import type { QueryHistoryEntry } from "./db";
import { doRpc, getApi, type NoteStub, type UserStub } from "./rpc";
import { SqlHighlight } from "./SqlHighlight";

type Note = { id: number; title: string; completed: boolean };
type User = { username: string };

const NoteRow = ({ note, onEdit, onRemove }: {
  note: Note;
  onEdit: (id: number, patch: Partial<Pick<Note, "title" | "completed">>) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
}) => {
  const [title, setTitle] = useState(note.title);
  useEffect(() => setTitle(note.title), [note.title]);

  return (
    <li className="note-row">
      <input
        aria-label={`Mark ${note.title} complete`}
        type="checkbox"
        checked={note.completed}
        onChange={(event) => void onEdit(note.id, { completed: event.target.checked })}
      />
      <input
        aria-label="Note title"
        className={note.completed ? "completed" : ""}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => {
          const next = title.trim();
          if (next && next !== note.title) void onEdit(note.id, { title: next });
          else setTitle(note.title);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <button className="danger" onClick={() => void onRemove(note.id)}>Delete</button>
    </li>
  );
};

export const App = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [history, setHistory] = useState<QueryHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const refreshHistory = useCallback(async () => {
    const api = await getApi();
    setHistory(await api.queryHistory());
  }, []);

  const currentUser = useCallback(async (): Promise<UserStub | null> => {
    if (!username) return null;
    const api = await getApi();
    return api.user(username);
  }, [username]);

  const loadNotes = useCallback(async () => {
    const user = await currentUser();
    if (!user) {
      setNotes([]);
      return;
    }
    const term = search.trim();
    const rows = await doRpc(user, (principal) => {
      let query = principal.notes();
      if (term) query = query.where(({ notes }) => notes.title.ilike(`%${term}%`));
      return query
        .select(({ notes }) => ({ id: notes.id, title: notes.title, completed: notes.completed }))
        .orderBy(({ notes }) => notes.id)
        .execute();
    });
    setNotes(rows);
    await refreshHistory();
  }, [currentUser, refreshHistory, search]);

  useEffect(() => {
    void (async () => {
      try {
        const api = await getApi();
        const rows = await doRpc(api, (root: NotesApi) =>
          root.users().select(({ users }) => ({ username: users.username })).orderBy(({ users }) => users.id).execute(),
        );
        setUsers(rows);
        setUsername(rows[0]?.username ?? "");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!username) return;
    const timer = window.setTimeout(() => {
      void loadNotes().catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadNotes, username]);

  const findNote = async (id: number): Promise<NoteStub | null> => {
    const user = await currentUser();
    if (!user) return null;
    return doRpc(user, (principal) => principal.notes().where(({ notes }) => notes.id.eq(id)).maybeOne());
  };

  const create = async () => {
    const title = newTitle.trim();
    const user = await currentUser();
    if (!title || !user) return;
    await doRpc(user, (principal) => principal.createNote(title).execute());
    setNewTitle("");
    await loadNotes();
  };

  const edit = async (id: number, patch: Partial<Pick<Note, "title" | "completed">>) => {
    const note = await findNote(id);
    if (!note) return;
    await doRpc(note, (owned) => owned.edit(patch).execute());
    await loadNotes();
  };

  const remove = async (id: number) => {
    const note = await findNote(id);
    if (!note) return;
    await doRpc(note, (owned) => owned.remove().execute());
    await loadNotes();
  };

  if (loading) return <main className="shell"><p className="status">Starting PGlite…</p></main>;
  if (error) return <main className="shell"><p className="error">{error}</p></main>;

  // Typegres wraps SELECT builders in parentheses, so skip any leading
  // whitespace and opening parens before classifying the statement.
  const isSelect = (entry: QueryHistoryEntry) => /^\s*\(*\s*select\b/i.test(entry.sql);
  const selects = history.filter(isSelect);
  const mutations = history.filter((entry) => !isSelect(entry));

  return (
    <main className="shell">
      <header>
        <div>
          <p className="eyebrow">Capability-oriented data access</p>
          <h1>Typegres Notes</h1>
          <p>Type-safe PostgreSQL queries authored in the browser and executed over RPC.</p>
        </div>
        <label className="user-picker">User
          <select value={username} onChange={(event) => setUsername(event.target.value)}>
            {users.map((user) => <option key={user.username}>{user.username}</option>)}
          </select>
        </label>
      </header>

      <section className="panel notes-panel">
        <div className="panel-heading">
          <div><h2>Notes</h2><p>{notes.length} matching {notes.length === 1 ? "note" : "notes"}</p></div>
          <input className="search" placeholder="Search notes…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {notes.length ? (
          <ul className="notes">{notes.map((note) => <NoteRow key={note.id} note={note} onEdit={edit} onRemove={remove} />)}</ul>
        ) : <p className="empty">No notes found.</p>}
        <form className="composer" onSubmit={(event) => { event.preventDefault(); void create(); }}>
          <input placeholder="Add a note…" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
          <button disabled={!newTitle.trim()}>Create</button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><h2>SQL query history</h2><p>The actual statements sent to PGlite</p></div></div>
        <div className="history-grid">
          <HistoryColumn title="Selects" entries={selects} />
          <HistoryColumn title="Mutations" entries={mutations} />
        </div>
      </section>
    </main>
  );
};

const HistoryColumn = ({ title, entries }: { title: string; entries: QueryHistoryEntry[] }) => (
  <div className="history-column">
    <h3>{title}</h3>
    {entries.length === 0 ? <p className="empty small">No queries yet</p> : entries.toReversed().map((entry, index) => (
      <article className="query" key={`${entry.timestamp}-${index}`}>
        <time>{new Date(entry.timestamp).toLocaleTimeString()}</time>
        <SqlHighlight sql={entry.sql} />
        {entry.params.length > 0 && <code>{JSON.stringify(entry.params)}</code>}
      </article>
    ))}
  </div>
);
