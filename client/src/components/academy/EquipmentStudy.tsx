import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Box, Layers, Pause, Play, X } from "lucide-react";
import { findEquipment, type EquipmentView } from "@shared/equipmentRegistry";
import { supportsWebGL2 } from "@/lib/webglSupport";
import ErrorBoundary from "@/components/ErrorBoundary";
import EquipmentDiagram from "@/components/EquipmentDiagram";
import "./EquipmentStudy.css";

const Stage = lazy(() => import("@/components/EquipmentThreeStage"));

export function EquipmentStudy({
  slug,
  focus,
  task,
}: {
  slug: string;
  focus?: string;
  task?: string;
}) {
  const equipment = findEquipment(slug);
  const [available, setAvailable] = useState(supportsWebGL2);
  const [three, setThree] = useState(available);
  const [view, setView] = useState<EquipmentView>("cutaway");
  const [flowing, setFlowing] = useState(true);
  const [partId, setPart] = useState(focus);
  const fallback = useCallback(() => {
    setAvailable(false);
    setThree(false);
  }, []);
  if (!equipment) return null;
  const part =
    equipment.parts.find(item => item.id === partId) ?? equipment.parts[0];

  return (
    <section className="academy-inspector" aria-label={equipment.shortTitle}>
      <h3>{equipment.shortTitle}</h3>
      {task && <p>{task}</p>}
      <div className="academy-tools">
        {available ? (
          <>
            <button
              type="button"
              aria-pressed={three && view === "cutaway"}
              onClick={() => {
                setView("cutaway");
                setThree(true);
              }}
            >
              <Box size={16} />
              3D cutaway
            </button>
            <button
              type="button"
              aria-pressed={three && view === "exploded"}
              onClick={() => {
                setView("exploded");
                setThree(true);
              }}
            >
              Exploded
            </button>
          </>
        ) : (
          <span>Interactive diagram · 3D unavailable on this device</span>
        )}
        {available && (
          <button
            type="button"
            aria-pressed={!three}
            onClick={() => setThree(false)}
          >
            <Layers size={16} />
            Diagram
          </button>
        )}
        {three && view !== "exploded" && (
          <button
            className="academy-flow"
            type="button"
            onClick={() => setFlowing(!flowing)}
          >
            {flowing ? (
              <>
                <Pause size={15} /> Pause flow
              </>
            ) : (
              <>
                <Play size={15} /> Show flow
              </>
            )}
          </button>
        )}
      </div>
      {three ? (
        <ErrorBoundary
          onError={fallback}
          fallback={<p>Opening the diagram…</p>}
        >
          <Suspense fallback={<p role="status">Preparing the model…</p>}>
            <Stage
              equipment={equipment}
              view={view}
              activePart={part.id}
              flowing={flowing}
              onSelectPart={setPart}
              onUnavailable={fallback}
            />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <EquipmentDiagram
          equipment={equipment}
          activePart={part.id}
          onSelectPart={setPart}
        />
      )}
      <div className="academy-tools" role="group" aria-label="Equipment parts">
        {equipment.parts.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === part.id}
            onClick={() => setPart(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="academy-observation" aria-live="polite">
        <strong>{part.label}</strong>
        <p>{part.function}</p>
        <p>{part.operatorLens}</p>
      </div>
    </section>
  );
}

function InspectorDialog({ slug, close }: { slug: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      className="academy-popup"
      aria-labelledby={title}
      ref={ref}
      onCancel={close}
    >
      <div>
        <strong id={title}>Equipment lab</strong>
        <button type="button" onClick={close} aria-label="Close equipment lab">
          <X size={20} />
        </button>
      </div>
      <EquipmentStudy slug={slug} />
    </dialog>
  );
}

export function InspectButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const item = findEquipment(slug);
  if (!item) return null;
  return (
    <>
      <button
        type="button"
        className="academy-open-model"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Box size={18} />
        Inspect {item.shortTitle.toLowerCase()}
      </button>
      {open && <InspectorDialog slug={slug} close={() => setOpen(false)} />}
    </>
  );
}
