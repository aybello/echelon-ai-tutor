/** One phrase in every locale the study screens support. */
export type StudyLocale = "en" | "fr";
export type Phrase = Record<StudyLocale, string>;
/** Each screen's catalogue is a plain map so the files can be edited independently. */
export type PhraseMap = Record<string, Phrase>;
