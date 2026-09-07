import type { IExecuteFunctions } from 'n8n-workflow';
import { Bolna } from '../nodes/Bolna/Bolna.node';

type Params = Record<string, unknown>;

function createContext(
	params: Params,
	options: { continueOnFail?: boolean; items?: unknown[] } = {},
) {
	const httpRequestWithAuthentication = jest.fn().mockResolvedValue({});
	const assertBinaryData = jest.fn().mockReturnValue({ fileName: 'recipients.csv', mimeType: 'text/csv' });
	const getBinaryDataBuffer = jest.fn().mockResolvedValue(Buffer.from('name,phone\nJane,+1234567890'));

	const ctx = {
		getInputData: jest.fn().mockReturnValue(options.items ?? [{ json: {} }]),
		getNodeParameter: jest.fn((name: string, _itemIndex: number, fallback?: unknown) => {
			if (Object.prototype.hasOwnProperty.call(params, name)) return params[name];
			return fallback;
		}),
		getNode: jest.fn().mockReturnValue({ name: 'Bolna', type: 'n8n-nodes-bolna.bolna' }),
		continueOnFail: jest.fn().mockReturnValue(options.continueOnFail ?? false),
		helpers: {
			httpRequestWithAuthentication,
			returnJsonArray: jest.fn((data: unknown) =>
				Array.isArray(data) ? data.map((d) => ({ json: d })) : [{ json: data }],
			),
			constructExecutionMetaData: jest.fn((data: unknown) => data),
			assertBinaryData,
			getBinaryDataBuffer,
		},
	};

	return { ctx: ctx as unknown as IExecuteFunctions, httpRequestWithAuthentication };
}

/** Parses the hand-rolled multipart body built by bolnaApiMultipartRequest back into name/value pairs for assertions. */
function parseMultipartFields(options: {
	body: Buffer;
	headers: Record<string, string>;
}): Array<{ name: string; value: string }> {
	const boundary = options.headers['Content-Type'].match(/boundary=(.+)$/)![1];
	const text = options.body.toString('utf-8');
	return text
		.split(`--${boundary}`)
		.map((part) => part.trim())
		.filter((part) => part && part !== '--')
		.map((part) => {
			const name = part.match(/name="([^"]*)"/)?.[1] ?? '';
			const value = part.split('\r\n\r\n').slice(1).join('\r\n\r\n');
			return { name, value };
		});
}

describe('Bolna.execute — call resource', () => {
	const node = new Bolna();

	it('makeCall posts the recipient and optional fields to /call', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'call',
			operation: 'makeCall',
			agentId: 'agent-1',
			recipientPhoneNumber: '+1234567890',
			additionalFields: {
				fromPhoneNumber: '+1999999999',
				scheduledAt: '2026-01-01T00:00:00Z',
				userData: '{"campaign":"spring"}',
				bypassCallGuardrails: true,
			},
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/call',
				body: {
					agent_id: 'agent-1',
					recipient_phone_number: '+1234567890',
					from_phone_number: '+1999999999',
					scheduled_at: '2026-01-01T00:00:00Z',
					user_data: { campaign: 'spring' },
					bypass_call_guardrails: true,
				},
			}),
		);
	});

	it('makeCall omits optional fields when not provided', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'call',
			operation: 'makeCall',
			agentId: 'agent-1',
			recipientPhoneNumber: '+1234567890',
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body).toEqual({
			agent_id: 'agent-1',
			recipient_phone_number: '+1234567890',
		});
	});

	it('makeCall throws a descriptive error when User Data is not valid JSON', async () => {
		const { ctx } = createContext({
			resource: 'call',
			operation: 'makeCall',
			agentId: 'agent-1',
			recipientPhoneNumber: '+1234567890',
			additionalFields: { userData: '{not valid json' },
		});

		await expect(node.execute.call(ctx)).rejects.toThrow('User Data must be valid JSON');
	});

	it('get fetches the execution by id', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'call',
			operation: 'get',
			executionId: 'exec-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'GET', url: 'https://api.bolna.ai/executions/exec-1' }),
		);
	});

	it('getMany with returnAll false fetches a single page using the limit as page_size', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'call',
			operation: 'getMany',
			agentId: 'agent-1',
			from: '2026-01-01',
			to: '2026-01-31',
			returnAll: false,
			limit: 10,
		});
		httpRequestWithAuthentication.mockResolvedValue({ data: [{ id: 'e1' }, { id: 'e2' }] });

		const result = await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.qs).toEqual({ from: '2026-01-01', to: '2026-01-31', page_size: 10 });
		expect(result[0]).toEqual([{ json: { id: 'e1' } }, { json: { id: 'e2' } }]);
	});

	it('getMany with returnAll true pages until has_more is false', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'call',
			operation: 'getMany',
			agentId: 'agent-1',
			from: '2026-01-01',
			to: '2026-01-31',
			returnAll: true,
		});
		// The loop reuses the same `qs` object across iterations (mutating
		// `page_number` in place), so snapshot it synchronously on each call
		// rather than reading it back from `mock.calls` after the fact.
		const pageNumbersSeen: unknown[] = [];
		const responses = [
			{ data: [{ id: 'e1' }], has_more: true },
			{ data: [{ id: 'e2' }], has_more: false },
		];
		httpRequestWithAuthentication.mockImplementation((_credType: string, options: { qs: { page_number: unknown } }) => {
			pageNumbersSeen.push(options.qs.page_number);
			return Promise.resolve(responses[pageNumbersSeen.length - 1]);
		});

		const result = await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(2);
		expect(pageNumbersSeen).toEqual([1, 2]);
		expect(result[0]).toEqual([{ json: { id: 'e1' } }, { json: { id: 'e2' } }]);
	});
});

