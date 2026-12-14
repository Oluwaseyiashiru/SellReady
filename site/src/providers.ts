// Calls the AI the visitor picked, straight from their browser with their own
// key. There is no SellReady server: the key only ever goes to that company.

export type ProviderId = "anthropic" | "openai" | "deepseek";

export interface ProviderInfo {
  label: string;
  defaultModel: string;
  keyHint: string;
  keyUrl: string;
  canOpenLinks: boolean;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    label: "Claude",
    defaultModel: "claude-opus-5-5",
    keyHint: "Starts with sk-ant-. Get one in the Claude Console under API keys.",
    keyUrl: "https://console.anthropic.com/settings/keys",
    canOpenLinks: true,
  },
  openai: {
    label: "ChatGPT",
    defaultModel: "gpt-5",
    keyHint: "Starts with sk-. Get one on the OpenAI platform under API keys.",
    keyUrl: "https://platform.openai.com/api-keys",
    canOpenLinks: false,
  },
  deepseek: {
    label: "DeepSeek",
    defaultModel: "deepseek-chat",
    keyHint: "Starts with sk-. Get one on the DeepSeek platform under API keys.",
    keyUrl: "https://platform.deepseek.com/api_keys",
    canOpenLinks: false,
  },
};

export interface GenerateOptions {
  provider: ProviderId;
  apiKey: string;
  model: string;
  system: string;
  user: string;
  hasLink: boolean;
  signal: AbortSignal;
  onText: (chunk: string) => void;
  onNote: (note: string) => void;
}

/** A plain-language error the page can show as is. */
export class FriendlyError extends Error {}

export async function generate(o: GenerateOptions): Promise<void> {
  if (o.provider === "anthropic") return generateClaude(o);
  const url =
    o.provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : "https://api.deepseek.com/chat/completions";
  return generateOpenAICompatible(url, o);
}

async function generateClaude(o: GenerateOptions): Promise<void> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({
    apiKey: o.apiKey,
    dangerouslyAllowBrowser: true, // the visitor's own key, used only in their own browser
    maxRetries: 1,
  });

  type Params = Parameters<typeof client.beta.messages.stream>[0];
  const messages: Params["messages"] = [{ role: "user", content: o.user }];

  // Full request: server-side refusal fallback, plus web fetch so Claude can
  // read the website link. If the account rejects either, retry plainly once.
  let plain = false;
  for (let turn = 0; turn < 5; turn++) {
    const params: Params = plain
      ? {
          model: o.model,
          max_tokens: 32000,
          output_config: { effort: "medium" },
          system: o.system,
          messages,
        }
      : {
          model: o.model,
          max_tokens: 32000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium" },
          system: o.system,
          messages,
          ...(o.hasLink
            ? { tools: [{ type: "web_fetch_20260318" as const, name: "web_fetch" as const, max_uses: 4 }] }
            : {}),
        };

    let message;
    try {
      const stream = client.beta.messages.stream(params, { signal: o.signal });
      stream.on("text", (t) => o.onText(t));
      message = await stream.finalMessage();
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError && !plain && turn === 0) {
        plain = true;
        o.onNote("Retrying without the website reader. Paste your main page text into the form if the posts miss details.");
        turn = -1;
        continue;
      }
      throw explainClaudeError(err, Anthropic);
    }

    if (message.stop_reason === "pause_turn") {
      // A server tool (the web reader) paused the turn: send it back to continue.
      messages.push({ role: "assistant", content: message.content as never });
      continue;
    }
    if (message.stop_reason === "refusal") {
      throw new FriendlyError("Claude declined this request. Check the details you entered and try again.");
    }
    if (message.stop_reason === "max_tokens") {
      o.onNote("The pack hit the length limit, so the end may be cut off. Try a 7-day plan.");
    }
    return;
  }
}

function explainClaudeError(err: unknown, A: typeof import("@anthropic-ai/sdk").default): Error {
  if (err instanceof A.APIUserAbortError) return new FriendlyError("Stopped.");
  if (err instanceof A.AuthenticationError) return new FriendlyError("Claude didn't accept that API key. Check it and try again.");
  if (err instanceof A.PermissionDeniedError) return new FriendlyError("This key isn't allowed to use that model. Try another model, or check the key's workspace.");
  if (err instanceof A.NotFoundError) return new FriendlyError("Claude doesn't know that model name. Open Model and reset it.");
  if (err instanceof A.RateLimitError) return new FriendlyError("Claude says this key is over its limit or out of credit. Add credit in the Claude Console or try later.");
  if (err instanceof A.BadRequestError) return new FriendlyError(`Claude couldn't run this request: ${err.message}`);
  if (err instanceof A.APIConnectionError) return new FriendlyError("Couldn't reach Claude. Check your internet connection and try again.");
  if (err instanceof A.APIError) return new FriendlyError(`Claude returned an error: ${err.message}`);
  return err instanceof Error ? err : new Error(String(err));
}

async function generateOpenAICompatible(url: string, o: GenerateOptions): Promise<void> {
  const name = PROVIDERS[o.provider].label;
  if (o.hasLink) {
    o.onNote(`${name} can't open links from here, so it works from the details you typed.`);
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${o.apiKey}` },
      body: JSON.stringify({
        model: o.model,
        stream: true,
        messages: [
          { role: "system", content: o.system },
          { role: "user", content: o.user },
        ],
      }),
      signal: o.signal,
    });
  } catch (err) {
    if (o.signal.aborted) throw new FriendlyError("Stopped.");
    throw new FriendlyError(
      `Couldn't reach ${name} from this browser. Check your connection. If it keeps failing, use "Paste into my AI app" instead.`,
    );
  }

  if (!res.ok || !res.body) {
    let detail = "";
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      detail = data.error?.message ?? "";
    } catch {
      /* not JSON */
    }
    if (res.status === 401) throw new FriendlyError(`${name} didn't accept that API key. Check it and try again.`);
    if (res.status === 402) throw new FriendlyError(`${name} says this account has no credit left.`);
    if (res.status === 404) throw new FriendlyError(`${name} doesn't know that model name. Open Model and reset it.`);
    if (res.status === 429) throw new FriendlyError(`${name} says this key is over its limit or out of credit.`);
    throw new FriendlyError(`${name} returned an error${detail ? `: ${detail}` : ` (${res.status}).`}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finish = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const raw = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!raw.startsWith("data:")) continue;
        const data = raw.slice(5).trim();
        if (data === "[DONE]") return noteFinish(finish, o);
        try {
          const json = JSON.parse(data) as {
            choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
          };
          const choice = json.choices?.[0];
          if (choice?.delta?.content) o.onText(choice.delta.content);
          if (choice?.finish_reason) finish = choice.finish_reason;
        } catch {
          /* keep-alive or partial line */
        }
      }
    }
  } catch (err) {
    if (o.signal.aborted) throw new FriendlyError("Stopped.");
    throw err;
  }
  noteFinish(finish, o);
}

function noteFinish(finish: string, o: GenerateOptions): void {
  if (finish === "length") o.onNote("The pack hit the length limit, so the end may be cut off. Try a 7-day plan.");
}
