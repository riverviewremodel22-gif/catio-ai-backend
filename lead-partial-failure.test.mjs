import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLeadService, CONSENT_VERSION, DRAFT_SITE_ID, SubmissionError } from './lead-submission.mjs';

const payload = () => ({
  requestId: randomUUID(), contactConsent: true, consentVersion: CONSENT_VERSION,
  language: 'en', contactName: 'Synthetic Test', email: 'synthetic@example.test',
  projectType: 'freestanding', widthFeet: 8, depthFeet: 10,
  zipCode: '98660', city: 'Vancouver', numberOfCats: 2
});
const env = {
  WIX_DRAFT_LEADS_ENABLED: 'true', WIX_SITE_ID: DRAFT_SITE_ID,
  WIX_DRAFT_API_KEY: 'synthetic-test-only'
};
const reply = (status, value) => ({ ok: status >= 200 && status < 300, json: async () => value });

test('CRM success followed by CMS failure reports partial failure and never retries automatically', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, method: options.method });
    assert.equal(options.headers['wix-site-id'], DRAFT_SITE_ID);
    if (url.includes('/permissions?')) return reply(200, {
      dataPermissions: { itemRead: 'CMS_EDITOR', itemInsert: 'CMS_EDITOR',
        itemUpdate: 'CMS_EDITOR', itemRemove: 'CMS_EDITOR', specialPermissions: [] }
    });
    if (url.endsWith('/contacts/v5/contacts')) return reply(200, {
      contact: { id: 'synthetic-contact-id', email: { email: 'synthetic@example.test' } }
    });
    if (url.endsWith('/wix-data/v2/items')) return reply(503, { error: 'synthetic failure' });
    throw new Error('Unexpected URL');
  };
  const service = createLeadService({ env, fetchImpl });
  const request = payload();
  await assert.rejects(service.submit(request), error => {
    assert.ok(error instanceof SubmissionError);
    assert.equal(error.status, 502);
    assert.equal(error.code, 'WIX_REQUEST_FAILED');
    assert.equal(error.partial, true);
    return true;
  });
  assert.deepEqual(calls.map(call => new URL(call.url).pathname), [
    '/wix-data/v1/permissions', '/contacts/v5/contacts', '/wix-data/v2/items'
  ]);
  assert.equal(calls.filter(call => call.url.endsWith('/contacts/v5/contacts')).length, 1);
  assert.equal(calls.filter(call => call.url.endsWith('/wix-data/v2/items')).length, 1);
});

test('lead submission remains disabled without explicit draft credentials', async () => {
  const service = createLeadService({ env: {}, fetchImpl: async () => {
    throw new Error('No external call should occur');
  } });
  assert.equal(service.enabled, false);
  await assert.rejects(service.submit(payload()), error => {
    assert.equal(error.code, 'LEADS_NOT_CONNECTED');
    assert.equal(error.partial, false);
    return true;
  });
});
