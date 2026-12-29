// CollectionMap.tsx — Unified Wastewater Collection System Diagram
// The drawing itself is shared by the four guide pages: see SnakeProcessMap.

import SnakeProcessMap from "@/components/SnakeProcessMap";
import { COLL_STEPS } from "@/lib/collectionData";

interface CollectionMapProps {
  onStepClick: (stepId: string) => void;
  activeStepId?: string;
}

const PIPE_LABELS: string[] = [
  "Building\ndrain",
  "Min 2%\nslope",
  "Gravity\nflow",
  "Collected\nsewage",
  "Pumped\npressure",
  "Force main\ndischarge",
];

export default function CollectionMap(props: CollectionMapProps) {
  return <SnakeProcessMap steps={COLL_STEPS} pipeLabels={PIPE_LABELS} outcome="Wastewater treatment plant" name="Collection system map" {...props} />;
}
