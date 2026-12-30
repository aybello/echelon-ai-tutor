// WastewaterMap.tsx — Unified Wastewater Treatment Process Diagram
// The drawing itself is shared by the four guide pages: see SnakeProcessMap.

import SnakeProcessMap from "@/components/SnakeProcessMap";
import { WW_STEPS } from "@/lib/wastewaterData";

interface WastewaterMapProps {
  onStepClick: (stepId: string) => void;
  activeStepId?: string;
}

const PIPE_LABELS: string[] = [
  "Raw sewage\n200–300 mg/L",
  "Primary\neffluent",
  "Activated\nsludge mix",
  "Secondary\neffluent",
  "Disinfected\neffluent",
  "<10 mg/L\nBOD",
];

export default function WastewaterMap(props: WastewaterMapProps) {
  return <SnakeProcessMap steps={WW_STEPS} pipeLabels={PIPE_LABELS} outcome="Treated effluent discharged" name="Wastewater process map" {...props} />;
}
