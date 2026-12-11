export interface Chest {
    name: string
    path: string
}

export interface SaveNoteRequest {
    chest: string
    name: string
    folder?: string
    properties: Record<string, string>
    content: string
}

export const SUPPORTED_API_VERSION = 1

export type ApiResult<T> =
    | { ok: true; data: T }
    | { ok: false; error: string; kind: "unreachable" | "http" | "incompatible" }

export class ClipperApi {
    private baseUrl: string
    private token: string
    private fetchImpl: typeof fetch

    constructor(baseUrl: string, token: string, fetchImpl: typeof fetch = fetch.bind(globalThis)) {
        this.baseUrl = baseUrl.replace(/\/+$/, "")
        this.token = token
        this.fetchImpl = fetchImpl
    }

    private async checkCompatibility(): Promise<ApiResult<null>> {
        const ping = await this.request<{ api_version?: unknown } | null>("GET", "/ping")
        if (!ping.ok) return ping
        const version = ping.data?.api_version
        if (version === SUPPORTED_API_VERSION) return { ok: true, data: null }
        const outdated =
            typeof version === "number" && version > SUPPORTED_API_VERSION
                ? "Datalith Clipper"
                : "Datalith"
        return {
            ok: false,
            error: `This Clipper requires Datalith API ${SUPPORTED_API_VERSION}. Update ${outdated}.`,
            kind: "incompatible",
        }
    }

    async chests(): Promise<ApiResult<Chest[]>> {
        const compatibility = await this.checkCompatibility()
        if (!compatibility.ok) return compatibility
        const listed = await this.send<Chest[]>("GET", "/api/chests")
        // Datalith releases from before chests were named only serve `/api/vaults`.
        if (listed.status === 404) return this.request<Chest[]>("GET", "/api/vaults")
        return listed.result
    }

    async saveNote(note: SaveNoteRequest): Promise<ApiResult<{ path: string }>> {
        const compatibility = await this.checkCompatibility()
        if (!compatibility.ok) return compatibility
        // `vault` is the field name Datalith releases from before chests were named require;
        // newer releases read `chest` and ignore it.
        return this.request("POST", "/api/notes", { ...note, vault: note.chest })
    }

    private async request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
        return (await this.send<T>(method, path, body)).result
    }

    private async send<T>(
        method: string,
        path: string,
        body?: unknown,
    ): Promise<{ result: ApiResult<T>; status?: number }> {
        const headers: Record<string, string> = {
            "Content-Type": "application/json",
        }
        if (this.token !== "") {
            headers.Authorization = `Bearer ${this.token}`
        }
        let response: Response
        try {
            response = await this.fetchImpl(`${this.baseUrl}${path}`, {
                method,
                headers,
                body: body === undefined ? undefined : JSON.stringify(body),
            })
        } catch {
            return { result: { ok: false, error: "Datalith is unreachable", kind: "unreachable" } }
        }
        if (!response.ok) {
            const detail = await response.json().catch(() => null)
            const message =
                detail && typeof detail === "object" && "error" in detail
                    ? String((detail as { error: unknown }).error)
                    : `${response.status} ${response.statusText}`
            return { result: { ok: false, error: message, kind: "http" }, status: response.status }
        }
        try {
            return { result: { ok: true, data: (await response.json()) as T } }
        } catch {
            return {
                result: { ok: false, error: "Malformed response from Datalith", kind: "http" },
            }
        }
    }
}
