/**
 * A minimal client for Marionette, Firefox's built-in automation protocol
 * (the one geckodriver uses). Enough to install the add-on, open its pages,
 * click, type, run scripts and take screenshots.
 */
import net from "node:net";

const ELEMENT_KEY = "element-6066-11e4-a52e-4f735466cecf";

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

export interface Marionette {
  send<T = unknown>(command: string, params?: Record<string, unknown>): Promise<T>;
  close(): void;
}

export async function connectMarionette(port = 2828, timeoutMs = 20_000): Promise<Marionette> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await open(port);
    } catch (error) {
      if (Date.now() > deadline) {
        throw new Error(`Marionette didn't start on port ${port}`, { cause: error });
      }
      await Bun.sleep(200);
    }
  }
}

function open(port: number): Promise<Marionette> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1");
    const pending = new Map<number, Pending>();
    let buffer = Buffer.alloc(0);
    let greeted = false;
    let nextId = 1;

    const client: Marionette = {
      send<T>(command: string, params: Record<string, unknown> = {}) {
        const id = nextId++;
        const body = Buffer.from(JSON.stringify([0, id, command, params]));
        socket.write(`${body.length}:`);
        socket.write(body);
        return new Promise<T>((res, rej) =>
          pending.set(id, { resolve: (value) => res(value as T), reject: rej }),
        );
      },
      close: () => socket.end(),
    };

    socket.on("error", reject);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, typeof chunk === "string" ? Buffer.from(chunk) : chunk]);
      // Messages are framed as `<byte length>:<json>`.
      for (;;) {
        const colon = buffer.indexOf(":");
        if (colon < 0) return;
        const length = Number(buffer.subarray(0, colon).toString());
        if (buffer.length < colon + 1 + length) return;
        const message: unknown = JSON.parse(
          buffer.subarray(colon + 1, colon + 1 + length).toString(),
        );
        buffer = buffer.subarray(colon + 1 + length);

        if (!greeted) {
          greeted = true; // The server says hello first.
          resolve(client);
          continue;
        }
        const [, id, error, result] = message as [
          number,
          number,
          { error: string; message: string } | null,
          unknown,
        ];
        const waiter = pending.get(id);
        pending.delete(id);
        if (error) waiter?.reject(new Error(`${error.error}: ${error.message}`));
        else waiter?.resolve(result);
      }
    });
  });
}

/** Element id from a FindElement response. */
export function elementId(found: { value: Record<string, string> }): string {
  const id = found.value[ELEMENT_KEY];
  if (!id) throw new Error("No element in response");
  return id;
}
