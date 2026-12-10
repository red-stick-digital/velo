# REF: AI features

Which AI providers Velo calls, how one is chosen, and what each feature does. Read in the code on `main` at `ec47a7a` on 2026-12-09. A model list here is as the code holds it, not a statement of which models exist today.

## Providers

| Provider id | Client | Key setting | Model setting | Default model in code |
|---|---|---|---|---|
| `claude` | `@anthropic-ai/sdk` (`providers/claudeProvider.ts`) | `claude_api_key` | `claude_model` | `claude-haiku-4-5-20251001` |
| `openai` | `openai` (`providers/openaiProvider.ts`) | `openai_api_key` | `openai_model` | `gpt-4o-mini` |
| `gemini` | `@google/generative-ai` (`providers/geminiProvider.ts`) | `gemini_api_key` | `gemini_model` | `gemini-2.5-flash-preview-05-20` |
| `copilot` (GitHub Models, `models.github.ai`) | `openai` with that base URL (`providers/copilotProvider.ts`) | `copilot_api_key` | `copilot_model` | `openai/gpt-4o-mini` |
| `ollama` (any OpenAI-compatible local server) | `openai`, base URL `{ollama_server_url}/v1`, through `tauri-plugin-http` | none | `ollama_model` | `llama3.2`, server `http://localhost:11434` |

Paths are under `src/services/ai/`. Defaults and the model pick lists are `DEFAULT_MODELS` and `PROVIDER_MODELS` in `src/services/ai/types.ts`.

- **One provider at a time**: `getActiveProviderName()` (`providerManager.ts`) reads the `ai_provider` setting and falls back to `claude`. Every feature uses that one provider.
- **Called from the webview**: the hosted SDKs are created with `dangerouslyAllowBrowser: true`, so the request goes from the app straight to the provider with the user's key. There is no Velo server in between. The CSP lists each hosted provider (`docs/REF_security.md`, Network limits).
- **Keys** are stored encrypted with `setSecureSetting()`.
- The Claude provider asks for at most 1,024 output tokens unless a feature passes `maxTokens`.

## Features

`src/services/ai/aiService.ts` holds most of them: `summarizeThread`, `composeFromPrompt`, `generateReply`, `transformText`, `generateSmartReplies`, `askInbox`, `categorizeThreads`, `classifyThreadsBySmartLabels`, `extractTaskFromThread`, `testConnection`. Prompts are in `prompts.ts`; errors in `errors.ts`.

| Feature | Also in |
|---|---|
| Ask Inbox (natural-language questions over local mail) | `askInbox.ts` |
| Auto-categorize into Primary, Updates, Promotions, Social, Newsletters | `categorizationManager.ts`; rules first in `src/services/categorization/ruleEngine.ts` |
| Smart labels (criteria first, then AI) | `src/services/smartLabels/` |
| Writing style profile and auto-drafted replies | `writingStyleService.ts`; profiles in `writing_style_profiles` |
| Task from an email | `taskExtraction.ts` |

Results are cached in the `ai_cache` table through `getAiCache()` and `setAiCache()` (`src/services/db/aiCache.ts`).

## Tests

`aiService.test.ts`, `providerFactory.test.ts`, `providerManager.test.ts`, `taskExtraction.test.ts`, `writingStyleService.test.ts`, and provider tests for Copilot and Ollama. No test calls a real provider.
