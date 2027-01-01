import { Cog, Droplets, Zap, type LucideIcon } from "lucide-react";
import type { TradeId } from "@shared/trades";

export const TRADE_ICONS: Record<TradeId, LucideIcon> = { water: Droplets, electrician: Zap, machinist: Cog };
