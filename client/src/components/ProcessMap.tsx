// ProcessMap.tsx — Unified Drinking Water Treatment Process Diagram
// The drawing itself is shared by the four guide pages: see SnakeProcessMap.

import SnakeProcessMap from "@/components/SnakeProcessMap";
import { STEPS } from "@/lib/processData";

interface ProcessMapProps {
  onStepClick: (stepId: string) => void;
  activeStepId?: string;
}

const PIPE_LABELS: string[] = [
  "Raw water\n5–500 NTU",
  "Destabilised\nparticles",
  "Floc\nforming",
  "Clarified\n1–10 NTU",
  "Filtered\n<0.3 NTU",
  "Disinfected\nCl₂ residual",
];

export default function ProcessMap(props: ProcessMapProps) {
  return <SnakeProcessMap steps={STEPS} pipeLabels={PIPE_LABELS} outcome="Safe drinking water" name="Process map" {...props} />;
}
