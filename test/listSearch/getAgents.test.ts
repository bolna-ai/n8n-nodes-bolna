import type { ILoadOptionsFunctions } from 'n8n-workflow';
import { getAgents } from '../../nodes/Bolna/listSearch/getAgents';

function createContext(agents: unknown) {
	const httpRequestWithAuthentication = jest.fn().mockResolvedValue(agents);
	const ctx = { helpers: { httpRequestWithAuthentication } };
	return ctx as unknown as ILoadOptionsFunctions;
}

describe('getAgents', () => {
	it('maps agents to name/value results', async () => {
		const ctx = createContext([
			{ id: 'a1', agent_name: 'Sales Agent' },
			{ id: 'a2', agent_name: 'Support Agent' },
		]);

		const result = await getAgents.call(ctx);

		expect(result).toEqual({
			results: [
				{ name: 'Sales Agent', value: 'a1' },
				{ name: 'Support Agent', value: 'a2' },
			],
		});
	});

	it('falls back to the agent id when agent_name is missing', async () => {
		const ctx = createContext([{ id: 'a1', agent_name: '' }]);

		const result = await getAgents.call(ctx);

		expect(result).toEqual({ results: [{ name: 'a1', value: 'a1' }] });
	});

	it('filters case-insensitively on agent_name', async () => {
		const ctx = createContext([
			{ id: 'a1', agent_name: 'Sales Agent' },
			{ id: 'a2', agent_name: 'Support Agent' },
		]);

		const result = await getAgents.call(ctx, 'sales');

		expect(result).toEqual({ results: [{ name: 'Sales Agent', value: 'a1' }] });
	});

	it('returns no results when nothing matches the filter', async () => {
		const ctx = createContext([{ id: 'a1', agent_name: 'Sales Agent' }]);

		const result = await getAgents.call(ctx, 'billing');

		expect(result).toEqual({ results: [] });
	});
});
