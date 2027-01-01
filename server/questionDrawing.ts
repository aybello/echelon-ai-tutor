import { electrician309aDrawingFor } from "../shared/electrician309aDrawings";

/** The circuit drawing a practice question needs, if any. Only 309A has drawings. */
export const questionDrawing = (bankKey: string, questionNum: number) =>
  bankKey === "electrician-309a" ? electrician309aDrawingFor(questionNum) : undefined;
