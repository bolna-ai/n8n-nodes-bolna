import type { IExecuteFunctions } from 'n8n-workflow';
import {
	bolnaApiMultipartRequest,
	bolnaApiRawRequest,
	bolnaApiRequest,
} from '../nodes/Bolna/GenericFunctions';

function createContext(response: unknown = {}) {
	const httpRequestWithAuthentication = jest.fn().mockResolvedValue(response);
	const ctx = { helpers: { httpRequestWithAuthentication } };
	return { ctx: ctx as unknown as IExecuteFunctions, httpRequestWithAuthentication };
}

describe('bolnaApiRequest', () => {
	it('builds the request URL from the base URL and endpoint', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({ ok: true });

		await bolnaApiRequest.call(ctx, 'GET', '/v2/agent/all');

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'GET',
				url: 'https://api.bolna.ai/v2/agent/all',
				json: true,
			}),
		);
	});

	it('omits the body when given an empty object', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiRequest.call(ctx, 'GET', '/v2/agent/all', {});

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options).not.toHaveProperty('body');
	});

	it('omits the body when given an empty array', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiRequest.call(ctx, 'POST', '/workflow-campaigns/1/entries', []);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options).not.toHaveProperty('body');
	});

	it('includes a non-empty object body', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiRequest.call(ctx, 'POST', '/call', { agent_id: 'a1' });

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body).toEqual({ agent_id: 'a1' });
	});

	it('includes a non-empty array body', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});
		const entries = [{ name: 'Jane' }];

		await bolnaApiRequest.call(ctx, 'POST', '/workflow-campaigns/1/entries', entries);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.body).toBe(entries);
	});

	it('forwards the query string', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiRequest.call(ctx, 'GET', '/workflows', {}, { name: 'sales' });

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.qs).toEqual({ name: 'sales' });
	});

	it('resolves with the response from the underlying request', async () => {
		const { ctx } = createContext({ id: 'exec-1' });

		const result = await bolnaApiRequest.call(ctx, 'GET', '/executions/exec-1');

		expect(result).toEqual({ id: 'exec-1' });
	});
});

describe('bolnaApiRawRequest', () => {
	it('sends the buffer as the body with the given content type', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});
		const buffer = Buffer.from('name,phone\nJane,+1234567890');

		await bolnaApiRawRequest.call(
			ctx as unknown as IExecuteFunctions,
			'POST',
			'/workflow-campaigns/1/entries',
			buffer,
			'text/csv',
		);

		expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
			'bolnaApi',
			expect.objectContaining({
				method: 'POST',
				url: 'https://api.bolna.ai/workflow-campaigns/1/entries',
				body: buffer,
				headers: { 'Content-Type': 'text/csv' },
				json: true,
			}),
		);
	});
});

describe('bolnaApiMultipartRequest', () => {
	it('builds a multipart body containing each field, with a matching Content-Type boundary', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiMultipartRequest.call(ctx as unknown as IExecuteFunctions, 'POST', '/batches', [
			{ fieldName: 'agent_id', value: 'agent-1' },
			{ fieldName: 'file', value: Buffer.from('name,phone\nJane,+1'), filename: 'r.csv', contentType: 'text/csv' },
		]);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.method).toBe('POST');
		expect(options.url).toBe('https://api.bolna.ai/batches');
		expect(options.json).toBe(true);

		const contentType = options.headers['Content-Type'] as string;
		const boundaryMatch = contentType.match(/^multipart\/form-data; boundary=(.+)$/);
		expect(boundaryMatch).not.toBeNull();

		const body = (options.body as Buffer).toString('utf-8');
		expect(body).toContain('Content-Disposition: form-data; name="agent_id"');
		expect(body).toContain('agent-1');
		expect(body).toContain('Content-Disposition: form-data; name="file"; filename="r.csv"');
		expect(body).toContain('Content-Type: text/csv');
		expect(body).toContain('name,phone\nJane,+1');
		expect(body.trim().endsWith(`--${boundaryMatch![1]}--`)).toBe(true);
	});

	it('escapes quotes and strips CR/LF from field names and filenames', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({});

		await bolnaApiMultipartRequest.call(ctx as unknown as IExecuteFunctions, 'POST', '/batches', [
			{ fieldName: 'file', value: Buffer.from('x'), filename: 'evil".csv\r\nX-Injected: 1' },
		]);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		const body = (options.body as Buffer).toString('utf-8');
		expect(body).toContain('filename="evil\\".csvX-Injected: 1"');
		expect(body).not.toContain('\r\nX-Injected');
	});
});
