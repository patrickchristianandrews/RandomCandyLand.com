// Read-only check of the Things and Fun catalog. Run from the repository root:
//   node scripts/freebies-audit.mjs [path/to/offers.json]
// A nonzero exit means the catalog must not be published as it stands.
// This checks structure and dates only. It cannot tell whether an offer is real;
// every listing still has to be confirmed on its official page (docs/FREEBIES-UPDATES.md).
import {readFileSync} from 'node:fs';

const file = process.argv[2] ?? 'public/freebies/offers.json';
const required = ['id','title','category','brand','description','url','sourceUrl','source','costType','region','expiration','checkedAt','status','terms'];
const costTypes = new Set(['No purchase','Giveaway / chance','Eligibility required','Purchase required','Free trial','Shipping required']);
const settings = new Set(['indoor','outdoor','mixed','online']);
const openEnded = new Set(['Ongoing','Not specified','While supplies last']);
const eventCategories = new Set(['Events','Attractions','Events/Attractions','Comedy tickets','Movie tickets','Unique experiences']);
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + 'T12:00:00Z'));
const text = value => typeof value === 'string' && value.trim().length > 0;
const safeUrl = value => { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } };
const eastern = () => {
  const parts = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const pick = type => parts.find(part => part.type === type).value;
  return pick('year') + '-' + pick('month') + '-' + pick('day');
};

try {
  const data = JSON.parse(readFileSync(file,'utf8'));
  const today = eastern(), problems = [], warnings = [], ids = new Set();
  if (!Array.isArray(data.offers)) throw Error('offers must be a list');
  const age = Date.now() - Date.parse(data.updatedAt);
  if (!Number.isFinite(age) || age < -600000) problems.push('updatedAt is missing, invalid or in the future');
  let things = 0, experiences = 0, stale = 0;
  for (const [index, offer] of data.offers.entries()) {
    const name = text(offer?.id) ? offer.id : 'offer #' + index;
    const fail = message => problems.push(name + ': ' + message);
    for (const key of required) if (!text(offer?.[key])) fail('missing ' + key);
    if (ids.has(offer.id)) fail('duplicate id');
    ids.add(offer.id);
    if (text(offer.id) && !/^[a-z0-9][a-z0-9-]*$/.test(offer.id)) fail('id must be lowercase letters, digits and hyphens');
    for (const key of ['url','sourceUrl']) if (text(offer[key]) && !safeUrl(offer[key])) fail(key + ' must be a plain https link');
    if (text(offer.costType) && !costTypes.has(offer.costType)) fail('unknown costType "' + offer.costType + '"');
    if (offer.setting != null && !settings.has(offer.setting)) fail('unknown setting "' + offer.setting + '"');
    if (text(offer.checkedAt) && (!isDate(offer.checkedAt) || offer.checkedAt > today)) fail('checkedAt must be a real date, not in the future');
    if (text(offer.expiration) && !isDate(offer.expiration) && !openEnded.has(offer.expiration)) fail('expiration must be YYYY-MM-DD, Ongoing, Not specified or While supplies last');
    if (isDate(offer.expiration) && offer.expiration < today) fail('expired on ' + offer.expiration + '; remove it');
    if (offer.status === 'Expired' || offer.status === 'Unavailable') fail('marked ' + offer.status + '; remove it');
    if (offer.eventDates != null && (!Array.isArray(offer.eventDates) || offer.eventDates.some(day => !isDate(day)))) fail('eventDates must be a list of YYYY-MM-DD dates');
    if (Array.isArray(offer.eventDates) && offer.eventDates.length && offer.eventDates.every(day => day < today)) fail('every event date has passed; remove it');
    if ((offer.eventStart != null || offer.eventEnd != null) && !(isDate(offer.eventStart) && isDate(offer.eventEnd) && offer.eventStart <= offer.eventEnd)) fail('eventStart and eventEnd must both be dates in order');
    if (isDate(offer.eventEnd) && offer.eventEnd < today) fail('event ended on ' + offer.eventEnd + '; remove it');
    if (offer.eventWeekdays != null && (!Array.isArray(offer.eventWeekdays) || offer.eventWeekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6))) fail('eventWeekdays must be numbers 0 (Sunday) to 6 (Saturday)');
    if (offer.localSuggestion != null && typeof offer.localSuggestion !== 'boolean') fail('localSuggestion must be true or false');
    const event = Boolean(offer.localSuggestion || offer.eventDates?.length || offer.eventStart || offer.eventWeekdays?.length || eventCategories.has(offer.category));
    if (event) experiences++; else things++;
    if (isDate(offer.checkedAt) && (Date.parse(today) - Date.parse(offer.checkedAt)) / 86400000 > 14) { stale++; warnings.push(name + ': last checked ' + offer.checkedAt); }
  }
  if (things < 20) problems.push('only ' + things + ' things listed; the catalog looks cut short');
  if (experiences < 20) problems.push('only ' + experiences + ' experiences listed; the catalog looks cut short');
  const pass = problems.length === 0;
  console.log(JSON.stringify({pass, file, today, updatedAt: data.updatedAt, offers: data.offers.length, things, experiences, notCheckedIn14Days: stale, problems, warnings: warnings.slice(0,40)}, null, 2));
  if (!pass) process.exitCode = 1;
} catch (error) { console.error(error.message); process.exitCode = 2; }
