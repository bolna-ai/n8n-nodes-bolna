import type { ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { bolnaApiRequest } from '../GenericFunctions';

export async function getWorkflows(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const qs = filter ? { name: filter } : {};
	const response = (await bolnaApiRequest.call(this, 'GET', '/workflows', {}, qs)) as {
		items: Array<{ id: string; name: string }>;
	};

	const results = (response.items || []).map((workflow) => ({
		name: workflow.name || workflow.id,
		value: workflow.id,
	}));

	return { results };
}
