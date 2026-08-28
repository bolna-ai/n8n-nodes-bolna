import type { INodeProperties } from 'n8n-workflow';
import { agentLocator } from './shared';

const showOnlyForCall = { resource: ['call'] };

export const callOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: showOnlyForCall },
	default: 'makeCall',
	options: [
		{
			name: 'Make Call',
			value: 'makeCall',
			action: 'Make an outbound call',
			description: 'Start an outbound call from a Bolna agent to a phone number',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get a call execution',
			description: 'Retrieve a single call execution by its ID',
		},
		{
			name: 'Get Many',
			value: 'getMany',
			action: 'Get many call executions',
			description: "Retrieve an agent's call executions within a date range",
		},
	],
};

export const callFields: INodeProperties[] = [
	// ----------------------------------
	//         call: makeCall
	// ----------------------------------
	agentLocator({ resource: ['call'], operation: ['makeCall'] }),
	{
		displayName: 'Recipient Phone Number',
		name: 'recipientPhoneNumber',
		type: 'string',
		default: '',
		required: true,
		placeholder: '+919876543210',
		description: 'Phone number to call, in E.164 format',
		displayOptions: { show: { resource: ['call'], operation: ['makeCall'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['call'], operation: ['makeCall'] } },
		options: [
			{
				displayName: 'From Phone Number',
				name: 'fromPhoneNumber',
				type: 'string',
				default: '',
				placeholder: '+918035739222',
				description:
					"Number to call from, in E.164 format. Must be a number purchased in your Bolna account. Omit to use the account's default number.",
			},
			{
				displayName: 'Scheduled At',
				name: 'scheduledAt',
				type: 'dateTime',
				default: '',
				description: 'When to place the call instead of calling immediately',
			},
			{
				displayName: 'User Data (JSON)',
				name: 'userData',
				type: 'json',
				default: '{}',
				description:
					'Dynamic variables to inject into the agent prompt and welcome message, e.g. {"customer_name": "Asha"}',
			},
			{
				displayName: 'Bypass Call Guardrails',
				name: 'bypassCallGuardrails',
				type: 'boolean',
				default: false,
				description:
					"Whether to skip the agent's calling-hours guardrails and place the call immediately",
			},
		],
	},

	// ----------------------------------
	//            call: get
	// ----------------------------------
	{
		displayName: 'Execution ID',
		name: 'executionId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the call execution to retrieve (returned by Make Call as execution_id)',
		displayOptions: { show: { resource: ['call'], operation: ['get'] } },
	},

	// ----------------------------------
	//          call: getMany
	// ----------------------------------
	agentLocator({ resource: ['call'], operation: ['getMany'] }),
	{
		displayName: 'From',
		name: 'from',
		type: 'dateTime',
		default: '',
		required: true,
		description: 'Only return executions created at or after this time',
		displayOptions: { show: { resource: ['call'], operation: ['getMany'] } },
	},
	{
		displayName: 'To',
		name: 'to',
		type: 'dateTime',
		default: '',
		required: true,
		description:
			'Only return executions created at or before this time. The range between From and To cannot exceed 7 days.',
		displayOptions: { show: { resource: ['call'], operation: ['getMany'] } },
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['call'], operation: ['getMany'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: 50,
		typeOptions: { minValue: 1, maxValue: 50 },
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: ['call'], operation: ['getMany'], returnAll: [false] },
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['call'], operation: ['getMany'] } },
		options: [
			{
				displayName: 'Answered by Voicemail',
				name: 'answeredByVoiceMail',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Batch ID',
				name: 'batchId',
				type: 'string',
				default: '',
				description: 'Only return executions belonging to this batch',
			},
			{
				displayName: 'Call Type',
				name: 'callType',
				type: 'options',
				default: 'outbound',
				options: [
					{ name: 'Inbound', value: 'inbound' },
					{ name: 'Outbound', value: 'outbound' },
				],
			},
			{
				displayName: 'Provider',
				name: 'provider',
				type: 'options',
				default: 'plivo',
				options: ['plivo', 'twilio', 'websocket', 'web-call'].map((provider) => ({
					name: provider,
					value: provider,
				})),
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'completed',
				options: [
					'scheduled',
					'queued',
					'rescheduled',
					'initiated',
					'ringing',
					'in-progress',
					'call-disconnected',
					'completed',
					'balance-low',
					'busy',
					'no-answer',
					'canceled',
					'failed',
					'stopped',
					'error',
				].map((status) => ({ name: status, value: status })),
			},
		],
	},
];
