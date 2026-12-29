/**
 * The requests Echelon may make when a practice session ends. They take turns,
 * one per finished session, so a learner is asked one thing at a time and not
 * three. The turn never depends on the score: everyone is offered the public
 * review in their turn, whatever their result.
 */
export const SESSION_PROMPTS = ["suggestion", "pulse", "review"] as const;
export type SessionPrompt = (typeof SESSION_PROMPTS)[number];

const TURN_KEY = "echelon_session_prompt_turn";

type TurnStorage = Pick<Storage, "getItem" | "setItem">;

/** Whose turn it is now. Calling this passes the turn to the next request. */
export function takeSessionPromptTurn(storage?: TurnStorage): SessionPrompt {
  let turn = 0;
  try {
    const store = storage ?? window.localStorage;
    const saved = Number(store.getItem(TURN_KEY));
    turn = Number.isInteger(saved) && saved >= 0 ? saved % SESSION_PROMPTS.length : 0;
    store.setItem(TURN_KEY, String((turn + 1) % SESSION_PROMPTS.length));
  } catch {
    // Storage is optional. Without it the first request is shown each time.
  }
  return SESSION_PROMPTS[turn];
}
