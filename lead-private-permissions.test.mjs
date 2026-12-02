import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLeadService, CONSENT_VERSION, DRAFT_SITE_ID } from './lead-submission.mjs';

const env = {
  WIX_DRAFT_LEADS_ENABLED: 'true',
  WIX_SITE_ID: DRAFT_SITE_ID,
  WIX_DRAFT_API_KEY: 'synthetic-test-only'
};
const validPayload = () => ({
  requestId: randomUUID(), contactConsent: true, consentVersion: CONSENT_VERSION,
  language: 'en', contactName: 'Synthetic Test', email: 'synthetic@example.test',
  projectType: 'freestanding', widthFeet: 8, depthFeet: 10,
  zipCode: '98660', city: 'Vancouver', numberOfCats: 2
});
const privatePermissions = () => ({
  itemRead: 'CMS_EDITOR', itemInsert: 'CMS_EDITOR',
  itemUpdate: 'CMS_EDITOR', itemRemove: 'CMS_EDITOR', specialPermissions: []
});

test('draft lead submission fails closed if CMS permissions are not strictly private', async t => {
  const scenarios = [
    ['public read', { ...privatePermissions(), itemRead: 'ANYONE' }],
    ['public insert', { ...privatePermissions(), itemInsert: 'ANYONE' }],
    ['public update', { ...privatePermissions(), itemUpdate: 'ANYONE' }],
    ['public remove', { ...privatePermissions(), itemRemove: 'ANYONE' }],
    ['special permission', { ...privatePermissions(), specialPermissions: ['synthetic'] }],
    ['missing permissions', null]
  ];
  for (const [label, permissions] of scenarios) {
    await t.test(label, async () => {
      const paths = [];
      const fetchImpl = async (url, options) => {
        paths.push(new URL(url).pathname);
        assert.equal(options.method, 'GET');
        assert.equal(options.headers['wix-site-id'], DRAFT_SITE_ID);
        return { ok: true, json: async () => ({ dataPermissions: permissions }) };
      };
      const service = createLeadService({ env, fetchImpl });
      await assert.rejects(service.submit(validPayload()), error => {
        assert.equal(error.code, 'PRIVATE_STORAGE_NOT_VERIFIED');
        assert.equal(error.status, 503);
        assert.equal(error.partial, false);
        return true;
      });
      assert.deepEqual(paths, ['/wix-data/v1/permissions']);
    });
  }
});
