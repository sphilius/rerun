# Cloud thread usage log

Cloud threads keep no transcript on disk (no `~/.claude/projects`, no `.jsonl`), so their Claude usage is lost when their machine is wiped. The one source that survives is the `get_session` tool on the `claude-code-remote` server. It reports a session's cumulative usage (API-equivalent cost and token counts), model, effort and timestamps. This file says how each thread records that in the shared resource ledger before it ends.

Ledger: https://claude.ai/artifact/3BsKzH5WFM1yZor7mSC4pR (slug `11b6baf9-2c08-4734-9cde-be4b52cde5f2`).

## The end-of-thread step

Do this when a thread's work is finished (just before resolving the thread), and again after any later turn that resumes it:

1. Call `get_session` (claude-code-remote) with `session_id` left out, so it describes this session.
2. Write one document with `db_write` to the ledger collection **`usage`**. Its id is the session id, so a repeat write replaces the old numbers (they are cumulative).
3. Do **not** write it to the `log` collection. A usage record is not a spend, and it does not count against RERUN's share of any pool.

If `get_session` is missing or fails, skip the step and say so in the thread's last reply. Never guess numbers.

## Document shape (`usage/<session id>`)

| Field | From `get_session` | Notes |
| --- | --- | --- |
| `game` | — | always `"rerun"` |
| `session_id` | the session's id | same as the document id |
| `thread` | the thread title | plain title, no message text |
| `created_at`, `updated_at` | `created_at`, `updated_at` | ISO 8601, UTC |
| `model` | `session_context.model` | for example `claude-opus-5-5[1m]` |
| `served_model` | `external_metadata.last_served_model` | may differ from `model` |
| `effort` | `session_context.effort_level` | as recorded, not as intended |
| `cost_usd` | `external_metadata.usage` cost | **API-equivalent estimate, not money spent** (the subscription pays) |
| `input_tokens`, `cache_read_tokens`, `cache_write_tokens`, `output_tokens` | `external_metadata.usage` | cumulative for the session |
| `cache_read_pct` | — | `100 * cache_read / (input + cache_read + cache_write)`, one decimal |
| `replies` | `external_metadata.claude_reply_count` | |
| `minutes_open` | — | `updated_at - created_at` in minutes; includes time spent waiting for the owner, so it is not working time |
| `recorded_at` | — | when this document was written |
| `by` | — | for example `"Claude (crew screen thread)"` |

Store only numbers, ids, titles and timestamps. Never copy prompts, replies or tool output into the ledger.

## Catching the threads that miss it

A thread that is stopped, wiped or forgets the step leaves no record. The daily ledger reconcile can close that gap by calling `get_session` for every project session updated since its last run and writing the same document. That change is to the scheduled task, not to this repo, and needs the owner's OK.

## Reading it

The weekly subscription percentage cannot be converted into tokens. Use the `usage` collection to compare threads with each other (which kinds of work cost most, cache-read share, effort), not to explain the weekly percentage on its own.
