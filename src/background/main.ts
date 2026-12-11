import browser from "webextension-polyfill"

import { ClipperApi, type SaveNoteRequest } from "../lib/api"
import { loadChestCache, saveChestCache } from "../lib/chest-cache"
import type { InterpreterResponse } from "../lib/interpreter"
import { loadSettings } from "../lib/settings"
import { isCommandMessage, type SaveResponse, type ChestsResponse } from "../shared/messages"
import { resolveChests } from "./chests"
import { completeWithSettings } from "./interpreter"
import { saveWithRetry } from "./save-pipeline"

async function sendToActiveTab(message: { type: string }): Promise<void> {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (tab?.id === undefined) return
    try {
        await browser.tabs.sendMessage(tab.id, message)
    } catch {
        // No content script on this page (chrome://, store pages, …) — nothing to do.
    }
}

async function api(): Promise<ClipperApi> {
    const settings = await loadSettings()
    return new ClipperApi(settings.connection.baseUrl, settings.connection.token)
}

async function handleGetChests(): Promise<ChestsResponse> {
    return resolveChests({
        fetchChests: async () => (await api()).chests(),
        loadCache: loadChestCache,
        saveCache: saveChestCache,
    })
}

async function handleSaveClip(note: SaveNoteRequest): Promise<SaveResponse> {
    const settings = await loadSettings()
    const client = new ClipperApi(settings.connection.baseUrl, settings.connection.token)
    return saveWithRetry(note, {
        saveNote: (request) => client.saveNote(request),
        launch: async () => {
            await browser.tabs.create({ url: "datalith://launch", active: false })
        },
        openNote: async (savedNote, path) => {
            const chest = encodeURIComponent(savedNote.chest)
            await browser.tabs.create({
                // `vault` keeps the link working in Datalith releases from before chests were named.
                url: `datalith://open?chest=${chest}&vault=${chest}&path=${encodeURIComponent(path)}`,
                active: true,
            })
        },
        shouldOpenNote: !settings.behavior.saveWithoutOpening,
    })
}

browser.action.onClicked.addListener((tab) => {
    if (tab.id !== undefined) {
        browser.tabs.sendMessage(tab.id, { type: "toggle-panel" }).catch(() => {
            // No content script on this page.
        })
    }
})

browser.commands.onCommand.addListener((command) => {
    if (command === "toggle-highlighter") {
        void sendToActiveTab({ type: "toggle-highlighter" })
    } else if (command === "open-clipper") {
        void sendToActiveTab({ type: "toggle-panel" })
    } else if (command === "toggle-reader") {
        void sendToActiveTab({ type: "toggle-reader" })
    }
})

browser.runtime.onMessage.addListener((message: unknown) => {
    if (typeof message !== "object" || message === null) return undefined
    const type = (message as Record<string, unknown>).type
    if (type === "open-settings") {
        void browser.runtime.openOptionsPage()
        return undefined
    }
    if (type === "get-chests") {
        return handleGetChests()
    }
    if (type === "save-clip") {
        const note = (message as { note?: SaveNoteRequest }).note
        return note
            ? handleSaveClip(note)
            : Promise.resolve({ ok: false, error: "Malformed save request" })
    }
    if (type === "interpreter-complete") {
        const request = message as { context?: unknown; prompt?: unknown }
        if (typeof request.prompt !== "string") {
            return Promise.resolve<InterpreterResponse>({
                ok: false,
                error: "Malformed interpreter request",
            })
        }
        const context = typeof request.context === "string" ? request.context : ""
        return completeWithSettings(context, request.prompt)
    }
    if (isCommandMessage(message)) {
        // Commands from other extension contexts (options page shortcuts).
        return undefined
    }
    return undefined
})
