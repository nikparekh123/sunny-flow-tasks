// The pages and who builds each one. A name that ends in ':' makes one package per company or letter ('company:NVDA').
import type { Build } from './src.ts';
import { home } from './home.ts';
import { blend } from './blend.ts';
import { timevalue } from './timevalue.ts';
import { sundial } from './sundial.ts';
import { forecast } from './forecast.ts';
import { performance } from './performance.ts';
import { perf, perfdays } from './perf.ts';
import { activity } from './activity.ts';
import { research, company } from './research.ts';
import { letters } from './letters.ts';
import { phone } from './phone.ts';
import { rightNow } from './rightnow.ts';
export const PAGES: Record<string, Build> = { home, blend, timevalue, sundial, forecast, performance, perf, perfdays, activity, research, 'company:': company, letters, phone, now: rightNow };
