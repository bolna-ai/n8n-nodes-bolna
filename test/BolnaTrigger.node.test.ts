import type { IHookFunctions, IWebhookFunctions } from 'n8n-workflow';
import { BolnaTrigger } from '../nodes/BolnaTrigger/BolnaTrigger.node';

function createHookContext(agentId: string, webhookUrl: string) {
	const httpRequestWithAuthentication = jest.fn().mockResolvedValue({});
	const ctx = {
		getNodeWebhookUrl: jest.fn().mockReturnValue(webhookUrl),
		getNodeParameter: jest.fn().mockReturnValue(agentId),
		helpers: { httpRequestWithAuthentication },
	};
	return { ctx: ctx as unknown as IHookFunctions, httpRequestWithAuthentication };
}

describe('BolnaTrigger webhookMethods', () => {
	const trigger = new BolnaTrigger();

	it('checkExists always returns false, since Bolna does not expose the configured webhook for read-back', async () => {
		const result = await trigger.webhookMethods.default.checkExists.call(
			{} as unknown as IHookFunctions,
		);
		expect(result).toBe(false);
	});

	it('create sets the agent webhook_url to this node\'s webhook URL', async () => {
		const { ctx, httpRequestWithAuthentication } = createHookContext(
			'agent-1',
			'https://n8n.example.com/webhook/abc',
		);

		const result = await trigger.webhookMethods.default.create.call(ctx);

		expect(result).toBe(true);
		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'PATCH',
				url: 'https://api.bolna.ai/v2/agent/agent-1',
				body: { agent_config: { webhook_url: 'https://n8n.example.com/webhook/abc' } },
			}),
		);
	});

	it('delete clears the agent webhook_url', async () => {
		const { ctx, httpRequestWithAuthentication } = createHookContext('agent-1', '');

		const result = await trigger.webhookMethods.default.delete.call(ctx);

		expect(result).toBe(true);
		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'PATCH',
				url: 'https://api.bolna.ai/v2/agent/agent-1',
				body: { agent_config: { webhook_url: null } },
			}),
		);
	});
});

describe('BolnaTrigger webhook', () => {
	const trigger = new BolnaTrigger();

	function createWebhookContext(body: Record<string, unknown>, statuses: string[]) {
		const returnJsonArray = jest.fn((data: unknown[]) => data.map((d) => ({ json: d })));
		const ctx = {
			getBodyData: jest.fn().mockReturnValue(body),
			getNodeParameter: jest.fn().mockReturnValue(statuses),
			helpers: { returnJsonArray },
		};
		return ctx as unknown as IWebhookFunctions;
	}

	it('triggers the workflow when statuses is empty, regardless of the call status', async () => {
		const ctx = createWebhookContext({ status: 'in-progress' }, []);

		const result = await trigger.webhook.call(ctx);

		expect(result).toEqual({ workflowData: [[{ json: { status: 'in-progress' } }]] });
	});

	it('triggers the workflow when the status is in the selected list', async () => {
		const ctx = createWebhookContext({ status: 'completed' }, ['completed', 'failed']);

		const result = await trigger.webhook.call(ctx);

		expect(result).toEqual({ workflowData: [[{ json: { status: 'completed' } }]] });
	});

	it('does not trigger the workflow when the status is not in the selected list', async () => {
		const ctx = createWebhookContext({ status: 'ringing' }, ['completed', 'failed']);

		const result = await trigger.webhook.call(ctx);

		expect(result).toEqual({});
	});
});
