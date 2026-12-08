import { describe, expect, it, vi } from "vitest";
import { runHandsFree, type Phase, type Turns } from "./loop";
import { createVad, type VadState } from "./vad";

/** Play (level, duration) segments into a fresh detector; returns when it first decided, in ms. */
function play(segments: [number, number][]): { state: VadState; at: number } {
  const vad = createVad();
  let at = 0;
  let state: VadState = "waiting";
  for (const [level, ms] of segments) {
    for (let t = 0; t < ms; t += 50, at += 50) {
      state = vad(level, at);
      if (state === "done" || state === "silent") return { state, at };
    }
  }
  return { state, at };
}

const QUIET = 0.003;
const VOICE = 0.1;

describe("voice activity", () => {
  it("ends an utterance three seconds after the voice stops", () => {
    const r = play([[QUIET, 1000], [VOICE, 2000], [QUIET, 10_000]]);
    expect(r.state).toBe("done");
    expect(r.at).toBeGreaterThanOrEqual(5900);
    expect(r.at).toBeLessThan(6200);
  });

  it("waits through a short pause", () => {
    expect(play([[VOICE, 1000], [QUIET, 2000], [VOICE, 1000], [QUIET, 2000]]).state).toBe("speaking");
  });

  it("gives up when nobody speaks, and ignores a click", () => {
    expect(play([[QUIET, 11_000]])).toMatchObject({ state: "silent", at: 10_000 });
    expect(play([[QUIET, 1000], [VOICE, 100], [QUIET, 11_000]]).state).toBe("silent");
  });

  it("learns steady background noise and still hears speech over it", () => {
    expect(play([[0.04, 11_000]]).state).toBe("silent");
    expect(play([[0.04, 4000], [0.2, 1000], [0.04, 5000]]).state).toBe("done");
  });

  it("cuts off an endless speaker", () => {
    expect(play([...Array.from({ length: 40 }, () => [[VOICE, 900], [QUIET, 100]] as [number, number][]).flat()])).toMatchObject({ state: "done", at: 30_000 });
  });
});

function turns(over: Partial<Turns> = {}) {
  const abort = new AbortController();
  const phases: Phase[] = [];
  const t: Turns = {
    listen: async () => new Blob(["a"]),
    transcribe: async () => "hello",
    send: vi.fn(async () => "hi"),
    speak: vi.fn(async () => abort.abort()), // one full turn, then stop
    ...over,
  };
  return { t, abort, phases, run: () => runHandsFree(t, abort.signal, (p) => phases.push(p)) };
}

describe("hands-free loop", () => {
  it("listens, sends what was said and reads the reply", async () => {
    const { t, run, phases } = turns();
    expect(await run()).toBe("stopped");
    expect(t.send).toHaveBeenCalledWith("hello");
    expect(t.speak).toHaveBeenCalledWith("hi", expect.anything());
    expect(phases).toEqual(["listening", "transcribing", "thinking", "speaking"]);
  });

  it("switches itself off after repeated silence, sending nothing", async () => {
    const listen = vi.fn(async () => null);
    const { t, run } = turns({ listen });
    expect(await run()).toBe("quiet");
    expect(listen).toHaveBeenCalledTimes(3);
    expect(t.send).not.toHaveBeenCalled();
  });

  it("stops on failures", async () => {
    expect(await turns({ transcribe: async () => { throw new Error("502"); } }).run()).toBe("sttFailed");
    expect(await turns({ send: async () => null }).run()).toBe("chatFailed");
    expect(await turns({ transcribe: async () => { throw new Error("limit"); } }).run()).toBe("limit");
  });

  it("does not send what was heard after Stop", async () => {
    const h = turns();
    h.t.listen = async () => { h.abort.abort(); return new Blob(["a"]); };
    expect(await h.run()).toBe("stopped");
    expect(h.t.send).not.toHaveBeenCalled();
  });
});
