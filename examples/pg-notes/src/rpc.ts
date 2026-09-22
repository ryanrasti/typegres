import {
  doRpc,
  newMessagePortRpcSession,
  toRpc,
  type RpcTarget,
  type ShimStub,
  type Stubbed,
} from "typegres/capnweb";
import { Note, NotesApi, User } from "./api";
import { prepareApi } from "./setup";

export type ApiStub = ShimStub<NotesApi>;
export type UserStub = Stubbed<User>;
export type NoteStub = Stubbed<Note>;

let client: Promise<ApiStub> | undefined;

export const getApi = (): Promise<ApiStub> => {
  client ??= (async () => {
    await prepareApi();
    const channel = new MessageChannel();
    newMessagePortRpcSession(channel.port1, toRpc(new NotesApi()) as RpcTarget);
    return newMessagePortRpcSession<NotesApi>(channel.port2) as unknown as ApiStub;
  })();
  return client;
};

export { doRpc };
