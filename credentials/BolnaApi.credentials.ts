import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class BolnaApi implements ICredentialType {
	name = 'bolnaApi';

	displayName = 'Bolna API';

	icon: Icon = { light: 'file:../icons/bolna.png', dark: 'file:../icons/bolna.dark.png' };

	documentationUrl = 'https://www.bolna.ai/docs/quickstarts/api';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Your Bolna API key. Find it under Settings → API Keys in the Bolna dashboard.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.bolna.ai',
			url: '/v2/agent/all',
			method: 'GET',
		},
	};
}
