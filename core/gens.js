/** Which tested generators serve which exam task type. */
import { GENERATORS as R } from './gen/rechner.js';
import { GENERATORS as M } from './gen/mathe.js';
import { GENERATORS as L } from './gen/logistik.js';
import { GENERATORS as E } from './gen/extra.js';
import { GENERATORS as V } from './gen/memory.js';
import { GENERATORS as W } from './gen/bwl.js';
import { GENERATORS as N } from './gen/mathe2.js';
import { GENERATORS as K } from './gen/logistik2.js';
import { GENERATORS as Q } from './gen/mathe3.js';
import { GENERATORS as X } from './gen/neu.js';
import { GENERATORS as P } from './gen/bwl2.js';

export const GENS = {
  rechner: { 'num-conv': [R.dec2bin, R.bin2hex, R.hex2bin, R.hex2dec], 'twos-comp': [R.twosRange, R.twosEncode], ieee754: [R.ieee754], 'ascii-decode': [R.asciiDecode], 'iso8859-encode': [R.isoEncode], 'addr-len': [R.addressLength], paging: [V.pagingSizes, V.pagingTranslate, V.pageReplacement], 'mem-hier': [V.cacheTime], 'page-repl': [V.pageReplacement, X.teff], 'num-more': [X.octal, X.fraction, X.addBase], signed: [X.signedForms], 'ieee-back': [X.ieeeDecode], utf8: [X.utf8Encode], 'sched-times': [X.schedule] },
  mathe: { input_output: [M.leontief], gewinnmax_multivar: [M.profitPriceAds, M.profitTwoGoods], produktions_gewinnmax: [M.profitProduction], marktgleichgewicht_erloes: [M.market, N.erloesMax], elastizitaet: [M.elasticityExp, N.elasticityLinear, Q.elasticityRange], betriebsminimum_optimum: [N.betriebsminimum, Q.betriebsoptimum], lgs_inverse: [N.lgs3], extrema_1var: [N.extremaCubic], flaechenberechnung: [N.area], 'kurvendiskussion_lücken': [N.gaps], oek_begriffe_mc: [N.termsTrueFalse], integral_unbestimmt: [N.integralChoice, N.integralDefinite], lagrange: [N.lagrange], lineare_optimierung: [N.lpTwoVars], umkehrfunktion_eigenschaften: [N.inverseFunction], finanzmathematik: [N.annuity, N.annuityValue], ableitungen: [Q.derivative], partielle_ableitungen: [Q.partials, Q.totalDerivative], gewinnzone: [Q.breakEven], simplex: [Q.simplex, Q.dual], wendepunkt: [Q.turning], kurvendiskussion: [Q.curve], grenzwerte: [Q.limits], grenzkosten_integral: [Q.fromMarginal], matrizen: [Q.materials, Q.transition], grenzfunktion: [Q.marginal], kosten_gleichungen: [Q.costLevel, Q.linearCost] },
  logistik: { 'LOG-T01': [L.abc, K.planningEffort], 'LOG-T02': [L.yieldFunction], 'LOG-T04': [K.bullwhip], 'LOG-T05': [L.learningCurve, K.learningGeneral], 'LOG-T06': [L.capacity, K.capacityMatrix], 'LOG-T09': [K.andler], 'LOG-T10': [K.smoothing, K.movingAverage, K.regression], 'LOG-T11': [K.orderTime, X.orderTimePct], 'LOG-T12': [K.xyz], 'LOG-T13': [K.makeOrBuy], 'LOG-T14': [K.mrp], 'LOG-T18': [X.relativeShare], 'LOG-T19': [X.productivity, X.serviceLevel], 'LOG-T21': [X.progress] },
  bwl: { 'BWL-T06': [E.insolvency], 'BWL-T08': [E.unitCost], 'BWL-T01': [W.liquidityPlan], 'BWL-T05': [W.shares], 'BWL-T14': [W.productivity, W.profitability], 'BWL-T15': [W.experienceCurve, X.payback], 'BWL-T04': [X.balance, X.sizeClass], 'BWL-T10': [X.location], 'BWL-T16': [W.expectedValue], 'BWL-T29': [P.staffPlan], 'BWL-T32': [P.netPay], 'BWL-T35': [P.assetCost], 'BWL-T37': [P.surcharge] },
  winfo: { caesar: [E.caesar], 'rel-schema': [X.erTables], epk: [X.epkCheck], 'netz-ip': [X.ipv4] },
  marketing: { elasticity: [E.elasticityEn, X.roi], breakeven: [E.breakEvenEn] },
};
