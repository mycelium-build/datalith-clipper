import { describe, expect, it, vi } from "vite-plus/test"

import { resolveChests, type ChestsDeps } from "../../src/background/chests"
import type { ApiResult, Chest } from "../../src/lib/api"

const CHESTS: Chest[] = [
    { name: "Main", path: "/chests/main" },
    { name: "Work", path: "/chests/work" },
]

function deps(result: ApiResult<Chest[]>, cached: Chest[] = [], saved: Chest[][] = []): ChestsDeps {
    return {
        fetchChests: vi.fn(async () => result),
        loadCache: vi.fn(async () => cached),
        saveCache: vi.fn(async (chests: Chest[]) => {
            saved.push(chests)
        }),
    }
}

describe("resolveChests", () => {
    it("returns live chests and refreshes the cache", async () => {
        const saved: Chest[][] = []
        const response = await resolveChests(deps({ ok: true, data: CHESTS }, [], saved))
        expect(response).toEqual({ ok: true, chests: CHESTS })
        expect(saved).toEqual([CHESTS])
    })

    it("falls back to the cache when Datalith is unreachable", async () => {
        const response = await resolveChests(
            deps({ ok: false, error: "Datalith is unreachable", kind: "unreachable" }, CHESTS),
        )
        expect(response).toEqual({ ok: true, chests: CHESTS, stale: true })
    })

    it("reports the error when unreachable and nothing is cached", async () => {
        const response = await resolveChests(
            deps({ ok: false, error: "Datalith is unreachable", kind: "unreachable" }),
        )
        expect(response).toEqual({ ok: false, error: "Datalith is unreachable" })
    })

    it("never falls back to the cache for HTTP errors", async () => {
        const response = await resolveChests(
            deps({ ok: false, error: "401 Unauthorized", kind: "http" }, CHESTS),
        )
        expect(response).toEqual({ ok: false, error: "401 Unauthorized" })
    })
})
