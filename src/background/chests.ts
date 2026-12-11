import type { ApiResult, Chest } from "../lib/api"
import type { ChestsResponse } from "../shared/messages"

export interface ChestsDeps {
    fetchChests: () => Promise<ApiResult<Chest[]>>
    loadCache: () => Promise<Chest[]>
    saveCache: (chests: Chest[]) => Promise<void>
}

/**
 * Live chest listing with a last-known-good fallback:
 * when Datalith is unreachable,
 * the chests from the last successful sync keep the Panel usable
 * saving goes through the launch-and-retry pipeline.
 */
export async function resolveChests(deps: ChestsDeps): Promise<ChestsResponse> {
    const result = await deps.fetchChests()
    if (result.ok) {
        await deps.saveCache(result.data)
        return { ok: true, chests: result.data }
    }
    if (result.kind === "unreachable") {
        const cached = await deps.loadCache()
        if (cached.length > 0) return { ok: true, chests: cached, stale: true }
    }
    return { ok: false, error: result.error }
}
