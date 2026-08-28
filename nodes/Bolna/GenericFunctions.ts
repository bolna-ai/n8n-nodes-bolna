import type FormData from 'form-data';
import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

const BASE_URL = 'https://api.bolna.ai';

export async function bolnaApiRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body: IDataObject | IDataObject[] = {},
	qs: IDataObject = {},
): Promise<IDataObject | IDataObject[]> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		qs,
		json: true,
	};

	if (Array.isArray(body) ? body.length : Object.keys(body).length) {
		options.body = body;
	}

	return this.helpers.httpRequestWithAuthentication.call(this, 'bolnaApi', options);
}

/**
 * For endpoints that take a raw request body instead of JSON, e.g. Bolna's
 * workflow-campaign entries upload, which accepts a bare `text/csv` body.
 */
export async function bolnaApiRawRequest(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body: Buffer,
	contentType: string,
): Promise<IDataObject | IDataObject[]> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		body,
		headers: { 'Content-Type': contentType },
		json: true,
	};

	return this.helpers.httpRequestWithAuthentication.call(this, 'bolnaApi', options);
}

/**
 * Bolna's /batches endpoints (create + schedule) require multipart/form-data,
 * not JSON. `form-data` ships as a transitive dependency of n8n's own HTTP
 * client stack, so it is available at runtime without this package declaring
 * its own runtime dependency.
 */
export async function bolnaApiMultipartRequest(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	formData: FormData,
): Promise<IDataObject | IDataObject[]> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		body: formData,
		headers: {
			...formData.getHeaders(),
		},
		json: true,
	};

	return this.helpers.httpRequestWithAuthentication.call(this, 'bolnaApi', options);
}
