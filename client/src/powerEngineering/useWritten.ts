import { useEffect, useRef, useState } from "react";
import { type Sketch } from "./SketchPad";
import type {
  WrittenHost,
  WrittenRequest,
  WrittenSnapshot,
} from "./writtenHost";
type Entry = WrittenSnapshot["entries"][number];
type Draft = { base: Entry; edit: Entry };
function same(a: Entry, b: Entry) {
  return (
    a.id === b.id &&
    a.typed === b.typed &&
    JSON.stringify(a.sketch) === JSON.stringify(b.sketch)
  );
}

export function useWritten(attemptId: string, host: WrittenHost) {
  const [snapshot, setSnapshot] = useState<WrittenSnapshot>();
  const [selected, pick] = useState("");
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [pending, setPending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const mounted = useRef(false);
  const due = useRef(Infinity);
  const wakeRequested = useRef(false);
  const [refresh, requestRefresh] = useState(false);
  const inFlight = useRef<WrittenRequest | undefined>(undefined);
  const local = useRef<Draft | undefined>(undefined);
  const state = snapshot?.state;
  const closed = !!state?.submission;
  const blocked = closed || seconds <= 0;
  const saving = inFlight.current?.type === "save";
  const entry = snapshot?.entries.find(e => e.id === selected);
  const shown = closed ? entry : (draft?.edit ?? entry);
  const locked = blocked || conflict || (pending && !saving);

  function replace(value: Draft | undefined) {
    local.current = value;
    setDraft(value);
  }
  function edit(patch: { typed: string } | { sketch: Sketch }) {
    if (!entry || !shown || locked) return;
    replace({
      base: local.current?.base ?? entry,
      edit: { ...shown, ...patch },
    });
  }
  function tick() {
    setSeconds(
      Math.max(0, Math.ceil((due.current - performance.now()) / 1000))
    );
  }
  async function send(action: WrittenRequest) {
    if (inFlight.current) {
      if (action.type === "resume") wakeRequested.current = true;
      return;
    }
    const sent = performance.now();
    let timeout: number | undefined;
    requestRefresh(false);
    inFlight.current = action;
    setPending(true);
    setError(false);
    try {
      const response = await Promise.race([
        host(action),
        new Promise<never>((_, reject) => {
          timeout = window.setTimeout(
            () => reject(Error("Request timed out")),
            12000
          );
        }),
      ]);
      if (!mounted.current) return;
      const next = response.snapshot;
      if (
        next.state.attemptId !== attemptId ||
        next.nowMs < next.state.updatedAtMs ||
        (next.nowMs >= next.state.deadlineMs && !next.state.submission) ||
        (state && next.state.revision < state.revision)
      )
        throw Error("Invalid snapshot");
      const current = local.current;
      const saved = current && next.entries.find(e => e.id === current.edit.id);
      if (current && !saved) throw Error("Missing entry");
      const active = next.state.work;
      const initial = active[active.length - 1]?.id ?? next.state.prompts[0].id;
      pick(id => id || initial);
      // Never credit transport time. Only a new host snapshot may finalize.
      // At the estimate's boundary ask again at most twice per second.
      due.current = Math.min(
        due.current,
        sent + (next.state.deadlineMs - next.nowMs)
      );
      tick();
      setSnapshot(next);
      setConflict(false);
      if (current && saved) {
        if (same(current.edit, saved)) replace(undefined);
        else if (!next.state.submission) {
          const ack =
            action.type === "save" &&
            !response.conflict &&
            same(saved, {
              id: action.id,
              typed: action.typed,
              sketch: action.sketch,
            });
          if (ack) replace({ base: saved, edit: current.edit });
          else if (!same(current.base, saved)) setConflict(true);
        }
      }
      if (response.conflict && !next.state.submission && !current)
        setConflict(true);
    } catch {
      if (mounted.current) setError(true);
    } finally {
      window.clearTimeout(timeout);
      inFlight.current = undefined;
      if (mounted.current && wakeRequested.current) requestRefresh(true);
      wakeRequested.current = false;
      if (mounted.current) setPending(false);
    }
  }
  function resume() {
    void send({ attemptId, type: "resume" });
  }
  function save() {
    if (state && local.current && !blocked && !conflict && !error) {
      void send({
        type: "save",
        attemptId,
        expectedRevision: state.revision,
        ...local.current.edit,
      });
    }
  }
  useEffect(() => {
    mounted.current = true;
    resume();
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!state || closed) return;
    const interval = window.setInterval(tick, 500);
    function wake() {
      tick();
      if (!document.hidden) resume();
    }
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, [state, closed]);
  useEffect(() => {
    if (closed || pending) return;
    if (refresh) {
      resume();
      return;
    }
    if (state && seconds === 0 && !error) {
      const check = window.setTimeout(resume, 500);
      return () => window.clearTimeout(check);
    }
  }, [state, closed, seconds, pending, error, refresh]);
  // Start one timer on the first edit. Later keystrokes update local.current
  // without postponing the save. Shorten the interval near the deadline.
  const dirty = !!draft;
  const urgent = seconds <= 3;
  useEffect(() => {
    if (!dirty || conflict || blocked || error || pending) return;
    const wait = window.setTimeout(save, urgent ? 80 : 600);
    return () => window.clearTimeout(wait);
  }, [dirty, urgent, conflict, blocked, error, pending, state]);
  useEffect(() => {
    if (!draft || closed) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft, closed]);
  function resolve(keep: boolean) {
    replace(
      keep && entry && draft ? { base: entry, edit: draft.edit } : undefined
    );
    setConflict(false);
  }
  return {
    snapshot,
    state,
    selected,
    pick,
    closed,
    seconds,
    error,
    pending,
    conflict,
    locked,
    entry,
    shown,
    edit,
    draft,
    send,
    resume,
    save,
    resolve,
  };
}
