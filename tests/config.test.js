import test from 'node:test';
import assert from 'node:assert/strict';
import {loadConfig} from '../apps/api/src/config.js';

test('production rejects insecure cookies and insecure or malformed public origins',()=>{
 const old=process.env.NODE_ENV;process.env.NODE_ENV='production';
 try{
  assert.throws(()=>loadConfig({publicOrigin:'http://example.com',secureCookie:true}),/HTTPS/);
  assert.throws(()=>loadConfig({publicOrigin:'https://example.com',secureCookie:false}),/HTTPS/);
  assert.throws(()=>loadConfig({publicOrigin:'https://example.com/path',secureCookie:true}),/HTTPS/);
  assert.throws(()=>loadConfig({publicOrigin:'https://example.com',secureCookie:true,googleClientId:'test',googleRedirectUri:'http://localhost/callback'}),/GOOGLE_REDIRECT_URI/);
  assert.equal(loadConfig({publicOrigin:'https://example.com',secureCookie:true,googleClientId:undefined}).secureCookie,true);
 }finally{if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old}
});
