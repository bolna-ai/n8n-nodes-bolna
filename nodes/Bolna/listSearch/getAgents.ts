import type { ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { bolnaApiRequest } from '../GenericFunctions';

export async function getAgents(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const agents = (await bolnaApiRequest.call(this, 'GET', '/v2/agent/all')) as Array<{
		id: string;
		agent_name: string;
	}>;

	const results = agents
		.filter((agent) =>
			filter ? agent.agent_name?.toLowerCase().includes(filter.toLowerCase()) : true,
		)
		.map((agent) => ({
			name: agent.agent_name || agent.id,
			value: agent.id,
		}));

	return { results };
}
