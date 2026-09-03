# n8n-nodes-bolna

This is an n8n community node package for [Bolna](https://www.bolna.ai) — the Voice AI platform for building and running phone-calling agents.

It provides:

- **Bolna** (action node) — make outbound calls, run batch calling campaigns, run and manage Bolna workflows and workflow campaigns, and manage agents.
- **Bolna Trigger** — starts your n8n workflow when Bolna posts a call execution update to a webhook, and auto-registers itself on the agent when the workflow is activated.

[n8n](https://n8n.io) is a fair-code workflow automation platform.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in n8n's community nodes documentation.

In short, in n8n: **Settings → Community Nodes → Install**, and enter `n8n-nodes-bolna`.

## Credentials

Create a **Bolna API** credential with your Bolna API key. Find it in the Bolna dashboard under **Settings → API Keys**, or see the [API quickstart](https://www.bolna.ai/docs/quickstarts/api).

## Operations

### Bolna node

| Resource | Operation | Bolna API |
| --- | --- | --- |
| Call | Make Call | `POST /call` |
| Call | Get | `GET /executions/{execution_id}` |
| Call | Get Many | `GET /v2/agent/{agent_id}/executions` |
| Batch | Create | `POST /batches` |
| Batch | Schedule | `POST /batches/{batch_id}/schedule` |
| Batch | Get | `GET /batches/{batch_id}` |
| Batch | Get Many | `GET /batches/{agent_id}/all` |
| Workflow | Run | `POST /workflows/{workflow_id}/run` |
| Workflow | Get Execution | `GET /workflow-executions/{execution_id}` |
| Workflow | Get Many | `GET /workflows` |
| Workflow Campaign | Create | `POST /workflow-campaigns` |
| Workflow Campaign | Upload Entries | `POST /workflow-campaigns/{campaign_id}/entries` |
| Workflow Campaign | Start | `POST /workflow-campaigns/{campaign_id}:start` |
| Workflow Campaign | Pause | `POST /workflow-campaigns/{campaign_id}:pause` |
| Workflow Campaign | Resume | `POST /workflow-campaigns/{campaign_id}:resume` |
| Workflow Campaign | Abort | `POST /workflow-campaigns/{campaign_id}:abort` |
| Workflow Campaign | Get | `GET /workflow-campaigns/{campaign_id}` |
| Workflow Campaign | Get Many | `GET /workflow-campaigns` |
| Agent | Create | `POST /v2/agent` |
| Agent | Get | `GET /v2/agent/{agent_id}` |
| Agent | Get Many | `GET /v2/agent/all` |
| Agent | Update | `PATCH /v2/agent/{agent_id}` |

`Batch → Create` reads the recipients CSV from an input binary field (default `data`) — wire a node upstream that produces a CSV binary (e.g. Read/Write Files, HTTP Request, or Spreadsheet File). `Workflow Campaign → Upload Entries` accepts either the same kind of binary CSV, or a JSON array of contact rows.

`Agent → Create` builds a single-task conversation agent from three required fields (name, welcome message, system prompt); LLM/synthesizer/transcriber/telephony provider choices live under **Additional Fields**, along with an **Additional Agent Config (JSON)** field that merges into `agent_config` for anything else — webhook URL, calling guardrails, multilingual config, API tools, routes, etc. It does not expose Bolna's full nested agent schema as individual fields.

### Bolna Trigger node

Bolna has no webhook-subscription API of its own, but it does let you set an agent's `webhook_url` via `PATCH /v2/agent/{agent_id}`. The trigger uses that: pick an agent, activate the workflow, and it automatically points that agent's webhook at this trigger's URL — overwriting whatever was configured before. Deactivating the workflow clears it back to empty.

Because Bolna has no way to read back whether a webhook is already registered, the trigger always re-registers on activation rather than checking first — harmless, since it's just overwriting the same value.

Use the node's **Trigger On Statuses** field to only start the workflow for specific call statuses (defaults to `completed`, since cost/duration/recording/extracted-data fields aren't finalized until then). Leave it empty to receive every update Bolna sends, including in-progress pre-call webhooks fired by function tools.

**Note:** for the trigger to actually receive events, this n8n instance must be reachable from the public internet (a real deployment, or a tunnel like ngrok in development) — Bolna's servers can't reach a bare `localhost` URL.

## Compatibility

Built and tested against n8n's current community node API (`n8nNodesApiVersion: 1`).

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Bolna API reference](https://www.bolna.ai/docs/api-reference)
- [Bolna + n8n integration guide](https://www.bolna.ai/docs/tutorials/n8n/overview)

## License

[MIT](LICENSE.md)
