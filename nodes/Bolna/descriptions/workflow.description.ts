import type { INodeProperties } from 'n8n-workflow';
import { workflowLocator } from './shared';

const showOnlyForWorkflow = { resource: ['workflow'] };

export const workflowOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: showOnlyForWorkflow },
	default: 'run',
	options: [
		{
			name: 'Run',
			value: 'run',
			action: 'Run a workflow',
			description: "Run one contact through a workflow's latest published version",
		},
		{
			name: 'Get Execution',
			value: 'getExecution',
			action: 'Get a workflow execution',
			description: "Get one contact's run status and node-by-node path",
		},
		{
			name: 'Get Many',
			value: 'getMany',
			action: 'Get many workflows',
			description: 'List your workflows',
		},
	],
};

export const workflowFields: INodeProperties[] = [
	// ----------------------------------
	//         workflow: run
	// ----------------------------------
	workflowLocator({ resource: ['workflow'], operation: ['run'] }),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['workflow'], operation: ['run'] } },
		options: [
			{
				displayName: 'Custom Fields (JSON)',
				name: 'customFields',
				type: 'json',
				default: '{}',
				description:
					"Values for any other fields declared by the workflow's start node, keyed by field name",
			},
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				default: '',
				placeholder: 'name@email.com',
				description: "Contact's email",
			},
			{
				displayName: 'Mobile Number',
				name: 'mobileNumber',
				type: 'string',
				default: '',
				placeholder: '+919876543210',
				description: "Contact's phone number in E.164 format",
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: "Contact's name",
			},
			{
				displayName: 'Reference ID',
				name: 'referenceId',
				type: 'string',
				default: '',
				description:
					"Stable identity for this contact within the workflow version. Re-running the same value returns the existing execution instead of starting a new one. When omitted, Bolna derives an identity from the row's content.",
			},
		],
	},

	// ----------------------------------
	//     workflow: getExecution
	// ----------------------------------
	{
		displayName: 'Execution ID',
		name: 'executionId',
		type: 'string',
		default: '',
		required: true,
		description: 'ID of the workflow execution to retrieve (returned by Run as execution_id)',
		displayOptions: { show: { resource: ['workflow'], operation: ['getExecution'] } },
	},

	// ----------------------------------
	//        workflow: getMany
	// ----------------------------------
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['workflow'], operation: ['getMany'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: 50,
		typeOptions: { minValue: 1, maxValue: 100 },
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: ['workflow'], operation: ['getMany'], returnAll: [false] },
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['workflow'], operation: ['getMany'] } },
		options: [
			{
				displayName: 'Name Contains',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Case-insensitive substring filter on the workflow name',
			},
		],
	},
];
