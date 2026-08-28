import type { INodeProperties } from 'n8n-workflow';
import { agentLocator } from './shared';

const showOnlyForAgent = { resource: ['agent'] };

export const agentOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: showOnlyForAgent },
	default: 'get',
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create an agent',
			description: 'Create a new Bolna Voice AI agent',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get an agent',
			description: "Retrieve an agent's configuration",
		},
		{
			name: 'Get Many',
			value: 'getMany',
			action: 'Get many agents',
			description: 'List all agents in the account',
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update an agent',
			description: 'Partially update an existing agent',
		},
	],
};

export const agentFields: INodeProperties[] = [
	// ----------------------------------
	//          agent: create
	// ----------------------------------
	{
		displayName: 'Agent Name',
		name: 'agentName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Welcome Message',
		name: 'welcomeMessage',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'Hi! How can I help you today?',
		description: 'First message the agent speaks when a call connects',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'System Prompt',
		name: 'systemPrompt',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		description: "The agent's core instructions",
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'LLM Provider',
		name: 'llmProvider',
		type: 'string',
		default: 'openai',
		description: 'LLM provider name, e.g. openai',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'LLM Model',
		name: 'llmModel',
		type: 'string',
		default: 'gpt-5.4-mini',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Synthesizer Provider',
		name: 'synthesizerProvider',
		type: 'options',
		default: 'elevenlabs',
		options: ['elevenlabs', 'polly', 'deepgram', 'styletts'].map((p) => ({ name: p, value: p })),
		description: 'Text-to-speech provider',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Synthesizer Config (JSON)',
		name: 'synthesizerConfig',
		type: 'json',
		default:
			'{\n  "voice": "Nila",\n  "voice_id": "V9LCAAi4tTlqe9JadbCo",\n  "model": "eleven_turbo_v2_5"\n}',
		description: "The chosen provider's voice/model configuration (provider_config)",
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Transcriber Provider',
		name: 'transcriberProvider',
		type: 'options',
		default: 'deepgram',
		options: ['deepgram', 'sarvam'].map((p) => ({ name: p, value: p })),
		description: 'Speech-to-text provider',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Transcriber Language',
		name: 'transcriberLanguage',
		type: 'string',
		default: 'en',
		description: 'Language code, e.g. en, hi, en-IN, hi-IN',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Telephony Provider',
		name: 'telephonyProvider',
		type: 'options',
		default: 'plivo',
		options: ['plivo', 'twilio', 'exotel'].map((p) => ({ name: p, value: p })),
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Agent Config (JSON)',
		name: 'additionalAgentConfig',
		type: 'json',
		default: '{}',
		description: 'Merged into agent_config — use for webhook_url, calling_guardrails, ingest_source_config, api_tools, multilingual_config, routes, etc',
		displayOptions: { show: { resource: ['agent'], operation: ['create'] } },
	},

	// ----------------------------------
	//           agent: get
	// ----------------------------------
	agentLocator({ resource: ['agent'], operation: ['get'] }),

	// ----------------------------------
	//         agent: update
	// ----------------------------------
	agentLocator({ resource: ['agent'], operation: ['update'] }),
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['agent'], operation: ['update'] } },
		options: [
			{
				displayName: 'Additional Agent Config (JSON)',
				name: 'additionalAgentConfig',
				type: 'json',
				default: '{}',
				description: 'Merged into agent_config — use for synthesizer, ingest_source_config, agent_prompts, etc',
			},
			{
				displayName: 'Agent Name',
				name: 'agentName',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Calling Guardrails: End Hour',
				name: 'callEndHour',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 23 },
				default: 21,
				description: 'End of allowed calling window, 24-hour format, recipient timezone',
			},
			{
				displayName: 'Calling Guardrails: Start Hour',
				name: 'callStartHour',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 23 },
				default: 9,
				description: 'Start of allowed calling window, 24-hour format, recipient timezone',
			},
			{
				displayName: 'Clear Webhook URL',
				name: 'clearWebhookUrl',
				type: 'boolean',
				default: false,
				description: 'Whether to remove the webhook URL (sends null), ignoring the field below',
			},
			{
				displayName: 'Telephony Provider',
				name: 'telephonyProvider',
				type: 'options',
				default: 'plivo',
				options: ['twilio', 'plivo', 'exotel', 'vobiz', 'sip-trunk', 'default'].map((p) => ({
					name: p,
					value: p,
				})),
			},
			{
				displayName: 'Webhook URL',
				name: 'webhookUrl',
				type: 'string',
				default: '',
				description: 'Leave empty and enable "Clear Webhook URL" above to remove it instead',
			},
			{
				displayName: 'Welcome Message',
				name: 'welcomeMessage',
				type: 'string',
				default: '',
			},
		],
	},

	// ----------------------------------
	//         agent: getMany
	// ----------------------------------
	// No parameters — lists every agent in the account.
];
