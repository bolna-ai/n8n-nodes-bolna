import {
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
} from 'n8n-workflow';

import { agentLocator } from '../Bolna/descriptions/shared';
import { bolnaApiRequest } from '../Bolna/GenericFunctions';

const CALL_STATUSES = [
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
];

export class BolnaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bolna Trigger',
		name: 'bolnaTrigger',
		icon: { light: 'file:../../icons/bolna.png', dark: 'file:../../icons/bolna.dark.png' },
		group: ['trigger'],
		version: 1,
		subtitle:
			'={{$parameter["statuses"].length ? $parameter["statuses"].join(", ") : "all statuses"}}',
		description: 'Starts the workflow when Bolna posts a call execution update to a webhook',
		defaults: { name: 'Bolna Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'bolnaApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'Activating this workflow sets the selected agent\'s webhook URL to this node\'s URL, overwriting any value already configured for it in the Bolna dashboard\'s Extractions tab. Deactivating clears it again.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			agentLocator({}),
			{
				displayName: 'Trigger On Statuses',
				name: 'statuses',
				type: 'multiOptions',
				default: ['completed'],
				description:
					'Only start the workflow when the execution status is one of these. Leave empty to trigger on every update Bolna sends, including in-progress pre-call webhooks.',
				options: CALL_STATUSES.map((status) => ({ name: status, value: status })),
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				// Bolna's agent API does not expose the currently configured webhook_url for
				// read-back, so existence can't be verified — always (re)run `create`, which
				// is a safe, idempotent overwrite of the same value.
				return false;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default') as string;
				const agentId = this.getNodeParameter('agentId', undefined, {
					extractValue: true,
				}) as string;

				await bolnaApiRequest.call(this, 'PATCH', `/v2/agent/${agentId}`, {
					agent_config: { webhook_url: webhookUrl },
				} as IDataObject);

				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const agentId = this.getNodeParameter('agentId', undefined, {
					extractValue: true,
				}) as string;

				await bolnaApiRequest.call(this, 'PATCH', `/v2/agent/${agentId}`, {
					agent_config: { webhook_url: null },
				} as IDataObject);

				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = this.getBodyData() as IDataObject;
		const statuses = this.getNodeParameter('statuses', []) as string[];

		if (statuses.length && !statuses.includes(body.status as string)) {
			return {};
		}

		return {
			workflowData: [this.helpers.returnJsonArray([body])],
		};
	}
}
