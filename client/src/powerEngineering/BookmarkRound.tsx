import { useState, type ReactNode } from "react";
import { practiceKeys } from "./practiceTopics";
import { bookmarkFilter, bookmarkSession } from "./bookmarkSession";
type Input = Parameters<typeof bookmarkSession>;
type Props = {
  scope: Input[0];
  practice: Input[1];
  ids: Input[2];
  session: Input[3];
  children: (session: Input[3]) => ReactNode;
};

export function BookmarkRound(props: Props) {
  const slot =
    practiceKeys(props.scope).saved +
    ":bookmark-position:" +
    bookmarkFilter(props.session);
  return <Round key={slot} slot={slot} {...props} />;
}

function Round({
  scope,
  practice,
  ids,
  session,
  children,
  slot,
}: Props & { slot: string }) {
  const [position, update] = useState(() => {
    try {
      return { id: sessionStorage.getItem(slot) ?? "", temporary: false };
    } catch {
      return { id: "", temporary: true };
    }
  });
  const round = bookmarkSession(scope, practice, ids, session, {
    id: position.id,
    save(id) {
      // The shared standard round advances from the next render's pid.
      // Preserve movement even when the tab cannot persist a checkpoint.
      try {
        sessionStorage.setItem(slot, id);
        update({ id, temporary: false });
        return true;
      } catch {
        try {
          sessionStorage.removeItem(slot);
        } catch {
          // Storage may be completely disabled.
        }
        update({ id, temporary: true });
        return false;
      }
    },
  });
  return (
    <>
      {position.temporary && (
        <p role="alert">
          You can keep practising. Your place in saved practice may be lost if
          you refresh.
        </p>
      )}
      {children(round)}
    </>
  );
}
