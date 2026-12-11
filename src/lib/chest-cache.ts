import browser from "webextension-polyfill"

import type { Chest } from "./api"

const KEY = "chestCache"
const LEGACY_KEY = "vaultCache"

export async function saveChestCache(chests: Chest[]): Promise<void> {
    await browser.storage.local.set({ [KEY]: { chests, savedAt: Date.now() } })
}

export async function loadChestCache(): Promise<Chest[]> {
    const stored = (await browser.storage.local.get([KEY, LEGACY_KEY])) as {
        chestCache?: { chests?: Chest[] }
        vaultCache?: { vaults?: Chest[] }
    }
    // `vaultCache` is the key written before chests were named.
    const chests = stored.chestCache?.chests ?? stored.vaultCache?.vaults
    return Array.isArray(chests) ? chests : []
}
