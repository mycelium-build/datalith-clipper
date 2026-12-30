import DOMPurify from "dompurify"
import { marked } from "marked"

import { el, icon } from "../../lib/dom"
import { captureContext } from "../../lib/extract"
import { loadSettings } from "../../lib/settings"
import { readerStyleVars, resolveTheme, type ClipperSettings } from "../../lib/settings-schema"

import readerCss from "../../styles/reader.css"
import themesCss from "../../styles/themes.css"

const HOST_ID = "datalith-clipper-reader"

class Reader {
    private shadow: ShadowRoot
    private listeners = new AbortController()
    private previousFocus = deepActiveElement()

    private constructor(host: HTMLElement, settings: ClipperSettings, title: string, html: string) {
        this.shadow = host.shadowRoot as ShadowRoot
        const theme = resolveTheme(settings)
        const style = document.createElement("style")
        style.textContent = `${themesCss}\n${readerCss}`
        const root = el("div", {
            className: "reader-root",
            attributes: { tabindex: "-1" },
            dataset: { datalithTheme: theme.id },
        })
        const article = el("div", { className: "reader-article" })
        article.innerHTML = DOMPurify.sanitize(html)
        const scroll = el("div", { className: "reader-scroll", attributes: { tabindex: "-1" } }, [
            article,
        ])
        root.append(
            el("div", { className: "reader-header" }, [
                el("span", { className: "reader-title", text: title || "Reader" }),
                el(
                    "button",
                    {
                        className: "icon-button",
                        attributes: { type: "button", title: "Close reader" },
                        events: { click: () => Reader.close() },
                    },
                    [icon("close")],
                ),
            ]),
            scroll,
        )
        for (const [name, value] of Object.entries(readerStyleVars(settings))) {
            root.style.setProperty(name, value)
        }
        this.shadow.replaceChildren(style, root)
        this.shadow.addEventListener(
            "keydown",
            (event) => {
                if ((event as KeyboardEvent).key === "Escape") Reader.close()
            },
            { signal: this.listeners.signal },
        )
        // Escape only reaches the reader when it holds the focus.
        scroll.focus({ preventScroll: true })
    }

    static async toggle(): Promise<void> {
        if (Reader.current) {
            Reader.close()
            return
        }
        const settings = await loadSettings()
        const url = location.href
        const context = captureContext(document, url)
        const html = marked.parse(context.content, { async: false })
        const host = ensureHost()
        if (Reader.current) {
            host.dataset.readerOpen = "true"
            return
        }
        host.dataset.readerOpen = "true"
        Reader.current = new Reader(host, settings, context.title, html)
    }

    static current: Reader | null = null

    static close(): void {
        Reader.current?.destroy()
        Reader.current = null
    }

    destroy(): void {
        const hadFocus = this.shadow.activeElement !== null
        this.listeners.abort()
        ;(this.shadow.host as HTMLElement).dataset.readerOpen = "false"
        this.shadow.replaceChildren()
        if (hadFocus && this.previousFocus instanceof HTMLElement) {
            this.previousFocus.focus({ preventScroll: true })
        }
    }
}

/** The focused element, looked up through open shadow roots such as the clipper panel. */
function deepActiveElement(): Element | null {
    let active = document.activeElement
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
    return active
}

function ensureHost(): HTMLElement {
    let host = document.getElementById(HOST_ID)
    if (!host) {
        host = document.createElement("div")
        host.id = HOST_ID
        document.documentElement.appendChild(host)
        host.attachShadow({ mode: "open" })
    }
    return host
}

export function toggleReader(): void {
    Reader.toggle().catch(() => {
        // Reader failures are non-fatal
    })
}
