import type { OperatorInventory } from "@shared/operatorInventory";
import { wastewaterPaths, wastewaterProductKey, wastewaterStreams, type WastewaterStream } from "@shared/wastewaterPaths";

// Only the live server response can advertise a pass. Course access is
// independently checked even if new sales pause after a purchase.
export function listedWastewater(inventory: OperatorInventory, stream: WastewaterStream) {
  return inventory.live && Boolean(inventory.countFor(wastewaterProductKey(stream)));
}

export function listedEdition(inventory: OperatorInventory, state?: string, track?: string) {
  return wastewaterPaths.find(path => path.code === state && "wastewater-" + path.stream === track
    && listedWastewater(inventory, path.stream));
}

export function listedStreams(inventory: OperatorInventory, state?: string, track?: string) {
  return wastewaterStreams.filter(stream => (!track || "wastewater-" + stream === track)
    && (!state || wastewaterPaths.some(path => path.code === state && path.stream === stream))
    && listedWastewater(inventory, stream));
}
