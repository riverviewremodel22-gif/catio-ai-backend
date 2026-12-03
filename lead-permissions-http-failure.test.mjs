import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLeadService, CONSENT_VERSION, DRAFT_SITE_ID } from './lead-submission.mjs';

const env = {
  WIX_DRAFT_LEADS_ENABLED: 'true',
  WIX_SITE_ID: DRAFT_SITE_ID,
  WIX_DRAFT_API_KEY: 'synthetic-test-only'
};
const payload = () => ({
  requestId: randomUUID(), contactConsent: true, consentVersion: CONSENT_VERSION,
  language: 'en', contactName: 'Synthetic Test', email: 'synthetic@example.test',
  projectType: 'freestanding', widthFeet: 8, depthFeet: 10,
  zipCode: '98660', city: 'Vancouver', numberOfCats: 2
});

test('Wix permissions endpoint failure prevents CRM and CMS writes', async t => {
  for (const status of [401, 403, 500]) {
    await t.test('permissions HTTP ' + status, async () => {
      const calls = [];
      const fetchImpl = async (url, options) => {
        calls.push({ pathname: new URL(url).pathname, method: options.method });
        assert.equal(options.headers['wix-site-id'], DRAFT_SITE_ID);
        return { ok: false, status, json: async () => ({}) };
      };
      const service = createLeadService({ env, fetchImpl });
      await assert.rejects(service.submit(payload()), error => {
        assert.equal(error.code, 'WIX_REQUEST_FAILED');
        assert.equal(error.status, 502);
        assert.equal(error.partial, false);
        return true;
      });
      assert.deepEqual(calls, [{ pathname: '/wix-data/v1/permissions', method: 'GET' }]);
    });
  }
});
