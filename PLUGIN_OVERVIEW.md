Start typing in the BB composer. Press **Tab** to accept the suggested continuation or **Esc** to dismiss it. Suggestions follow the language of your draft.

After the agent replies, up to three follow-ups appear above the composer. **Click a suggestion to send it immediately**, or hover over it and click the pencil to add it to your draft for editing. On touchscreens the pencil stays visible. A green check marks the suggestion you sent.

Click the circular arrow beside the first card to refresh. Loading placeholders follow the previous text line by line to keep the panel steady. The first request shows three placeholders. Reduced motion turns off the shimmer and transitions.

In the expanded composer, use the text cursor button to toggle inline completion and the speech bubble to toggle follow-up cards. A slash means off. Both settings apply to all chats. You can also change them in **Settings → Plugins → Draft Complete**.

[Both features enabled](https://github.com/Ti-webdev/bb-plugin-draft-complete/blob/v0.3.1/screenshots/both.png) · [Cards only](https://github.com/Ti-webdev/bb-plugin-draft-complete/blob/v0.3.1/screenshots/cards.png) · [Refreshing](https://github.com/Ti-webdev/bb-plugin-draft-complete/blob/v0.3.1/screenshots/loading.png) · [Inline only](https://github.com/Ti-webdev/bb-plugin-draft-complete/blob/v0.3.1/screenshots/inline.png)

## Keyboard shortcuts

- **Alt + 1, 2 or 3** — send a suggestion.
- **Alt + Shift + 1, 2 or 3** — add it to your draft instead.
- **Alt + R** — refresh suggestions. On macOS, use Option for Alt.

## Setup and privacy

Install and sign in to the matching CLI on the BB host: Pi (`pi`), Codex (`codex`), Oh My Pi (`omp`), Grok (`grok`) or Antigravity (`agy`). The plugin uses the chat model by default. To pick separate models for cards and inline completion, turn off **Use current chat model** in **Settings → Plugins → Draft Complete**.

Suggestions make additional model requests and may incur charges. While you type, the selected provider can receive unsent text (last 800 characters by default) and recent conversation context (up to six messages, 1,500 characters for completion or 6,000 for cards). Adjust these limits in settings. Set recent messages to zero to exclude chat history and disable cards. Do not type secrets with completion enabled.
