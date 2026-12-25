import type { OperatorInventory } from "@shared/operatorInventory";
import { useLocation } from "wouter";
import type { ReactNode } from "react";
import SiteNav from "@/components/SiteNav";

interface LandingNavProps {
  inventory?: OperatorInventory;
  isAuthenticated?: boolean;
  currentPath?: string;
  rightSlot?: ReactNode;
}

/** Marketing pages now share the same global navigation as the learning product. */
export default function LandingNav({ isAuthenticated, currentPath, rightSlot, inventory }: LandingNavProps) {
  const [location] = useLocation();
  return (
    <SiteNav
      currentPath={currentPath ?? location}
      inventory={inventory}
      variant="marketing"
      authenticatedOverride={isAuthenticated}
      rightSlot={rightSlot}
    />
  );
}