describe('Bolna.execute — batch resource', () => {
	const node = new Bolna();

	it('create uploads the recipients CSV plus optional multipart fields', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'batch',
			operation: 'create',
			agentId: 'agent-1',
			binaryPropertyName: 'data',
			additionalFields: {
				fromPhoneNumbers: '+1111111111, +1222222222',
				webhookUrl: 'https://example.com/hook',
				retryConfig: '{"max_attempts":3}',
			},
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'POST', url: 'https://api.bolna.ai/batches' }),
		);
		const options = httpRequestWithAuthentication.mock.calls[0][1];
		const fields = parseMultipartFields(options);
		expect(fields).toEqual(
			expect.arrayContaining([
				{ name: 'agent_id', value: 'agent-1' },
				{ name: 'from_phone_numbers', value: '+1111111111' },
				{ name: 'from_phone_numbers', value: '+1222222222' },
				{ name: 'webhook_url', value: 'https://example.com/hook' },
				{ name: 'retry_config', value: JSON.stringify({ max_attempts: 3 }) },
			]),
		);
		const fileField = fields.find((f) => f.name === 'file');
		expect(fileField?.value).toContain('name,phone\nJane,+1234567890');
	});

	it('schedule normalizes a trailing Z offset to +00:00', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'batch',
			operation: 'schedule',
			batchId: 'batch-1',
			scheduledAt: '2026-01-01T09:00:00Z',
		});

		await node.execute.call(ctx);

		const fields = parseMultipartFields(httpRequestWithAuthentication.mock.calls[0][1]);
		expect(fields).toEqual(
			expect.arrayContaining([
				{ name: 'scheduled_at', value: '2026-01-01T09:00:00+00:00' },
				{ name: 'bypass_call_guardrails', value: 'false' },
			]),
		);
	});

	it('schedule leaves a non-Z offset unchanged', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'batch',
			operation: 'schedule',
			batchId: 'batch-1',
			scheduledAt: '2026-01-01T09:00:00+05:30',
			additionalFields: { bypassCallGuardrails: true },
		});

		await node.execute.call(ctx);

		const fields = parseMultipartFields(httpRequestWithAuthentication.mock.calls[0][1]);
		expect(fields).toEqual(
			expect.arrayContaining([
				{ name: 'scheduled_at', value: '2026-01-01T09:00:00+05:30' },
				{ name: 'bypass_call_guardrails', value: 'true' },
			]),
		);
	});

	it('get fetches the batch by id', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'batch',
			operation: 'get',
			batchId: 'batch-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'GET', url: 'https://api.bolna.ai/batches/batch-1' }),
		);
	});

	it('getMany fetches all batches for the agent', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'batch',
			operation: 'getMany',
			agentId: 'agent-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'GET', url: 'https://api.bolna.ai/batches/agent-1/all' }),
		);
	});
});

