import { BolnaApi } from '../credentials/BolnaApi.credentials';

describe('BolnaApi credentials', () => {
	const credentials = new BolnaApi();

	it('is named bolnaApi', () => {
		expect(credentials.name).toBe('bolnaApi');
	});

	it('declares a required, masked API key property', () => {
		const apiKeyProperty = credentials.properties.find((p) => p.name === 'apiKey');
		expect(apiKeyProperty).toMatchObject({
			type: 'string',
			required: true,
			typeOptions: { password: true },
		});
	});

	it('authenticates with a Bearer token header', () => {
		expect(credentials.authenticate.properties.headers).toEqual({
			Authorization: '=Bearer {{$credentials.apiKey}}',
		});
	});

	it('tests the credential against the agents list endpoint', () => {
		expect(credentials.test.request).toEqual({
			baseURL: 'https://api.bolna.ai',
			url: '/v2/agent/all',
			method: 'GET',
		});
	});
});
