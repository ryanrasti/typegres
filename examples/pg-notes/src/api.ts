import { expose } from "typegres";
import { Bool, Int4, Text, Timestamptz } from "typegres/postgres";
import { z } from "zod";
import { db, queryHistory } from "./db";

const zPatch = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  completed: z.boolean().optional(),
});

export class User extends db.Table("users") {
  @expose() id = Int4.column({ nonNull: true, generated: true });
  @expose() username = Text.column({ nonNull: true });
  @expose() created_at = Timestamptz.column({ nonNull: true, generated: true });

  @expose()
  notes() {
    return Note.from().where(({ notes }) => notes.user_id.eq(this.id));
  }

  @expose(z.string().trim().min(1).max(200))
  createNote(title: string) {
    return Note.insert({ user_id: this.id, title });
  }
}

export class Note extends db.Table("notes") {
  @expose() id = Int4.column({ nonNull: true, generated: true });
  @expose() user_id = Int4.column({ nonNull: true });
  @expose() title = Text.column({ nonNull: true });
  @expose() completed = Bool.column({ nonNull: true, generated: true });
  @expose() created_at = Timestamptz.column({ nonNull: true, generated: true });

  @expose(zPatch)
  edit(patch: z.infer<typeof zPatch>) {
    return Note.update()
      .where(({ notes }) => notes.id.eq(this.id).and(notes.user_id.eq(this.user_id)))
      .set(({ notes }) => ({
        title: patch.title ?? notes.title,
        completed: patch.completed ?? notes.completed,
      }));
  }

  @expose()
  remove() {
    return Note.delete().where(({ notes }) =>
      notes.id.eq(this.id).and(notes.user_id.eq(this.user_id)),
    );
  }
}

export class NotesApi {
  @expose()
  users() {
    return User.from();
  }

  @expose(z.string())
  user(username: string) {
    return User.from().where(({ users }) => users.username.eq(username)).maybeOne();
  }

  @expose()
  queryHistory() {
    return queryHistory();
  }
}
