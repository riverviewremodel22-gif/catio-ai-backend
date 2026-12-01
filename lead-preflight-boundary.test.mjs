import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLeadService, CONSENT_VERSION, DRAFT_SITE_ID } from './lead-submission.mjs';

const env = {
  WIX_DRAFT_LEADS_ENABLED: 'true',
  WIX_SITE_ID: DRAFT_SITE_ID,
  WIX_DRAFT_API_KEY: 'synthetic-test-only'
};
const valid = () => ({
  requestId: randomUUID(), contactConsent: true, consentVersion: CONSENT_VERSION,
  language: 'en', contactName: 'Synthetic Test', email: 'synthetic@example.test',
  projectType: 'freestanding', widthFeet: 8, depthFeet: 10,
  zipCode: '98660', city: 'Vancouver', numberOfCats: 2
});

test('invalid consent, request ID and photo references never contact Wix', async () => {
  let calls = 0;
  const service = createLeadService({ env, fetchImpl: async () => {
    calls++;
    throw new Error('Wix must not be called');
  } });
  const scenarios = [
    [{ ...valid(), contactConsent: false }, 'CONTACT_CONSENT_REQUIRED'],
    [{ ...valid(), consentVersion: 'obsolete' }, 'CONTACT_CONSENT_REQUIRED'],
    [{ ...valid(), requestId: 'not-a-uuid' }, 'INVALID_REQUEST_ID'],
    [{ ...valid(), language: 'fr' }, 'INVALID_LANGUAGE'],
    [{ ...valid(), photoReferenceIds: ['unverified-photo'] }, 'PHOTO_STORAGE_NOT_CONNECTED'],
    [{ ...valid(), clientPhotoReferences: ['unverified-photo'] }, 'PHOTO_STORAGE_NOT_CONNECTED']
  ];
  for (const [payload, code] of scenarios) {
    await assert.rejects(service.submit(payload), error => {
      assert.equal(error.status, 400);
      assert.equal(error.code, code);
      assert.equal(error.partial, false);
      return true;
    });
  }
  assert.equal(calls, 0);
});
