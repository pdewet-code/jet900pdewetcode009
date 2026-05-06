# Jet — Simple Local AI

Jet is a tiny, local-first demo assistant you can run in your browser. It does not call any external AI services; replies are generated with simple rules and small utilities (math, jokes, time, greetings).

How to run:

1. Open Jet's UI: [jet/index.html](jet/index.html) in your browser.
2. Type a message and press Enter or click `Send`.
3. (Optional) Click the microphone button to use speech-to-text (if your browser supports it) and enable `Speak replies` to hear Jet speak.

Examples:
- "hello"
- "what is 23 * 7"
- "tell me a joke"
- "what time is it"

# Jet — Simple Local AI

Jet is a tiny, local-first demo assistant you can run in your browser. It does not call any external AI services by default; replies are generated with simple rules and small utilities (math, jokes, time, greetings).

How to run:

1. Open Jet's UI: [jet/index.html](jet/index.html) in your browser.
2. Type a message and press Enter or click `Send`.
3. (Optional) Click the microphone button to use speech-to-text (if your browser supports it) and enable `Speak replies` to hear Jet speak.

Examples:
- "hello"
- "what is 23 * 7"
- "tell me a joke"
- "what time is it"

New features:
- Teach Jet using the small input: e.g. "Paris is the capital of France" — Jet will remember it.
- Data persistence: conversations and facts are saved to `localStorage`.
- Export/Import your Jet data as JSON.
- Jet uses recent conversation context to answer better and shows a typing indicator when replying.

Dictionary support:
- Ask Jet to define words. Examples: "define serendipity", "what does ephemeral mean?", or just "serendipity meaning".
- Jet uses the free Dictionary API at https://dictionaryapi.dev/ and caches definitions locally for faster lookups.
- If you need offline, full-dictionary support, we can add an option to download and bundle a dictionary (large file).

LLM integration (optional):
- You can enable the LLM integration from the app UI under "LLM Integration" and enter an API key for a supported provider (OpenAI).
- When enabled Jet will send the recent conversation context and your prompt to the LLM and return the model's reply. This is optional and disabled by default.
- Security: API keys are stored locally in `localStorage` in your browser — do NOT paste keys you don't trust. For production, use a secure server-side proxy.

Privacy & notes:
- Jet runs fully in your browser and stores data locally.
- If you want stronger AI replies, you can connect Jet to an external LLM, but that will require adding API integration and an API key (not included).

Notes:
- Works offline and locally (dictionary lookups require internet unless you bundle a dictionary).
- Use the `tts` checkbox to enable/disable speech.

If you'd like, I can add support for other providers, a safer server-side key flow, or a UI to preview raw LLM requests/responses.

NLU improvements:
- Jet now uses tokenization, stopword removal, and fuzzy matching (Levenshtein) to better match queries to learned facts.
- Knowledge retrieval ranks facts by token overlap and fuzzy subject matching, so Jet finds relevant facts even with typos or paraphrase.

