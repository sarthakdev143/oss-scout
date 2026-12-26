import { describe, expect, test } from "bun:test"
import { bestFreeOpencodeModel } from "../src/models/fallback.ts"

describe("bestFreeOpencodeModel", () => {
  test("picks the first free opencode model listed", () => {
    const out = ["anthropic/claude-sonnet-5-5", "opencode/claude-fable-5-2", "opencode/deepseek-v4.1-flash-free", "opencode/hy4-flash-free", "opencode/nemotron-3.5-lightning-free"].join("\n")
    expect(bestFreeOpencodeModel(out)).toBe("opencode/deepseek-v4.1-flash-free")
  })

  test("falls back to the first opencode model when nothing is free", () => {
    expect(bestFreeOpencodeModel("opencode/claude-fable-5-2\nopencode/muse-ember-1.0")).toBe("opencode/claude-fable-5-2")
  })

  test("returns null when opencode lists no models", () => {
    expect(bestFreeOpencodeModel("")).toBe(null)
  })
})

import { PRIMARY_MODEL, MODEL_FALLBACKS, fallbackChain } from "../src/models/fallback.ts"

describe("model chain", () => {
  test("primary is DeepSeek, fallbacks are Muse Ember then Qwen4/NVIDIA then Claude safety net", () => {
    expect(PRIMARY_MODEL).toBe("opencode/deepseek-v4.1-flash-free")
    expect([...MODEL_FALLBACKS]).toEqual([
      "opencode/muse-ember-1.1-free",
      "nvidia/qwen/qwen4-35b-a3b",
      "anthropic/claude-sonnet-5-5",
    ])
  })

  test("chain skips tried models, attempts curated fallbacks regardless of listing, then every free model", () => {
    const out = ["opencode/deepseek-v4.1-flash-free", "opencode/muse-ember-1.1-free", "opencode/hy4-flash-free"].join("\n")
    const ids = fallbackChain([PRIMARY_MODEL], out).map((r) => `${r.providerID}/${r.modelID}`)
    // Curated order preserved (Muse -> Qwen4 -> Claude safety net); unlisted free hy4 last.
    expect(ids).toEqual([
      "opencode/muse-ember-1.1-free",
      "nvidia/qwen/qwen4-35b-a3b",
      "anthropic/claude-sonnet-5-5",
      "opencode/hy4-flash-free",
    ])
  })

  test("claude safety net is attempted after the owner's three when listed", () => {
    const out = [
      "opencode/deepseek-v4.1-flash-free",
      "opencode/muse-ember-1.1-free",
      "nvidia/qwen/qwen4-35b-a3b",
      "anthropic/claude-sonnet-5-5",
    ].join("\n")
    const ids = fallbackChain([PRIMARY_MODEL], out).map((r) => `${r.providerID}/${r.modelID}`)
    expect(ids).toEqual(["opencode/muse-ember-1.1-free", "nvidia/qwen/qwen4-35b-a3b", "anthropic/claude-sonnet-5-5"])
  })
})