describe('Bolna.execute — workflow resource', () => {
	const node = new Bolna();

	it('run posts optional fields, parsing Custom Fields as JSON', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflow',
			operation: 'run',
			workflowId: 'wf-1',
			additionalFields: {
				referenceId: 'ref-1',
				mobileNumber: '+1234567890',
				name: 'Jane',
				email: 'jane@example.com',
				customFields: '{"plan":"pro"}',
			},
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/workflows/wf-1/run',
				body: {
					reference_id: 'ref-1',
					mobile_number: '+1234567890',
					name: 'Jane',
					email: 'jane@example.com',
					custom_fields: { plan: 'pro' },
				},
			}),
		);
	});

	it('getExecution fetches the workflow execution by id', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflow',
			operation: 'getExecution',
			executionId: 'wexec-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'GET',
				url: 'https://api.bolna.ai/workflow-executions/wexec-1',
			}),
		);
	});

	it('getMany with returnAll true pages by offset until the total is reached', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflow',
			operation: 'getMany',
			returnAll: true,
		});
		httpRequestWithAuthentication
			.mockResolvedValueOnce({ items: [{ id: 'w1' }], total: 2 })
			.mockResolvedValueOnce({ items: [{ id: 'w2' }], total: 2 });

		const result = await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(2);
		expect(result[0]).toEqual([{ json: { id: 'w1' } }, { json: { id: 'w2' } }]);
	});
});

describe('Bolna.execute — agent resource', () => {
	const node = new Bolna();

	it('create builds the nested agent_config with the deepgram transcriber model', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'create',
			agentName: 'Sales Agent',
			welcomeMessage: 'Hi there',
			systemPrompt: 'You are a helpful sales agent.',
			additionalFields: {
				llmProvider: 'openai',
				llmModel: 'gpt-4.1-mini',
				synthesizerProvider: 'elevenlabs',
				synthesizerConfig: '{"voice_id":"v1"}',
				transcriberProvider: 'deepgram',
				transcriberLanguage: 'en',
				telephonyProvider: 'twilio',
			},
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.url).toBe('https://api.bolna.ai/v2/agent');
		expect(options.body.agent_prompts).toEqual({
			task_1: { system_prompt: 'You are a helpful sales agent.' },
		});
		const toolsConfig = options.body.agent_config.tasks[0].tools_config;
		expect(toolsConfig.transcriber.model).toBe('nova-3');
		expect(toolsConfig.llm_agent.llm_config).toMatchObject({
			provider: 'openai',
			model: 'gpt-4.1-mini',
		});
		expect(toolsConfig.synthesizer.provider_config).toEqual({ voice_id: 'v1' });
	});

	it('create applies defaults when Additional Fields is left empty', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'create',
			agentName: 'Sales Agent',
			welcomeMessage: 'Hi there',
			systemPrompt: 'You are a helpful sales agent.',
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		const toolsConfig = options.body.agent_config.tasks[0].tools_config;
		expect(toolsConfig.llm_agent.llm_config).toMatchObject({
			provider: 'openai',
			model: 'gpt-5.4-mini',
		});
		expect(toolsConfig.synthesizer.provider).toBe('elevenlabs');
		expect(toolsConfig.transcriber.provider).toBe('deepgram');
		expect(toolsConfig.transcriber.model).toBe('nova-3');
		expect(toolsConfig.input.provider).toBe('plivo');
	});

	it('create falls back to the saaras transcriber model for non-deepgram providers', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'create',
			agentName: 'Sales Agent',
			welcomeMessage: 'Hi there',
			systemPrompt: 'You are a helpful sales agent.',
			additionalFields: {
				llmProvider: 'openai',
				llmModel: 'gpt-4.1-mini',
				synthesizerProvider: 'elevenlabs',
				synthesizerConfig: '{}',
				transcriberProvider: 'sarvam',
				transcriberLanguage: 'hi',
				telephonyProvider: 'twilio',
			},
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body.agent_config.tasks[0].tools_config.transcriber.model).toBe('saaras:v4');
	});

	it('create merges Additional Agent Config into the top-level agent_config', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'create',
			agentName: 'Sales Agent',
			welcomeMessage: 'Hi there',
			systemPrompt: 'Prompt',
			additionalFields: {
				llmProvider: 'openai',
				llmModel: 'gpt-4.1-mini',
				synthesizerProvider: 'elevenlabs',
				synthesizerConfig: '{}',
				transcriberProvider: 'deepgram',
				transcriberLanguage: 'en',
				telephonyProvider: 'twilio',
				additionalAgentConfig: '{"agent_type":"custom"}',
			},
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body.agent_config.agent_type).toBe('custom');
	});

	it('get fetches the agent by id', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'get',
			agentId: 'agent-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'GET', url: 'https://api.bolna.ai/v2/agent/agent-1' }),
		);
	});

	it('getMany lists all agents', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'getMany',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({ method: 'GET', url: 'https://api.bolna.ai/v2/agent/all' }),
		);
	});

	it('update: clearWebhookUrl takes precedence over a provided webhookUrl', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'update',
			agentId: 'agent-1',
			updateFields: { clearWebhookUrl: true, webhookUrl: 'https://example.com/hook' },
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body.agent_config.webhook_url).toBeNull();
	});

	it('update: sets calling_guardrails from callStartHour and callEndHour', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'update',
			agentId: 'agent-1',
			updateFields: { callStartHour: 9, callEndHour: 18 },
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body.agent_config.calling_guardrails).toEqual({
			call_start_hour: 9,
			call_end_hour: 18,
		});
	});

	it('update: builds an empty agent_config when no fields are set', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'update',
			agentId: 'agent-1',
		});

		await node.execute.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body).toEqual({ agent_config: {} });
	});
});

