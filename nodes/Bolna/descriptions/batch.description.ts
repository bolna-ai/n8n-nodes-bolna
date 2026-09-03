import type { INodeProperties } from 'n8n-workflow';
import { agentLocator } from './shared';

const showOnlyForBatch = { resource: ['batch'] };

export const batchOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: showOnlyForBatch },
	default: 'create',
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create a batch',
			description: 'Create a batch campaign from a CSV of recipients',
		},
		{
			name: 'Schedule',
			value: 'schedule',
			action: 'Schedule a batch',
			description: 'Start dialing a created batch at a given time',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get a batch',
			description: 'Retrieve a single batch by its ID',
		},
		{
			name: 'Get Many',
			value: 'getMany',
			action: 'Get many batches',
			description: "Retrieve all of an agent's batches",
		},
	],
};

export const batchFields: INodeProperties[] = [
	// ----------------------------------
	//          batch: create
	// ----------------------------------
	agentLocator({ resource: ['batch'], operation: ['create'] }),
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		default: 'data',
		required: true,
		description:
			'Name of the input binary field containing the recipients CSV file. The CSV needs a required "contact_number" column (E.164 format) plus any other columns to use as prompt variables.',
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		options: [
			{
				displayName: 'From Phone Numbers',
				name: 'fromPhoneNumbers',
				type: 'string',
				default: '',
				placeholder: '+919876543210,+919876543211',
				description:
					'Comma-separated list of E.164 numbers to originate batch calls from. Omit to use the account default.',
			},
			{
				displayName: 'Webhook URL',
				name: 'webhookUrl',
				type: 'string',
				default: '',
				description:
					'URL Bolna POSTs the batch payload to when the batch finishes processing, and again once every execution reaches a terminal state',
			},
			{
				displayName: 'Retry Config (JSON)',
				name: 'retryConfig',
				type: 'json',
				default: '{}',
				description:
					'Auto-retry configuration for failed calls in this batch, e.g. {"enabled": true, "max_retries": 2, "retry_intervals_minutes": [15, 30]}',
			},
		],
	},

	// ----------------------------------
	//         batch: schedule
	// ----------------------------------
	{
		displayName: 'Batch ID',
		name: 'batchId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the batch to schedule (returned by Create as batch_id)',
		displayOptions: { show: { resource: ['batch'], operation: ['schedule'] } },
	},
	{
		displayName: 'Scheduled At',
		name: 'scheduledAt',
		type: 'dateTime',
		default: '',
		required: true,
		description:
			'When to start dialing. Must be at least 2 minutes in the future and at most 30 days out; Bolna rounds up to the next 10-minute mark.',
		displayOptions: { show: { resource: ['batch'], operation: ['schedule'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['batch'], operation: ['schedule'] } },
		options: [
			{
				displayName: 'Bypass Call Guardrails',
				name: 'bypassCallGuardrails',
				type: 'boolean',
				default: false,
				description: 'Whether to skip time-of-day validation for every call in this batch',
			},
		],
	},

	// ----------------------------------
	//           batch: get
	// ----------------------------------
	{
		displayName: 'Batch ID',
		name: 'batchId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the batch to retrieve',
		displayOptions: { show: { resource: ['batch'], operation: ['get'] } },
	},

	// ----------------------------------
	//         batch: getMany
	// ----------------------------------
	agentLocator({ resource: ['batch'], operation: ['getMany'] }),
];
