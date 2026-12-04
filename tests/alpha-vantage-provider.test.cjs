'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAlphaVantageProvider } = require('../electron/providers/alpha-vantage.cjs');
const data = { 'Time Series (Daily)': {
  '2026-11-06': { '1. open':'10','2. high':'13','3. low':'9','4. close':'12','5. volume':'200' },
  '2026-11-04': { '1. open':'8','2. high':'11','3. low':'7','4. close':'10','5. volume':'100' },
  '2026-11-05': { '1. open':'9','2. high':'12','3. low':'8','4. close':'11','5. volume':'150' }
} };
test('normalizes, sorts and filters daily US candles with summary metadata', async () => {
  let requested;
  const provider = createAlphaVantageProvider({ getApiKey:()=> 'secret-key', requestJson:async url => { requested=url; return data; }, now:()=>Date.parse('2026-11-07T12:00:00Z') });
  const result = await provider.fetchCandles({ ticker:'aapl', interval:'1d', from:'2026-11-05', till:'2026-11-06' });
  assert.match(requested,/function=TIME_SERIES_DAILY/); assert.match(requested,/outputsize=compact/); assert.match(requested,/symbol=AAPL/);
  assert.deepEqual(result.candles.map(c=>c.time), [Date.parse('2026-11-05T00:00:00Z')/1000,Date.parse('2026-11-06T00:00:00Z')/1000]);
  assert.equal(result.candles[0].volume,150); assert.equal(result.provider,'alpha-vantage'); assert.equal(result.exchange,'us'); assert.equal(result.currency,'USD');
  assert.equal(result.limited,true); assert.equal(result.maxRows,100); assert.equal(result.stat.count,2);
});
test('requires API key and restricts ticker, interval and date range', async () => {
  const p=createAlphaVantageProvider({getApiKey:()=>'',requestJson:async()=>data});
  await assert.rejects(p.fetchCandles({ticker:'AAPL'}),/API key is required/);
  const q=createAlphaVantageProvider({getApiKey:()=> 'x',requestJson:async()=>data});
  await assert.rejects(q.fetchCandles({ticker:'bad ticker'}),/Invalid ticker/);
  await assert.rejects(q.fetchCandles({ticker:'AAPL',interval:'5m'}),/daily interval/);
  await assert.rejects(q.fetchCandles({ticker:'AAPL',from:'2026-02-30'}),/date range/);
});
test('quota notes and provider errors fail with safe messages', async () => {
  for (const response of [ {Note:'API call frequency is 5 calls per minute. secret'}, {Information:'Quota limit reached'}, {'Error Message':'Invalid API call'} ]) {
    const p=createAlphaVantageProvider({getApiKey:()=> 'never-print-this',requestJson:async()=>response});
    await assert.rejects(p.fetchCandles({ticker:'AAPL'}),e=>!e.message.includes('never-print-this')&&!e.message.includes('secret')&&(/limit|rejected|лимит|отклонил/i.test(e.message)));
  }
});
test('successful calls are cached and concurrent duplicates coalesce', async () => {
  let calls=0, release;
  const p=createAlphaVantageProvider({getApiKey:()=> 'k',requestJson:async()=>{calls++;await new Promise(r=>{release=r});return data;},now:()=>1});
  const a=p.fetchCandles({ticker:'AAPL'}), b=p.fetchCandles({ticker:'AAPL'});
  await new Promise(r=>setImmediate(r)); assert.equal(calls,1); release(); await Promise.all([a,b]);
  await p.fetchCandles({ticker:'AAPL'}); assert.equal(calls,1);
});
