import type { ILoadOptionsFunctions } from 'n8n-workflow';
import { getWorkflows } from '../../nodes/Bolna/listSearch/getWorkflows';

function createContext(response: unknown) {
	const httpRequestWithAuthentication = jest.fn().mockResolvedValue(response);
	const ctx = { helpers: { httpRequestWithAuthentication } };
	return { ctx: ctx as unknown as ILoadOptionsFunctions, httpRequestWithAuthentication };
}

describe('getWorkflows', () => {
	it('maps workflow items to name/value results', async () => {
		const { ctx } = createContext({
			items: [
				{ id: 'w1', name: 'Lead Qualification' },
				{ id: 'w2', name: 'Appointment Booking' },
			],
		});

		const result = await getWorkflows.call(ctx);

		expect(result).toEqual({
			results: [
				{ name: 'Lead Qualification', value: 'w1' },
				{ name: 'Appointment Booking', value: 'w2' },
			],
		});
	});

	it('falls back to the workflow id when name is missing', async () => {
		const { ctx } = createContext({ items: [{ id: 'w1', name: '' }] });

		const result = await getWorkflows.call(ctx);

		expect(result).toEqual({ results: [{ name: 'w1', value: 'w1' }] });
	});

	it('returns an empty list when the response has no items', async () => {
		const { ctx } = createContext({});

		const result = await getWorkflows.call(ctx);

		expect(result).toEqual({ results: [] });
	});

	it('passes the filter through as the name query param', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({ items: [] });

		await getWorkflows.call(ctx, 'lead');

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.qs).toEqual({ name: 'lead' });
	});

	it('omits the query param when no filter is given', async () => {
		const { ctx, httpRequestWithAuthentication } = createContext({ items: [] });

		await getWorkflows.call(ctx);

		const options = httpRequestWithAuthentication.mock.calls[0][1];
		expect(options.qs).toEqual({});
	});
});
