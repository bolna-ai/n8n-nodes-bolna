import { randomUUID } from 'node:crypto';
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

export interface MultipartField {
	fieldName: string;
	value: string | Buffer;
	/** Set together with contentType to send this field as a file part. */
	filename?: string;
	contentType?: string;
}

/** Backslash-escapes quotes/backslashes and strips CR/LF, per RFC 2183, to keep a hostile filename or field value from injecting extra multipart parts. */
function escapeHeaderValue(value: string): string {
	return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, '');
}

/**
 * Builds a multipart/form-data body by hand instead of depending on a
 * third-party library — verified n8n community nodes may not ship runtime
 * dependencies.
 */
export function buildMultipartBody(fields: MultipartField[]): { body: Buffer; contentType: string } {
	const boundary = `n8nBolnaFormBoundary${randomUUID().replace(/-/g, '')}`;
	const chunks: Buffer[] = [];

	for (const field of fields) {
		let head = `--${boundary}\r\nContent-Disposition: form-data; name="${escapeHeaderValue(field.fieldName)}"`;
		if (field.filename) {
			head += `; filename="${escapeHeaderValue(field.filename)}"`;
		}
		head += '\r\n';
		if (field.contentType) {
			head += `Content-Type: ${field.contentType}\r\n`;
		}
		head += '\r\n';

		chunks.push(Buffer.from(head, 'utf-8'));
		chunks.push(Buffer.isBuffer(field.value) ? field.value : Buffer.from(field.value, 'utf-8'));
		chunks.push(Buffer.from('\r\n', 'utf-8'));
	}
	chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf-8'));

	return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
}

/** Bolna's /batches endpoints (create + schedule) require multipart/form-data, not JSON. */
export async function bolnaApiMultipartRequest(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	fields: MultipartField[],
): Promise<IDataObject | IDataObject[]> {
	const { body, contentType } = buildMultipartBody(fields);

	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		body,
		headers: { 'Content-Type': contentType },
		json: true,
	};

	return this.helpers.httpRequestWithAuthentication.call(this, 'bolnaApi', options);
}
