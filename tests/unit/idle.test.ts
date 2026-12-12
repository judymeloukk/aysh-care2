// Unit test for idle mode (server/idle.ts): the job queue stops and the database pool closes after the quiet period,
// open live connections keep the site awake, and the next request starts the queue again.
import { EventEmitter } from "node:events";
import type { Server as HttpServer } from "node:http";
import type { Server as SocketServer } from "socket.io";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
vi.mock("../../server/config", () => ({ config: { idleSleepMinutes: 5 } }));
vi.mock("../../server/jobs/queue", () => ({
  startJobs: vi.fn(async () => void calls.push("startJobs")),
  stopJobs: vi.fn(async () => void calls.push("stopJobs")),
}));
vi.mock("../../server/db", () => ({ disconnect: vi.fn(async () => void calls.push("disconnect")) }));

const { watchIdle } = await import("../../server/idle");

function fakeServers(clients = 0) {
  const server = new EventEmitter() as unknown as HttpServer;
  const io = { engine: { clientsCount: clients } } as unknown as SocketServer;
  return { server, io };
}

describe("idle mode for sleeping hosts (Railway App Sleeping)", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("stops the job queue and closes the database pool after the quiet period, and wakes on the next request", async () => {
    const { server, io } = fakeServers();
    watchIdle(server, io);

    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(calls).toEqual([]);

    await vi.advanceTimersByTimeAsync(90_000);
    expect(calls).toEqual(["stopJobs", "disconnect"]);

    server.emit("request");
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual(["stopJobs", "disconnect", "startJobs"]);
  });

  it("stays awake while a live (Socket.IO) connection is open", async () => {
    const { server, io } = fakeServers(1);
    watchIdle(server, io);
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    expect(calls).toEqual([]);
  });
});
