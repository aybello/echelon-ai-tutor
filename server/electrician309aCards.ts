/** Written 309A flashcards. Sent only by flashcard.getWrittenCards, after its access check. */
import { z } from "zod";
import { ELECTRICIAN_309A_TASKS } from "../shared/electrician309aBlueprint";
import { ELECTRICIAN_309A_RELEASE, electrician309aPrivateSource } from "./electrician309aPrivate";

const MODULE_BY_TASK = new Map(ELECTRICIAN_309A_TASKS.map(task => [task.code, task.module]));
const side = z.string().max(1000).refine(value => value.trim().length > 0, "blank card side");
const cardSchema = z.object({
  // Text IDs, so a card marked known in the retired deck (a plain number) never matches one.
  id: z.string().regex(/^309A-F-\d{3}$/),
  module: z.string(),
  task: z.string(),
  front: side,
  back: side,
}).strict().refine(card => MODULE_BY_TASK.get(card.task) === card.module, "module does not match the task");
export type Electrician309aCard = z.infer<typeof cardSchema>;

export function parseElectrician309aCards(source: unknown): Electrician309aCard[] {
  const parsed = z.array(cardSchema).min(1).safeParse(source);
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0];
    throw new Error(`${path.join(".") || "file"}: ${message}`);
  }
  if (new Set(parsed.data.map(card => card.id)).size !== parsed.data.length) throw new Error("repeated card id");
  return parsed.data;
}

/** The size of the deck in this release, known without reading the cards. */
export const ELECTRICIAN_309A_CARD_COUNT = ELECTRICIAN_309A_RELEASE.cards.count;

/** The validated deck, or null while the stored rows are missing, wrong or unreadable. */
export const electrician309aCards = electrician309aPrivateSource("cards", parseElectrician309aCards);
