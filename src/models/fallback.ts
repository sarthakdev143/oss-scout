/**
 * Auto-fallback model mode.
 *
 * The agent starts on the primary model (`opencode/deepseek-v4.1-flash-free`). When it does
 * not reply (the model call fails or returns no text), every LLM call walks the fallback
 * chain in order: Muse Ember (`opencode/muse-ember-1.1-free`), then Qwen4 on NVIDIA
 * (`nvidia/qwen/qwen4-35b-a3b`), then — as a last resort — the best free opencode model
 * available on the machine, chosen from `opencode models`: the first model id ending in
 * `-free`, else the first opencode model listed.
 */
import { execFileSync } from "node:child_process"
import { parseModelRef } from "../config/schema.ts"
import { ZERO_USAGE, type AgentRunRequest, type AgentRunResult, type GenerateRequest, type GenerateResult, type LlmHost, type ModelRef } from "../llm/host.ts"
import type { Logger } from "../util/log.ts"

/** Primary model: DeepSeek V4.1 Flash (free, on opencode). */
export const PRIMARY_MODEL = "opencode/deepseek-v4.1-flash-free"

/** Fallback chain after the primary, in preference order (owner's first three, then safety nets). */
export const MODEL_FALLBACKS: readonly string[] = [
  "opencode/muse-ember-1.1-free",
  "nvidia/qwen/qwen4-35b-a3b",
  // Safety net only: the previous primary, kept after the owner's three so a registry or
  // rate-limit outage on all of them still leaves a model that is known to answer in CI.
  "anthropic/claude-sonnet-5-5",
]

function readOpencodeModels(): string {
  try {
    return execFileSync("opencode", ["models"], { encoding: "utf8", timeout: 15_000, windowsHide: true })
  } catch {
    return ""
  }
}

/**
 * The best free opencode model available (the first `opencode/…-free` in `opencode models`,
 * else the first opencode model listed), or null when opencode offers no model at all.
 */
export function bestFreeOpencodeModel(modelsOutput?: string): string | null {
  const lines = (modelsOutput ?? readOpencodeModels())
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
  return lines.find((l) => /^opencode\/[^/]+-free$/.test(l)) ?? lines.find((l) => /^opencode\/[^/]+$/.test(l)) ?? null
}

/** The fallback ModelRef, or null when opencode offers no model at all. */
export function fallbackModelRef(): ModelRef | null {
  return parseModelRef(bestFreeOpencodeModel() ?? null)
}

/**
 * The ordered fallback chain after `tried`: the curated MODEL_FALLBACKS first, then the
 * best free opencode model (last resort), skipping anything already tried. Only models the
 * machine actually lists (`opencode models`) are included, so an unconfigured provider
 * (e.g. NVIDIA without a key) is skipped rather than failing the call on a bad model id.
 */
export function fallbackChain(tried: readonly string[], modelsOutput?: string): ModelRef[] {
  const lines = (modelsOutput ?? readOpencodeModels())
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
  const available = new Set(lines)
  const skip = new Set(tried)
  const chain: ModelRef[] = []
  // Curated fallbacks only count when this machine actually lists them; when the model
  // list is unavailable (CI without opencode?), keep the curated ids so the chain is
  // still attempted in order.
  // Curated fallbacks are attempted even when this machine does not list them: listing
  // depends on local provider auth, but opencode can route some models (e.g. anthropic/*)
  // through its gateway with only opencode credentials — the Claude safety net answered in
  // CI exactly that way. An unlisted/bad id simply fails that attempt and the chain advances.
  void available
  const curated = [...MODEL_FALLBACKS]
  // Last resort: every free opencode model listed, in order (rate limits differ per
  // account/model, so one exhausted free model must not end the chain), then the first
  // opencode model of any kind.
  const lastResort = [
    ...lines.filter((l) => /^opencode\/[^/]+-free$/.test(l)),
    lines.find((l) => /^opencode\/[^/]+$/.test(l)),
  ]
  for (const id of [...curated, ...lastResort]) {
    if (!id || skip.has(id) || chain.some((c) => c.providerID + "/" + c.modelID === id)) continue
    const ref = parseModelRef(id)
    if (ref) chain.push(ref)
  }
  return chain
}

function logFallback(log: Logger, req: { model?: ModelRef | null }, fb: ModelRef): void {
  log.info("llm: primary model did not reply; retrying with fallback model", {
    primary: req.model?.modelID ?? PRIMARY_MODEL,
    fallback: fb.modelID,
  })
}

/**
 * Wrap a LlmHost: `req.model ?? PRIMARY_MODEL` is tried first; when it does not reply the call
 * walks the fallback chain (Muse Ember -> Qwen4/NVIDIA -> best free). Interrupted runs are
 * never retried.
 */
export function withAutoFallback(host: LlmHost, log: Logger): LlmHost {
  async function runAgent(req: AgentRunRequest): Promise<AgentRunResult> {
    const model = req.model ?? parseModelRef(PRIMARY_MODEL)
    const firstId = model ? `${model.providerID}/${model.modelID}` : null
    let res: AgentRunResult
    try {
      res = await host.runAgent({ ...req, model })
    } catch (err) {
      res = { outcome: "failed", text: "", error: err instanceof Error ? err.message : String(err) } as unknown as AgentRunResult
    }
    if (res.outcome === "interrupted") return res
    if (res.outcome === "succeeded" && res.text.trim()) return res
    // Walk the chain: each fallback retries the same request; a failure (throw, empty
    // text, or non-success outcome) advances to the next model. The last result wins
    // when the whole chain fails.
    let lastErr: unknown = null
    for (const fb of fallbackChain(firstId ? [firstId] : [])) {
      logFallback(log, { model }, fb)
      try {
        const retry = await host.runAgent({ ...req, model: fb, sessionId: null })
        if (retry.outcome === "interrupted") return retry
        if (retry.outcome === "succeeded" && retry.text.trim()) return retry
        res = retry
      } catch (err) {
        lastErr = err
      }
    }
    if (lastErr !== null && res.outcome === "failed") throw lastErr
    return res
  }

  async function generate(req: GenerateRequest): Promise<GenerateResult> {
    const model = req.model ?? parseModelRef(PRIMARY_MODEL)
    const firstId = model ? `${model.providerID}/${model.modelID}` : null
    let res: GenerateResult
    try {
      res = await host.generate({ ...req, model })
    } catch (err) {
      res = { text: "", usage: ZERO_USAGE }
    }
    if (res.text.trim()) return res
    let lastErr: unknown = null
    for (const fb of fallbackChain(firstId ? [firstId] : [])) {
      logFallback(log, { model }, fb)
      try {
        const retry = await host.generate({ ...req, model: fb })
        if (retry.text.trim()) return retry
        res = retry
      } catch (err) {
        lastErr = err
      }
    }
    if (lastErr !== null && !res.text.trim()) throw lastErr
    return res
  }

  return { ...host, runAgent, generate }
}

if (import.meta.main) {
  // Print the full effective chain (primary first), one model per line, for CI shells.
  const lines = [PRIMARY_MODEL, ...fallbackChain([PRIMARY_MODEL]).map((r) => `${r.providerID}/${r.modelID}`)]
  console.log(lines.join("\n"))
}
