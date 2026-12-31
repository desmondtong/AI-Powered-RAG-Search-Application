import type { AIMessage, BaseMessage } from "@langchain/core/messages";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { ChatGoogle } from "@langchain/google";
import { disableTracing } from "../../agentModel";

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
