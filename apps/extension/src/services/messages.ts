import type {
  OpenSavedTabRequest,
  RestoreRequest,
  RestoreResult,
  SaveRequest,
  SaveResult,
} from "./tabs";

/**
 * Pages ask the background page to open and close tabs. The popup can close
 * at any moment (it does when tabs close), so the work must not run there.
 */
interface Requests {
  save: { request: SaveRequest; response: SaveResult };
  restore: { request: RestoreRequest; response: RestoreResult };
  "open-tab": { request: OpenSavedTabRequest; response: void };
  "open-manager": { request: { windowId?: number | undefined }; response: void };
}

export type MessageType = keyof Requests;

export type Message = {
  [Type in MessageType]: { type: Type } & Requests[Type]["request"];
}[MessageType];

export type ResponseOf<Type extends MessageType> = Requests[Type]["response"];

const MESSAGE_TYPES: ReadonlySet<string> = new Set<MessageType>([
  "save",
  "restore",
  "open-tab",
  "open-manager",
]);

export function send<Type extends MessageType>(
  type: Type,
  request: Requests[Type]["request"],
): Promise<ResponseOf<Type>> {
  return browser.runtime.sendMessage({ type, ...request });
}

export function isMessage(value: unknown): value is Message {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    MESSAGE_TYPES.has(value.type)
  );
}
