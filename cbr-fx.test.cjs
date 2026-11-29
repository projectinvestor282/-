'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {parseDailyRates,convert,createCbrProvider}=require('../electron/providers/cbr-fx.cjs');
const xml=`<ValCurs Date="07.11.2026" name="Foreign Currency Market"><Valute><CharCode>USD</CharCode><Nominal>1</Nominal><Value>82,1386</Value></Valute><Valute><CharCode>EUR</CharCode><Nominal>1</Nominal><Value>92,1924</Value></Valute><Valute><CharCode>JPY</CharCode><Nominal>100</Nominal><Value>52,0887</Value></Valute></ValCurs>`;
test('CBR XML parsing normalizes per-unit RUB rates and daily effective date',()=>{const r=parseDailyRates(xml);assert.equal(r.effectiveDate,'07.11.2026');assert.equal(r.rates.RUB,1);assert.equal(r.rates.USD,82.1386);assert.equal(r.rates.JPY,0.520887);assert.equal(r.source,'Bank of Russia');});
test('cross-currency conversion uses RUB per unit and rejects missing rates',()=>{const r=parseDailyRates(xml);assert.ok(Math.abs(convert(100,'USD','EUR',r)-89.09476)<0.01);assert.equal(convert(100,'RUB','RUB',r),100);assert.throws(()=>convert(1,'XXX','RUB',r),/Missing FX rate/);});
test('CBR provider accepts an injectable source for offline/mocked testing',async()=>{const provider=createCbrProvider({fetchText:async()=>xml});assert.equal((await provider.fetchRates()).rates.EUR,92.1924);});
