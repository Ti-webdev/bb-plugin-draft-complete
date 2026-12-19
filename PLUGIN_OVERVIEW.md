# Draft Complete

Start typing in the BB composer. Press **Tab** to accept the suggested continuation or **Esc** to dismiss it. Suggestions follow the language of your draft.

After the agent replies, up to three follow-ups appear above the composer. **Click a suggestion to send it immediately**, or use the pencil to add it to your draft for editing. A green check marks the suggestion you sent.

The previews show two states of the wave above the cards:

- **Refreshing suggestions:** The wave brightens while new suggestions are generated. The previous cards stay visible. Click the circular arrow to refresh manually.
- **Waiting for the agent:** The wave fades while the agent works. Suggestions refresh automatically when the reply is complete.

## Keyboard shortcuts

- **Alt + 1, 2 or 3** — send a suggestion.
- **Alt + Shift + 1, 2 or 3** — add it to your draft instead.
- **Alt + R** — refresh suggestions. On macOS, use Option for Alt.

## Setup and privacy

Install and sign in to the matching CLI on the BB host: Pi (`pi`), Codex (`codex`), Oh My Pi (`omp`), Grok (`grok`) or Antigravity (`agy`). The plugin uses the chat model by default. To pick separate models for cards and inline completion, turn off **Use current chat model** in **Settings → Plugins → Draft Complete**.

Suggestions make additional model requests and may incur charges. While you type, the selected provider can receive unsent text (last 800 characters by default) and recent conversation context (up to six messages, 1,500 characters for completion or 6,000 for cards). Adjust these limits in settings. Set recent messages to zero to exclude chat history and disable cards. Do not type secrets with completion enabled.
