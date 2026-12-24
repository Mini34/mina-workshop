// Rules for private employer pages. This file never touches the document.
import { linksFor, openPacket, reference } from './selection.js';
import { studyKinds } from './study-models.js';

export const limits = {employer:80, role:80, headline:40, intro:320, start:40, term:40, duty:110, evidence:320, figure:20};
export const labels = ['Measured','Simulated','Work experience','Team project','Coursework'];
export const fileKinds = ['resume','preview'];
const slugRule = /^(?=.{1,40}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const pageFields = ['version','employer','slug','role','headline','intro','topic','picks','study','seed','start','term','matches'];
const matchFields = ['duty','evidence','label','figure','links'];
// Notes from the application that must never reach an employer.
const privateText = [
  [/\b(?:req|requisition)\b[\s.:#-]*(?:id|no|number)?[\s.:#-]*\d{3,}/i,'a requisition number'],
  [/\b(?:job|posting|position)\s*(?:id|no\b|number|#)[\s.:#-]*\d{3,}/i,'a posting number'],
  [/[^\s@]@[^\s@]+\.\w/,'an email address'],
  [/\bhttps?:|\bwww\./i,'a web address'],
  [/\b\d{3}[\s.)-]+\d{3}[\s.-]+\d{4}\b/,'a phone number'],
  [/\$\s?\d[\d,.]*\s*(?:\/|per\b|an\b)\s*(?:h|hr|hour)\b/i,'a pay rate'],
];

export function parseLink(hash) {
  const found = /^#(.+)-([\w-]{21}[AQgw])$/.exec(hash);
  return found && slugRule.test(found[1]) ? {slug:found[1], token:found[2]} : null;
}
function linkFor(name, page, library) {
  if (name === 'about') return {label:'Experience ↗', url:'about.html', event:'case'};
  if (name === 'research') return {label:'Research ↗', url:'research.html', event:'case'};
  const [kind,id,extra] = String(name).split(':');
  if (extra !== undefined || !Object.hasOwn(library.projects,id ?? '') || !Object.hasOwn(library.topics,page.topic)) return null;
  const urls = linksFor(id,page.topic,library);
  if (kind === 'page') return {label:'Project notes ↗', url:urls.page, event:'case'};
  if (kind === 'bench') return {label:'Open in 3D ↗', url:urls.bench, event:'workbench'};
  if (kind === 'code' && urls.github) return {label:'Source code ↗', url:urls.github, event:'github'};
  return null;
}
export function matchLinks(match, page, library) {
  return match.links.map(name => linkFor(name,page,library));
}
export function pageProblems(page, library) {
  const problems = [];
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const fields = (value,names,where) => {
    for (const name of Object.keys(value)) if (!names.includes(name)) problems.push(where+' has an unknown field, '+name);
    for (const name of names) if (!Object.hasOwn(value,name)) problems.push(where+' is missing '+name);
  };
  const text = (value,limit,where) => {
    if (typeof value !== 'string' || !value || value !== value.trim() || /[\u0000-\u001f\u007f]/.test(value))
      return problems.push(where+' needs one line of text');
    if (value.length > limit) problems.push(where+' is '+value.length+' characters, and the limit is '+limit);
    for (const [rule,name] of privateText) if (rule.test(value)) problems.push(where+' contains '+name);
  };
  if (!object(page)) return ['The page is not an object'];
  fields(page,pageFields,'The page');
  if (page.version !== 2) problems.push('version must be 2');
  if (typeof page.slug !== 'string' || !slugRule.test(page.slug)) problems.push('slug needs lowercase letters, numbers and single hyphens');
  for (const name of ['employer','role','intro','start','term']) text(page[name],limits[name],name);
  if (!Array.isArray(page.headline) || page.headline.length !== 2) problems.push('headline needs two parts');
  else page.headline.forEach((part,i) => text(part,limits.headline,'headline part '+(i+1)));
  if (!Object.hasOwn(library.topics,page.topic)) problems.push('topic is not in the catalogue');
  if (!Array.isArray(page.picks) || page.picks.length !== 3 || new Set(page.picks).size !== 3 ||
      !page.picks.every(id => Object.hasOwn(library.projects,id))) problems.push('picks needs three different projects');
  if (!studyKinds.includes(page.study)) problems.push('study is not one of the models');
  if (!Number.isSafeInteger(page.seed) || page.seed < 0 || page.seed > 4294967295) problems.push('seed is not a whole number in range');
  if (!Array.isArray(page.matches) || page.matches.length < 3 || page.matches.length > 4) problems.push('matches needs three or four duties');
  else page.matches.forEach((match,i) => {
    const where = 'match '+(i+1);
    if (!object(match)) return problems.push(where+' is not an object');
    fields(match,matchFields,where);
    for (const name of ['duty','evidence','figure']) text(match[name],limits[name],where+' '+name);
    if (!labels.includes(match.label)) problems.push(where+' label must be one of '+labels.join(', '));
    if (!Array.isArray(match.links) || match.links.length < 1 || match.links.length > 2 || new Set(match.links).size !== match.links.length ||
        !match.links.every(name => linkFor(name,page,library))) problems.push(where+' links must be one or two known pages');
  });
  return problems;
}
// The kind is part of the sealed data, so one file cannot stand in for another.
export async function openFile(token, kind, read) {
  if (!fileKinds.includes(kind)) throw new Error('Unknown file');
  const {raw,ref} = await reference(token);
  return openPacket(raw, await read(ref,kind), ref+':'+kind, 400000);
}