describe('Bolna.execute — workflowCampaign resource', () => {
	const node = new Bolna();

	it('create posts the workflow id, name, and optional fields', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'create',
			workflowId: 'wf-1',
			name: 'Spring Campaign',
			additionalFields: { version: 2, scheduledAt: '2026-02-01T00:00:00Z' },
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/workflow-campaigns',
				body: { workflow_id: 'wf-1', name: 'Spring Campaign', version: 2, scheduled_at: '2026-02-01T00:00:00Z' },
			}),
		);
	});

	it('uploadEntries sends the raw CSV buffer for binaryCsv input', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'uploadEntries',
			campaignId: 'camp-1',
			inputType: 'binaryCsv',
			binaryPropertyName: 'data',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/workflow-campaigns/camp-1/entries',
				headers: { 'Content-Type': 'text/csv' },
			}),
		);
	});

	it('uploadEntries parses and sends JSON entries', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'uploadEntries',
			campaignId: 'camp-1',
			inputType: 'json',
			entriesJson: '[{"name":"Jane"}]',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/workflow-campaigns/camp-1/entries',
				body: [{ name: 'Jane' }],
			}),
		);
	});

	it.each(['start', 'pause', 'resume', 'abort'])(
		'%s posts to the campaign action endpoint',
		async (operation) => {
			const { ctx, httpRequestWithAuthentication } = createContext({
				resource: 'workflowCampaign',
				operation,
				campaignId: 'camp-1',
			});

			await node.execute.call(ctx);

			expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
				'bolnaApi',
				expect.objectContaining({
					method: 'POST',
					url: `https://api.bolna.ai/workflow-campaigns/camp-1:${operation}`,
				}),
			);
		},
	);

	it('get fetches the campaign by id', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'get',
			campaignId: 'camp-1',
		});

		await node.execute.call(ctx);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'GET',
				url: 'https://api.bolna.ai/workflow-campaigns/camp-1',
			}),
		);
	});

	it('getMany returns the items array when present', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'getMany',
		});
		httpRequestWithAuthentication.mockResolvedValue({ items: [{ id: 'camp-1' }] });

		const result = await node.execute.call(ctx);

		expect(result[0]).toEqual([{ json: { id: 'camp-1' } }]);
	});

	it('getMany falls back to the raw page when there is no items key', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'workflowCampaign',
			operation: 'getMany',
		});
		httpRequestWithAuthentication.mockResolvedValue({ id: 'camp-1' });

		const result = await node.execute.call(ctx);

		expect(result[0]).toEqual([{ json: { id: 'camp-1' } }]);
	});
});

describe('Bolna.execute — error handling', () => {
	const node = new Bolna();

	it('rethrows as a NodeOperationError when continueOnFail is false', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({
			resource: 'agent',
			operation: 'get',
			agentId: 'agent-1',
		});
		httpRequestWithAuthentication.mockRejectedValue(new Error('boom'));

		await expect(node.execute.call(ctx)).rejects.toThrow('boom');
	});

	it('collects the error per item when continueOnFail is true', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext(
			{ resource: 'agent', operation: 'get', agentId: 'agent-1' },
			{ continueOnFail: true },
		);
		httpRequestWithAuthentication.mockRejectedValue(new Error('boom'));

		const result = await node.execute.call(ctx);

		expect(result[0]).toEqual([{ json: { error: 'boom' }, pairedItem: { item: 0 } }]);
	});
});
