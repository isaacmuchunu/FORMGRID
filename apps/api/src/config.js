export function loadConfig(overrides={}){const e=process.env;const config={port:Number(e.PORT||3000),host:e.HOST||'127.0.0.1',publicOrigin:e.PUBLIC_ORIGIN||'http://localhost:3000',allowedOrigins:(e.ALLOWED_ORIGINS||'http://localhost:5173,http://127.0.0.1:5173').split(',').map(s=>s.trim()),secureCookie:e.COOKIE_SECURE==='true',googleClientId:e.GOOGLE_CLIENT_ID,googleClientSecret:e.GOOGLE_CLIENT_SECRET,googleRedirectUri:e.GOOGLE_REDIRECT_URI||'http://localhost:3000/api/google/callback',googleTokenKey:e.GOOGLE_TOKEN_KEY,interval:Number(e.SYNC_INTERVAL_MS||3000),emailApiKey:e.RESEND_API_KEY,emailFrom:e.EMAIL_FROM,requireVerifiedEmail:e.REQUIRE_VERIFIED_EMAIL==='true'||e.NODE_ENV==='production',...overrides};
 if(e.NODE_ENV==='production'){
  const origin=new URL(config.publicOrigin);
  if(origin.protocol!=='https:'||origin.origin!==config.publicOrigin||!config.secureCookie)throw new Error('Production requires an HTTPS PUBLIC_ORIGIN and COOKIE_SECURE=true');
  if(config.googleClientId&&config.googleRedirectUri!==config.publicOrigin+'/api/google/callback')throw new Error('GOOGLE_REDIRECT_URI must match the production public origin');
 }
 if(!Number.isInteger(config.port)||config.port<0||config.port>65535||!Number.isFinite(config.interval)||config.interval<100)throw new Error('Invalid server port or synchronization interval');
 return config;
}
