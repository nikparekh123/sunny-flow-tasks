// The two letters, The Morning (each trading day, 8:00 AM New York) and The Weekend (Saturday, 9:00 AM), written from
// real data for each account's reader. This only writes them, for the page that shows them: nothing here sends anything.
import { add, monday, open, prev, short } from './letters-days.ts';
import { facts, type Kind } from './letters-facts.ts';
import { codeMail, html, plain } from './letters-mail.ts';
import { morning, weekend } from './letters-words.ts';
import { nyParts, type Build } from './src.ts';

export const letters: Build = (src, acct) => {
  const now = nyParts(src.now), today = now.day, version = acct === 'N' ? 'client' : 'owner';
  // the newest Morning: today's from 4:00 AM on a trading day, else the last trading day's
  const m = open(today) && now.min >= 240 ? today : prev(today);
  // the newest Weekend: this Saturday's from 4:00 AM, else the Saturday after the last finished week
  const sat = add(monday(today), 5), w = today > sat || (today === sat && now.min >= 240) ? sat : add(sat, -7);
  const list = ([['morning', m], ['weekend', w]] as [Kind, string][]).map(([kind, day]) => {
    const { letter, subject } = (kind === 'morning' ? morning : weekend)(facts(src, acct, kind, day));
    return { id: kind, kind, version, day, at: `${short(day)}, ${kind === 'morning' ? '8:00' : '9:00'} AM`, subject, preview: letter.preview, html: html(letter), plain: plain(letter) };
  });
  return { list: [...list, { id: 'code', kind: 'code', version, day: today, at: '', subject: 'Your Sunny login code', preview: 'It works for 10 minutes.', html: codeMail('••••••'), plain: '' }] };
};
