import { invokeTutorLLM } from "../tutorLLM";
import { OutboundError } from "../_core/outboundHttp";

/**
 * AI Tutor health probe.
 *
 * The tutor went dark in production and the first signal was a customer
 * review, not an alert. This probe exercises the same code path a learner
 * uses, so an outage is detected by the system rather than reported by a
 * paying customer.
 *
 * It sends one tiny prompt. It does not touch learner data, entitlements, or
 * question banks.
 */
export type TutorHealthResult = {
  ok: boolean;
  model: string | null;
  latencyMs: number;
  /** True when the primary provider failed and the fallback answered. */
  usedFallback: boolean;
  error: string | null;
};

const PROBE_PROMPT = "Reply with the single word: ready";

// Only fixed labels and a validated status may reach the scheduler log and owner alert.
const OUTBOUND_LABELS = new Map<OutboundError["kind"], string>([
  ["timeout", "Tutor provider timed out"],
  ["cancelled", "Tutor provider request cancelled"],
  ["network", "Tutor provider network failure"],
  ["too_large", "Tutor provider response too large"],
  ["http", "Tutor provider HTTP failure"],
  ["invalid_json", "Tutor provider returned invalid JSON"],
]);

function failureLabel(error: unknown): string {
  if (!(error instanceof OutboundError)) return "Unknown tutor failure";
  const { kind, status } = error;
  const label = OUTBOUND_LABELS.get(kind) ?? "Tutor provider failure";
  return typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599
    ? `${label} (${status})`
    : label;
}

export async function checkTutorHealth(): Promise<TutorHealthResult> {
  const started = Date.now();
  try {
    const response = await invokeTutorLLM({
      messages: [
        { role: "system", content: "You are a health probe. Answer in one word." },
        { role: "user", content: PROBE_PROMPT },
      ],
      maxTokens: 16,
    });

    const reply = String(response?.choices?.[0]?.message?.content ?? "").trim();
    const model = response?.model ?? null;

    if (!reply) {
      return {
        ok: false,
        model,
        latencyMs: Date.now() - started,
        usedFallback: false,
        error: "Tutor provider returned an empty answer",
      };
    }

    return {
      ok: true,
      model,
      latencyMs: Date.now() - started,
      // Read the provider tag, never the model name. The primary provider
      // routes requests to whichever model it chooses and returns that
      // model's name, so a model-name check reports false outages.
      usedFallback: response?.servedBy === "fallback",
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      model: null,
      latencyMs: Date.now() - started,
      usedFallback: false,
      error: failureLabel(error),
    };
  }
}
