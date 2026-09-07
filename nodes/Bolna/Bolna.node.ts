import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

import { agentFields, agentOperations } from './descriptions/agent.description';
import { batchFields, batchOperations } from './descriptions/batch.description';
import { callFields, callOperations } from './descriptions/call.description';
import { workflowFields, workflowOperations } from './descriptions/workflow.description';
import {
	workflowCampaignFields,
	workflowCampaignOperations,
} from './descriptions/workflowCampaign.description';
import {
	bolnaApiMultipartRequest,
	bolnaApiRawRequest,
	bolnaApiRequest,
	type MultipartField,
} from './GenericFunctions';
import { getAgents } from './listSearch/getAgents';
import { getWorkflows } from './listSearch/getWorkflows';

export class Bolna implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bolna',
		name: 'bolna',
		icon: { light: 'file:../../icons/bolna.png', dark: 'file:../../icons/bolna.dark.png' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Make and manage Bolna Voice AI calls, batches, and workflows',
		defaults: { name: 'Bolna' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'bolnaApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				default: 'call',
				options: [
					{ name: 'Agent', value: 'agent' },
					{ name: 'Batch', value: 'batch' },
					{ name: 'Call', value: 'call' },
					{ name: 'Workflow', value: 'workflow' },
					{ name: 'Workflow Campaign', value: 'workflowCampaign' },
				],
			},
			agentOperations,
			callOperations,
			batchOperations,
			workflowOperations,
			workflowCampaignOperations,
			...agentFields,
			...callFields,
			...batchFields,
			...workflowFields,
			...workflowCampaignFields,
		],
	};

	methods = {
		listSearch: {
			getAgents,
			getWorkflows,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
			try {
				let responseData: IDataObject | IDataObject[] = {};

				if (resource === 'call') {
					if (operation === 'makeCall') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						const recipientPhoneNumber = this.getNodeParameter(
							'recipientPhoneNumber',
							i,
						) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							fromPhoneNumber?: string;
							scheduledAt?: string;
							userData?: string;
							bypassCallGuardrails?: boolean;
						};

						const body: IDataObject = {
							agent_id: agentId,
							recipient_phone_number: recipientPhoneNumber,
						};
						if (additionalFields.fromPhoneNumber) {
							body.from_phone_number = additionalFields.fromPhoneNumber;
						}
						if (additionalFields.scheduledAt) {
							body.scheduled_at = additionalFields.scheduledAt;
						}
						if (additionalFields.userData) {
							body.user_data = parseJsonParameter.call(this, additionalFields.userData, i, 'User Data');
						}
						if (additionalFields.bypassCallGuardrails !== undefined) {
							body.bypass_call_guardrails = additionalFields.bypassCallGuardrails;
						}

						responseData = await bolnaApiRequest.call(this, 'POST', '/call', body);
					} else if (operation === 'get') {
						const executionId = this.getNodeParameter('executionId', i) as string;
						responseData = await bolnaApiRequest.call(
							this,
							'GET',
							`/executions/${executionId}`,
						);
					} else if (operation === 'getMany') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						const from = this.getNodeParameter('from', i) as string;
						const to = this.getNodeParameter('to', i) as string;
						const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;

						const qs: IDataObject = { from, to, ...filters };

						if (!returnAll) {
							qs.page_size = this.getNodeParameter('limit', i, 20) as number;
							const page = (await bolnaApiRequest.call(
								this,
								'GET',
								`/v2/agent/${agentId}/executions`,
								{},
								qs,
							)) as { data: IDataObject[] };
							responseData = page.data;
						} else {
							const allExecutions: IDataObject[] = [];
							let pageNumber = 1;
							qs.page_size = 50;
							while (true) {
								qs.page_number = pageNumber;
								const page = (await bolnaApiRequest.call(
									this,
									'GET',
									`/v2/agent/${agentId}/executions`,
									{},
									qs,
								)) as { data: IDataObject[]; has_more: boolean };
								allExecutions.push(...page.data);
								if (!page.has_more) break;
								pageNumber++;
							}
							responseData = allExecutions;
						}
					}
				} else if (resource === 'batch') {
					if (operation === 'create') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							fromPhoneNumbers?: string;
							webhookUrl?: string;
							retryConfig?: string;
						};

						const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
						const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

						const fields: MultipartField[] = [
							{ fieldName: 'agent_id', value: agentId },
							{
								fieldName: 'file',
								value: buffer,
								filename: binaryData.fileName || 'recipients.csv',
								contentType: binaryData.mimeType || 'text/csv',
							},
						];
						if (additionalFields.fromPhoneNumbers) {
							for (const number of additionalFields.fromPhoneNumbers
								.split(',')
								.map((n) => n.trim())
								.filter(Boolean)) {
								fields.push({ fieldName: 'from_phone_numbers', value: number });
							}
						}
						if (additionalFields.webhookUrl) {
							fields.push({ fieldName: 'webhook_url', value: additionalFields.webhookUrl });
						}
						if (additionalFields.retryConfig) {
							const retryConfig = parseJsonParameter.call(
								this,
								additionalFields.retryConfig,
								i,
								'Retry Config',
							);
							fields.push({ fieldName: 'retry_config', value: JSON.stringify(retryConfig) });
						}

						responseData = await bolnaApiMultipartRequest.call(this, 'POST', '/batches', fields);
					} else if (operation === 'schedule') {
						const batchId = this.getNodeParameter('batchId', i) as string;
						const scheduledAt = this.getNodeParameter('scheduledAt', i) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							bypassCallGuardrails?: boolean;
						};

						const fields: MultipartField[] = [
							{ fieldName: 'scheduled_at', value: normalizeUtcOffset(scheduledAt) },
							{
								fieldName: 'bypass_call_guardrails',
								value: String(additionalFields.bypassCallGuardrails ?? false),
							},
						];

						responseData = await bolnaApiMultipartRequest.call(
							this,
							'POST',
							`/batches/${batchId}/schedule`,
							fields,
						);
					} else if (operation === 'get') {
						const batchId = this.getNodeParameter('batchId', i) as string;
						responseData = await bolnaApiRequest.call(this, 'GET', `/batches/${batchId}`);
					} else if (operation === 'getMany') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						responseData = await bolnaApiRequest.call(this, 'GET', `/batches/${agentId}/all`);
					}
				} else if (resource === 'workflow') {
					if (operation === 'run') {
						const workflowId = this.getNodeParameter('workflowId', i, undefined, {
							extractValue: true,
						}) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							referenceId?: string;
							mobileNumber?: string;
							name?: string;
							email?: string;
							customFields?: string;
						};

						const body: IDataObject = {};
						if (additionalFields.referenceId) body.reference_id = additionalFields.referenceId;
						if (additionalFields.mobileNumber) body.mobile_number = additionalFields.mobileNumber;
						if (additionalFields.name) body.name = additionalFields.name;
						if (additionalFields.email) body.email = additionalFields.email;
						if (additionalFields.customFields) {
							body.custom_fields = parseJsonParameter.call(
								this,
								additionalFields.customFields,
								i,
								'Custom Fields',
							);
						}

						responseData = await bolnaApiRequest.call(
							this,
							'POST',
							`/workflows/${workflowId}/run`,
							body,
						);
					} else if (operation === 'getExecution') {
						const executionId = this.getNodeParameter('executionId', i) as string;
						responseData = await bolnaApiRequest.call(
							this,
							'GET',
							`/workflow-executions/${executionId}`,
						);
					} else if (operation === 'getMany') {
						const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
						const qs: IDataObject = { ...filters };

						if (!returnAll) {
							qs.limit = this.getNodeParameter('limit', i, 20) as number;
							const page = (await bolnaApiRequest.call(this, 'GET', '/workflows', {}, qs)) as {
								items: IDataObject[];
							};
							responseData = page.items;
						} else {
							const allWorkflows: IDataObject[] = [];
							let offset = 0;
							qs.limit = 100;
							while (true) {
								qs.offset = offset;
								const page = (await bolnaApiRequest.call(this, 'GET', '/workflows', {}, qs)) as {
									items: IDataObject[];
									total: number;
								};
								allWorkflows.push(...page.items);
								offset += page.items.length;
								if (page.items.length === 0 || offset >= page.total) break;
							}
						responseData = allWorkflows;
						}
					}
				} else if (resource === 'agent') {
					if (operation === 'create') {
						const agentName = this.getNodeParameter('agentName', i) as string;
						const welcomeMessage = this.getNodeParameter('welcomeMessage', i) as string;
						const systemPrompt = this.getNodeParameter('systemPrompt', i) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							llmProvider?: string;
							llmModel?: string;
							synthesizerProvider?: string;
							synthesizerConfig?: string;
							transcriberProvider?: string;
							transcriberLanguage?: string;
							telephonyProvider?: string;
							additionalAgentConfig?: string;
						};
						const llmProvider = additionalFields.llmProvider ?? 'openai';
						const llmModel = additionalFields.llmModel ?? 'gpt-5.4-mini';
						const synthesizerProvider = additionalFields.synthesizerProvider ?? 'elevenlabs';
						const synthesizerConfig = parseJsonParameter.call(
							this,
							additionalFields.synthesizerConfig ??
								'{"voice":"Nila","voice_id":"V9LCAAi4tTlqe9JadbCo","model":"eleven_turbo_v2_5"}',
							i,
							'Synthesizer Config',
						);
						const transcriberProvider = additionalFields.transcriberProvider ?? 'deepgram';
						const transcriberLanguage = additionalFields.transcriberLanguage ?? 'en';
						const telephonyProvider = additionalFields.telephonyProvider ?? 'plivo';
						const additionalAgentConfig = parseJsonParameter.call(
							this,
							additionalFields.additionalAgentConfig ?? '{}',
							i,
							'Additional Agent Config',
						);

						const agentConfig: IDataObject = {
							agent_name: agentName,
							agent_welcome_message: welcomeMessage,
							tasks: [
								{
									task_type: 'conversation',
									toolchain: {
										execution: 'sequential',
										pipelines: [['transcriber', 'llm', 'synthesizer']],
									},
									tools_config: {
										llm_agent: {
											agent_type: 'simple_llm_agent',
											agent_flow_type: 'streaming',
											llm_config: {
												provider: llmProvider,
												model: llmModel,
												max_tokens: 150,
												temperature: 1,
											},
										},
										synthesizer: {
											provider: synthesizerProvider,
											provider_config: synthesizerConfig,
											stream: true,
											buffer_size: 250,
											audio_format: 'wav',
										},
										transcriber: {
											provider: transcriberProvider,
											language: transcriberLanguage,
											model: transcriberProvider === 'deepgram' ? 'nova-3' : 'saaras:v4',
											stream: true,
											encoding: 'linear16',
											sampling_rate: 16000,
											endpointing: 250,
										},
										input: { provider: telephonyProvider, format: 'wav' },
										output: { provider: telephonyProvider, format: 'wav' },
									},
								},
							],
							...additionalAgentConfig,
						};

						responseData = await bolnaApiRequest.call(this, 'POST', '/v2/agent', {
							agent_config: agentConfig,
							agent_prompts: { task_1: { system_prompt: systemPrompt } },
						});
					} else if (operation === 'get') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						responseData = await bolnaApiRequest.call(this, 'GET', `/v2/agent/${agentId}`);
					} else if (operation === 'getMany') {
						responseData = await bolnaApiRequest.call(this, 'GET', '/v2/agent/all');
					} else if (operation === 'update') {
						const agentId = this.getNodeParameter('agentId', i, undefined, {
							extractValue: true,
						}) as string;
						const updateFields = this.getNodeParameter('updateFields', i, {}) as {
							agentName?: string;
							welcomeMessage?: string;
							webhookUrl?: string;
							clearWebhookUrl?: boolean;
							telephonyProvider?: string;
							callStartHour?: number;
							callEndHour?: number;
							additionalAgentConfig?: string;
						};

						const agentConfig: IDataObject = {};
						if (updateFields.agentName) agentConfig.agent_name = updateFields.agentName;
						if (updateFields.welcomeMessage) {
							agentConfig.agent_welcome_message = updateFields.welcomeMessage;
						}
						if (updateFields.clearWebhookUrl) {
							agentConfig.webhook_url = null;
						} else if (updateFields.webhookUrl) {
							agentConfig.webhook_url = updateFields.webhookUrl;
						}
						if (updateFields.telephonyProvider) {
							agentConfig.telephony_provider = updateFields.telephonyProvider;
						}
						if (
							updateFields.callStartHour !== undefined ||
							updateFields.callEndHour !== undefined
						) {
							agentConfig.calling_guardrails = {
								...(updateFields.callStartHour !== undefined
									? { call_start_hour: updateFields.callStartHour }
									: {}),
								...(updateFields.callEndHour !== undefined
									? { call_end_hour: updateFields.callEndHour }
									: {}),
							};
						}
						if (updateFields.additionalAgentConfig) {
							Object.assign(
								agentConfig,
								parseJsonParameter.call(
									this,
									updateFields.additionalAgentConfig,
									i,
									'Additional Agent Config',
								),
							);
						}

						responseData = await bolnaApiRequest.call(this, 'PATCH', `/v2/agent/${agentId}`, {
							agent_config: agentConfig,
						});
					}
				} else if (resource === 'workflowCampaign') {
					if (operation === 'create') {
						const workflowId = this.getNodeParameter('workflowId', i, undefined, {
							extractValue: true,
						}) as string;
						const name = this.getNodeParameter('name', i) as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
							version?: number;
							scheduledAt?: string;
						};

						const body: IDataObject = { workflow_id: workflowId, name };
						if (additionalFields.version) body.version = additionalFields.version;
						if (additionalFields.scheduledAt) body.scheduled_at = additionalFields.scheduledAt;

						responseData = await bolnaApiRequest.call(this, 'POST', '/workflow-campaigns', body);
					} else if (operation === 'uploadEntries') {
						const campaignId = this.getNodeParameter('campaignId', i) as string;
						const inputType = this.getNodeParameter('inputType', i) as string;

						if (inputType === 'binaryCsv') {
							const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
							const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);
							responseData = await bolnaApiRawRequest.call(
								this,
								'POST',
								`/workflow-campaigns/${campaignId}/entries`,
								buffer,
								'text/csv',
							);
						} else {
							const entries = JSON.parse(
								this.getNodeParameter('entriesJson', i) as string,
							) as IDataObject[];
							responseData = await bolnaApiRequest.call(
								this,
								'POST',
								`/workflow-campaigns/${campaignId}/entries`,
								entries,
							);
						}
					} else if (['start', 'pause', 'resume', 'abort'].includes(operation)) {
						const campaignId = this.getNodeParameter('campaignId', i) as string;
						responseData = await bolnaApiRequest.call(
							this,
							'POST',
							`/workflow-campaigns/${campaignId}:${operation}`,
							{},
						);
					} else if (operation === 'get') {
						const campaignId = this.getNodeParameter('campaignId', i) as string;
						responseData = await bolnaApiRequest.call(
							this,
							'GET',
							`/workflow-campaigns/${campaignId}`,
						);
					} else if (operation === 'getMany') {
						const page = (await bolnaApiRequest.call(this, 'GET', '/workflow-campaigns')) as {
							items?: IDataObject[];
						};
						responseData = page.items ?? page;
					}
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(responseData),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

function parseJsonParameter(
	this: IExecuteFunctions,
	value: string,
	itemIndex: number,
	fieldLabel: string,
): IDataObject {
	try {
		return JSON.parse(value) as IDataObject;
	} catch {
		throw new NodeOperationError(this.getNode(), `${fieldLabel} must be valid JSON`, {
			itemIndex,
		});
	}
}

/** Bolna rejects the `Z` UTC suffix on batch scheduling; it requires a numeric offset like +00:00. */
function normalizeUtcOffset(isoString: string): string {
	return isoString.endsWith('Z') ? isoString.replace(/Z$/, '+00:00') : isoString;
}
