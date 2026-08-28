import type { INodeProperties } from 'n8n-workflow';
import { workflowLocator } from './shared';

const showOnlyForWorkflowCampaign = { resource: ['workflowCampaign'] };

export const workflowCampaignOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: showOnlyForWorkflowCampaign },
	default: 'create',
	options: [
		{
			name: 'Abort',
			value: 'abort',
			action: 'Abort a workflow campaign',
			description: 'Terminally stop a campaign',
		},
		{
			name: 'Create',
			value: 'create',
			action: 'Create a workflow campaign',
			description: 'Pin a published workflow version to a new campaign',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get a workflow campaign',
			description: 'Retrieve a campaign with its entry counts',
		},
		{
			name: 'Get Many',
			value: 'getMany',
			action: 'Get many workflow campaigns',
			description: 'List campaigns in the account',
		},
		{
			name: 'Pause',
			value: 'pause',
			action: 'Pause a workflow campaign',
			description: 'Pause a scheduled or running campaign',
		},
		{
			name: 'Resume',
			value: 'resume',
			action: 'Resume a workflow campaign',
			description: 'Resume a paused campaign',
		},
		{
			name: 'Start',
			value: 'start',
			action: 'Start a workflow campaign',
			description: "Start dialing a campaign's pending entries",
		},
		{
			name: 'Upload Entries',
			value: 'uploadEntries',
			action: 'Upload workflow campaign entries',
			description: 'Bulk-upload contacts to a campaign as CSV or JSON',
		},
	],
};

const showOnlyForCreate = { resource: ['workflowCampaign'], operation: ['create'] };
const showOnlyForUploadEntries = { resource: ['workflowCampaign'], operation: ['uploadEntries'] };

export const workflowCampaignFields: INodeProperties[] = [
	// ----------------------------------
	//      workflowCampaign: create
	// ----------------------------------
	workflowLocator(showOnlyForCreate),
	{
		displayName: 'Campaign Name',
		name: 'name',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'August loan follow-ups',
		displayOptions: { show: showOnlyForCreate },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: showOnlyForCreate },
		options: [
			{
				displayName: 'Scheduled At',
				name: 'scheduledAt',
				type: 'dateTime',
				default: '',
				description: 'When to start the campaign. Omit to start it manually later.',
			},
			{
				displayName: 'Version',
				name: 'version',
				type: 'number',
				default: 0,
				description: 'Published version to pin. Leave at 0 to pin the latest published version.',
			},
		],
	},

	// ----------------------------------
	//   workflowCampaign: uploadEntries
	// ----------------------------------
	{
		displayName: 'Campaign ID',
		name: 'campaignId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: showOnlyForUploadEntries },
	},
	{
		displayName: 'Input Type',
		name: 'inputType',
		type: 'options',
		default: 'binaryCsv',
		options: [
			{ name: 'Binary CSV', value: 'binaryCsv' },
			{ name: 'JSON Array', value: 'json' },
		],
		displayOptions: { show: showOnlyForUploadEntries },
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		default: 'data',
		required: true,
		description:
			'Name of the input binary field containing the entries CSV. Columns must be reference_id, mobile_number, name, email, or a field the workflow\'s start node declares.',
		displayOptions: { show: { ...showOnlyForUploadEntries, inputType: ['binaryCsv'] } },
	},
	{
		displayName: 'Entries (JSON)',
		name: 'entriesJson',
		type: 'json',
		default: '[\n  {\n    "mobile_number": "+919876543210",\n    "name": "Asha"\n  }\n]',
		required: true,
		description: 'Array of contact rows',
		displayOptions: { show: { ...showOnlyForUploadEntries, inputType: ['json'] } },
	},

	// ----------------------------------
	//   workflowCampaign: start / pause / resume / abort / get
	// ----------------------------------
	{
		displayName: 'Campaign ID',
		name: 'campaignId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: { resource: ['workflowCampaign'], operation: ['start', 'pause', 'resume', 'abort', 'get'] },
		},
	},

	// workflowCampaign: getMany — no parameters, lists every campaign in the account.
];
