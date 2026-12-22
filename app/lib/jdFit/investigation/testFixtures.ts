import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { InvestigatorModel, InvestigatorModelRequest } from "./model";

export interface ScriptedToolCall {
  name: string;
  args: Record<string, unknown>;
}

/** What a scripted turn may look at: exactly the messages the agent was sent. */
export class SeenMessages {
  constructor(readonly messages: readonly BaseMessage[]) {}

  /** The handle under which a passage was shown, or null when the agent never saw it. */
  handleOf(passage: string): string | null {
    const text = JSON.stringify(passage).slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`"handle":\\s*"(E\\d+)",\\s*"text":\\s*"${text}"`);
    for (const message of this.messages) {
      const match = pattern.exec(String(message.content));
      if (match) return match[1];
    }
    return null;
  }

  /** The latest tool result, parsed. */
  lastResult(): Record<string, unknown> {
    const last = this.messages.findLast((message) => message.getType() === "tool");
    return last ? (JSON.parse(String(last.content)) as Record<string, unknown>) : {};
  }
}

/** Tool calls, plain text without a call, a provider error, or a function of what the agent has seen. */
export type ScriptedTurn = ScriptedToolCall[] | string | Error | ((seen: SeenMessages) => ScriptedToolCall[]);

export const call = (name: string, args: Record<string, unknown> = {}): ScriptedToolCall => ({ name, args });
export const submit = (fit: string, rationale: string, evidence_handles: string[] = []) => [call("submit_assessment", { fit, rationale, evidence_handles })];

/** Investigator model that plays one queue of turns per requirement text. */
export class ScriptedInvestigator implements InvestigatorModel {
  readonly requests: Array<{ requirement: string; tools: string[]; messages: BaseMessage[] }> = [];
  private readonly queues: Map<string, ScriptedTurn[]>;

  constructor(turns: Record<string, ScriptedTurn[]>) {
    this.queues = new Map(Object.entries(turns).map(([requirement, queue]) => [requirement, [...queue]]));
  }

  async invoke({ messages, tools }: InvestigatorModelRequest) {
    const opening = String(messages[1].content);
    const requirement = (JSON.parse(opening.split("BEGIN_INVESTIGATION_JSON\n")[1].split("\nEND_INVESTIGATION_JSON")[0]) as { requirement: { text: string } }).requirement.text;
    this.requests.push({ requirement, tools: tools.map((tool) => tool.name), messages: [...messages] });
    const turn = this.queues.get(requirement)?.shift();
    if (turn === undefined) throw new Error(`No scripted investigation turn left for ${requirement}.`);
    if (turn instanceof Error) throw turn;
    if (typeof turn === "string") return new AIMessage({ content: turn });
    const calls = typeof turn === "function" ? turn(new SeenMessages(messages)) : turn;
    const count = this.requests.length;
    return new AIMessage({ content: "", tool_calls: calls.map(({ name, args }, index) => ({ type: "tool_call" as const, id: `call-${count}-${index}`, name, args })) });
  }

  requestsFor(requirement: string) {
    return this.requests.filter((request) => request.requirement === requirement);
  }
}
