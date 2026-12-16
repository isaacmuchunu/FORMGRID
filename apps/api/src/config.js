import {isIP} from 'node:net';
export function loadConfig(overrides={}){const e=process.env;const config={port:Number(e.PORT||3000),host:e.HOST||'127.0.0.1',publicOrigin:e.PUBLIC_ORIGIN||'http://localhost:3000',allowedOrigins:(e.ALLOWED_ORIGINS||'http://localhost:5173,http://127.0.0.1:5173').split(',').map(s=>s.trim()),secureCookie:e.COOKIE_SECURE==='true',googleClientId:e.GOOGLE_CLIENT_ID,googleClientSecret:e.GOOGLE_CLIENT_SECRET,googleRedirectUri:e.GOOGLE_REDIRECT_URI||'http://localhost:3000/api/google/callback',googleTokenKey:e.GOOGLE_TOKEN_KEY,interval:Number(e.SYNC_INTERVAL_MS||3000),emailApiKey:e.RESEND_API_KEY,emailFrom:e.EMAIL_FROM,requireVerifiedEmail:e.REQUIRE_VERIFIED_EMAIL==='true'||e.NODE_ENV==='production',securityKey:e.SECURITY_KEY,s3Bucket:e.S3_BUCKET,s3Region:e.S3_REGION||'us-east-1',s3Endpoint:e.S3_ENDPOINT,s3PathStyle:e.S3_PATH_STYLE==='true',attachmentQuotaBytes:Number(e.ATTACHMENT_QUOTA_BYTES||104857600),clamHost:e.CLAMD_HOST,clamPort:Number(e.CLAMD_PORT||3310),trustedProxyIPs:(e.TRUSTED_PROXY_IPS||'').split(',').map(s=>s.trim()).filter(Boolean),siemUrl:e.SIEM_URL,siemToken:e.SIEM_TOKEN,requireMalwareScan:e.REQUIRE_MALWARE_SCAN==='true'||e.NODE_ENV==='production',...overrides};
 if(e.NODE_ENV==='production'){
  const origin=new URL(config.publicOrigin);
  if(origin.protocol!=='https:'||origin.origin!==config.publicOrigin||!config.secureCookie)throw new Error('Production requires an HTTPS PUBLIC_ORIGIN and COOKIE_SECURE=true');
  if(config.googleClientId&&config.googleRedirectUri!==config.publicOrigin+'/api/google/callback')throw new Error('GOOGLE_REDIRECT_URI must match the production public origin');
 }
 if(!Number.isInteger(config.port)||config.port<0||config.port>65535||!Number.isFinite(config.interval)||config.interval<100)throw new Error('Invalid server port or synchronization interval');
 if(config.s3Endpoint){const endpoint=new URL(config.s3Endpoint);if(!['http:','https:'].includes(endpoint.protocol)||endpoint.username||endpoint.password||(e.NODE_ENV==='production'&&endpoint.protocol!=='https:'))throw new Error('Invalid S3 endpoint; production requires HTTPS')}
 if((config.emailApiKey||config.emailFrom)&&(!config.emailApiKey||!config.emailFrom||!config.securityKey))throw new Error('Resend email requires RESEND_API_KEY, EMAIL_FROM and SECURITY_KEY');
 if(config.securityKey&&Buffer.from(config.securityKey,'base64').length!==32)throw new Error('SECURITY_KEY must be 32 bytes encoded as base64');
 if(!Number.isSafeInteger(config.attachmentQuotaBytes)||config.attachmentQuotaBytes<0)throw new Error('Invalid attachment quota');
 if(!Number.isInteger(config.clamPort)||config.clamPort<1||config.clamPort>65535)throw new Error('Invalid ClamAV port');
 if(!Array.isArray(config.trustedProxyIPs)||config.trustedProxyIPs.some(ip=>!isIP(ip)))throw new Error('TRUSTED_PROXY_IPS must contain exact IP addresses');
 if(config.siemUrl||config.siemToken){if(!config.siemUrl||!config.siemToken)throw new Error('SIEM requires both SIEM_URL and SIEM_TOKEN');const u=new URL(config.siemUrl);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw new Error('SIEM_URL must be an HTTPS collector URL without credentials or fragment');}
 return config;
}
