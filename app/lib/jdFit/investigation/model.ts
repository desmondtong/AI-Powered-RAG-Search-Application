import type { AIMessage, BaseMessage } from "@langchain/core/messages";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { ChatGoogle } from "@langchain/google";

export interface InvestigatorModelRequest {
  messages: BaseMessage[];
  /** The tools offered this turn; the model must call one of them. */
  tools: StructuredToolInterface[];
  signal: AbortSignal;
}

/** One model turn. Injected in tests and offline evaluation. */
export interface InvestigatorModel {
  invoke(request: InvestigatorModelRequest): Promise<AIMessage>;
}

const TRACING_VARIABLES = ["LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING_V2", "LANGSMITH_TRACING", "LANGCHAIN_TRACING"] as const;

/**
 * LangChain sends every prompt to LangSmith when one of these is set. Investigation prompts carry the user's
 * experience, so the variables are removed from this process before any graph or model runs. They are deleted, not
 * set to "false": LangChain treats any LANGCHAIN_TRACING value as on.
 */
export function disableTracing() {
  for (const name of TRACING_VARIABLES) delete process.env[name];
}

/** Gemini through LangChain, for the investigator only; the first pass keeps its own client. */
export function createInvestigatorModel(model: string): InvestigatorModel {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("Missing Gemini API key. Set GEMINI_API_KEY or GOOGLE_API_KEY in .env.local.");
  }
  disableTracing();
  // An explicit key also keeps LangChain from routing requests through a LangSmith gateway.
  const chat = new ChatGoogle({ model, apiKey, temperature: 0.1, maxRetries: 1, verbose: false });
  return {
    invoke: ({ messages, tools, signal }) => chat.bindTools(tools, { tool_choice: "any" }).invoke(messages, { signal }),
  };
}
