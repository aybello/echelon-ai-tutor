// DistributionMap.tsx — Unified Water Distribution System Diagram
// The drawing itself is shared by the four guide pages: see SnakeProcessMap.

import SnakeProcessMap from "@/components/SnakeProcessMap";
import { DIST_STEPS } from "@/lib/distributionData";

interface DistributionMapProps {
  onStepClick: (stepId: string) => void;
  activeStepId?: string;
}

const PIPE_LABELS: string[] = [
  "275–550 kPa\ntreated water",
  "Bulk flow\nto storage",
  "Gravity\npressure",
  "PRV-regulated\n140–700 kPa",
  "Street-level\ndelivery",
  "Backflow\nprotected",
];

export default function DistributionMap(props: DistributionMapProps) {
  return <SnakeProcessMap steps={DIST_STEPS} pipeLabels={PIPE_LABELS} outcome="Consumer tap" name="Distribution system map" {...props} />;
}
