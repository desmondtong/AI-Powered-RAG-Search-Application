# Saved agent conversations

Lets a LangGraph agent stop for a person and continue later, on any server instance. The conversation lives in Supabase, inside one workspace. Spec: `openspec/specs/agent-conversation-state` once the change is archived.

| File | What it does |
|---|---|
| `threads.ts` | The service: start, reply, recover, read, list, remove |
| `saver.ts` | LangGraph checkpoint saver over the database functions. Latest state only, plain JSON only. Sends each checkpoint, its step's writes and the next checkpoint in that order |
| `client.ts` | The database call and its errors |
| `testing.ts` | The same functions in memory, for tests and offline evaluations |

## One turn

1. `begin_agent_turn` accepts the reply: it checks that the reply names the waiting question, stores it, and hands out a lease.
2. The graph resumes. Every step is saved before the next one starts, under that lease.
3. `complete_agent_turn` stores the next question, or the end, and clears the reply and the lease.

If the instance is lost, the reply is still stored. The next request that names the conversation (`reply`, `recover` or a repeated `start`) works through it first, from the last saved step. If a step fails, the lease is given back, so that can happen at once.

| The reply | Result |
|---|---|
| Answers the waiting question | Applied |
| Is the same one again | Current state, nothing runs. While the first is still being worked on, `thread.status` is `running` |
| Answers an older question, or comes second | `question-changed` |
| Names a conversation that is unknown, expired, deleted or in another workspace | `not-found`, always the same |

`cannot-continue` means that the conversation has another `formatVersion`, or that its state fails the check on load. Nothing runs and nothing is changed. `read` still returns what was saved in `raw`, unchecked, and `remove` works.

## Adding an agent

1. Describe it as an `AgentKind`: its name, format version, a Zod object for its state, lease, time limit, lifetime, and `build`, which compiles the graph with the given `checkpointer`.
2. In a migration, add its name to the `kind` check of `agent_threads`. If the demo offers it, decide its quota: `private.lease_agent_turn` counts model turns against admitted *interviews*.
3. Call `agentThreads(scopeOf(workspace), kind)`.

Rules for its graph:

- Channels are last-value, without reducers, because pending writes are checked with the same schema as the state.
- A pause is `interrupt({ id, type, ... })` alone in its node. The `id` is used once per conversation.
- To stop between two steps with nothing to ask, interrupt with `type: "continue"`. The next request replies to it like to a question, so a repeat cannot run the step twice.
- A step can run again after a lost instance. Make its side effects safe to repeat.
- When `modelAllowed` is false, end without calling a model. The demo's turns are used up, but the reply was accepted.
- No subgraphs with their own checkpoints, no `Send`, and only plain JSON in the state.

## Safety

- A visitor can call the write functions with their own session, so saved state is never trusted. It is data: LangChain's object revival is not used, and the check runs on every load. Model turns are counted in a table that a visitor cannot write, and only for interviews that passed the quota.
- Visitors can read rows of their own workspace and cannot write the tables directly.
- The public database functions run as the caller and check the workspace before they delegate. That check cannot move into the `SECURITY DEFINER` functions: there `current_user` is the owner.
- NUL characters and lone surrogates are removed from text, because `jsonb` refuses them.

## Limits

Ten unfinished conversations per workspace (ten of any status in the demo), 256 KB per input, 1 MB of state. A conversation expires its `ttlSeconds` after its last turn, and never later than its workspace. The hourly cleanup job removes expired ones.

## Tests

`npm run test:agents`. One test stops the instance before and after every single database call of a whole conversation. `supabase/checks/agent_threads.sql` checks the rules in the database.
