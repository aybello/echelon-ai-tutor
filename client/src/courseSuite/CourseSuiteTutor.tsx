import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import AITutor from '@/components/AITutor';
import type { CourseSuiteDefinition } from '@shared/courseSuite';
import type { TutorHistoryMessage } from '@shared/tutorHistory';

export type SuiteTutorReference = { kind: 'practice'; id: string; selectedIndex: 0 | 1 | 2 | 3 | null } | { kind: 'review'; id: string; receipt: string };
export type SuiteTutorSend = (reference: SuiteTutorReference, messages: TutorHistoryMessage[], signal: AbortSignal) => Promise<{ reply: string }>;
type Binding = { course: CourseSuiteDefinition; owner: string; tutor: SuiteTutorSend };
const TutorContext = createContext<(Binding & { limited: boolean; markLimited: () => void }) | null>(null);
export function CourseSuiteTutorProvider({ binding, children }: { binding: Binding; children: ReactNode }) {
  const [limited, setLimited] = useState(false);
  return <TutorContext.Provider value={{ course: binding.course, owner: binding.owner, tutor: binding.tutor, limited, markLimited: () => setLimited(true) }}>{children}</TutorContext.Provider>;
}

/** Render only in a driver's confirmed practice or submitted review detail. */
export function CourseSuiteTutor({ reference }: { reference: SuiteTutorReference }) {
  const binding = useContext(TutorContext);
  if (!binding) throw new Error('Course suite: tutor transport is not bound');
  const { course, owner } = binding;
  const key = JSON.stringify([course.key, course.version, owner, reference.kind, reference.id, reference.kind === 'practice' ? reference.selectedIndex : null]);
  return <Launcher key={key} binding={binding} reference={reference} />;
}
function Launcher({ binding, reference }: { binding: NonNullable<React.ContextType<typeof TutorContext>>; reference: SuiteTutorReference }) {
  // A different submission of the same item also closes the old conversation.
  // The proof stays in this closure/state, never a React key, attribute or URL.
  const proof = reference.kind === 'review' ? reference.receipt : reference.id;
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const open = openedFor === proof;
  const { course } = binding;
  return <div className='machinist-tutor'>
    <button type='button' ref={trigger} className='machinist-button min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white' aria-expanded={open} onClick={() => setOpenedFor(proof)}>{course.locale === 'fr' ? 'Tuteur IA' : 'AI Tutor'}</button>
    {open && <AITutor question={null} history={[]} patternMode={false} userAnswer={null} examType={course.key}
      adapter={{ locale: course.locale, introduction: course.tutorIntroduction, allowanceReached: binding.limited, onAllowanceReached: binding.markLimited,
        send: ({ messages }, signal) => binding.tutor(reference, messages, signal) }}
      onClose={() => { setOpenedFor(null); trigger.current?.focus(); }} />}
  </div>;
}
