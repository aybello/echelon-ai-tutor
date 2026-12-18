import { createContext, useMemo } from "react";
import { operatorInventory } from "@shared/operatorInventory";
import { trpc } from "@/lib/trpc";

export function useOperatorInventory() {
  const catalogue = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    staleTime: 60_000,
  });
  const products = catalogue.data?.products;
  return useMemo(() => operatorInventory(products), [products]);
}

// The landing page shares its query with both country panels and their finder.
export const FinderInventory = createContext(operatorInventory());
