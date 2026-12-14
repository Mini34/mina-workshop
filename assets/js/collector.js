// Only a publishable project key is bundled. The public client cannot read entries.
const base = 'https://amugjqxovsskufqtztml.supabase.co/functions/v1/workshop';
const publishable = 'sb_publishable_9R3O1pZPMeEFAtNaLZRYHQ_Wk4G8hRt';
export function endpointFor(action, origin = location.origin, path = globalThis.location?.pathname) {
  if (action === 'collect' && origin === 'https://mini34.github.io' &&
      /^\/signal-and-self\/(?:research|projects|pico|ut-wind|about|contact)\.html$/.test(path)) {
    return base + '/collect';
  }
  if (origin === 'https://minasoliman.ca') return base + '/' + action;
  if (action === 'sign' && /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin)) return origin + '/sign';
  return null;
}
export function requestHeaders(url) {
  const headers = {'Content-Type':'application/json'};
  if (String(url).startsWith(base + '/')) headers.apikey = publishable;
  return headers;
}
export function cleanName(value) {
  const name = value.normalize('NFC').trim();
  return /^\p{L}[\p{L}\p{M} .’'\-]{0,31}$/u.test(name) ? name : '';
}
export async function signBook(name, entryId) {
  const endpoint = endpointFor('sign');
  if (!endpoint || !cleanName(name)) return false;
  try {
    const saved = await fetch(endpoint, {
      method:'POST', headers:requestHeaders(endpoint), credentials:'omit',
      referrerPolicy:'no-referrer', redirect:'error', signal:AbortSignal.timeout(12000),
      body:JSON.stringify({first_name:cleanName(name),entry_id:entryId}),
    });
    return saved.status === 204;
  } catch { return false; }
}
