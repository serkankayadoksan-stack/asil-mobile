import test from 'node:test';import assert from 'node:assert/strict';import {publicOrigin} from './origin.mjs';
test('production origin unchanged',()=>assert.equal(publicOrigin({VERCEL_ENV:'production',VERCEL_URL:'preview.vercel.app',ASIL_PUBLIC_ORIGIN:'https://eonasiltalk.vercel.app'}),'https://eonasiltalk.vercel.app'));
test('preview binds only the deployment hostname',()=>assert.equal(publicOrigin({VERCEL_ENV:'preview',VERCEL_URL:'test-123.vercel.app',ASIL_PUBLIC_ORIGIN:'https://other.example'}),'https://test-123.vercel.app'));
for(const host of ['example.com','example.vercel.app.evil.test','a.vercel.app/x','https://a.vercel.app','a.vercel.app:443','a@b.vercel.app',''])test('invalid preview hostname denied',()=>assert.equal(publicOrigin({VERCEL_ENV:'preview',VERCEL_URL:host}),''));
