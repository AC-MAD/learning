/** Which tested generators serve which exam task type. */
import { GENERATORS as R } from './gen/rechner.js';
import { GENERATORS as M } from './gen/mathe.js';
import { GENERATORS as L } from './gen/logistik.js';
import { GENERATORS as E } from './gen/extra.js';
import { GENERATORS as V } from './gen/memory.js';
import { GENERATORS as W } from './gen/bwl.js';

export const GENS = {
  rechner: { 'num-conv': [R.dec2bin, R.bin2hex, R.hex2bin, R.hex2dec], 'twos-comp': [R.twosRange, R.twosEncode], ieee754: [R.ieee754], 'ascii-decode': [R.asciiDecode], 'iso8859-encode': [R.isoEncode], 'addr-len': [R.addressLength], paging: [V.pagingSizes, V.pagingTranslate, V.pageReplacement], 'mem-hier': [V.cacheTime] },
  mathe: { input_output: [M.leontief], gewinnmax_multivar: [M.profitPriceAds, M.profitTwoGoods], produktions_gewinnmax: [M.profitProduction], marktgleichgewicht_erloes: [M.market], elastizitaet: [M.elasticityExp] },
  logistik: { 'LOG-T01': [L.abc], 'LOG-T02': [L.yieldFunction], 'LOG-T05': [L.learningCurve], 'LOG-T06': [L.capacity] },
  bwl: { 'BWL-T06': [E.insolvency], 'BWL-T08': [E.unitCost], 'BWL-T01': [W.liquidityPlan], 'BWL-T05': [W.shares], 'BWL-T14': [W.productivity, W.profitability], 'BWL-T15': [W.experienceCurve], 'BWL-T16': [W.expectedValue] },
  winfo: { caesar: [E.caesar] },
  marketing: { elasticity: [E.elasticityEn], breakeven: [E.breakEvenEn] },
};
