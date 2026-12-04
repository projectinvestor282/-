'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMoexIssProvider, INTERVALS } = require('../electron/providers/moex-iss.cjs');

test('MOEX adapter exposes only supported ISS candle intervals', async () => {
  assert.deepEqual(INTERVALS, { '1m': 1, '10m': 10, '60m': 60, '1d': 24, '1w': 7, '1M': 31 });
  const provider=createMoexIssProvider({requestJson:async()=>({candles:{columns:['begin','open','high','low','close','volume'],data:[]}})});
  for(const interval of ['5m','15m','30m','4h']) await assert.rejects(provider.fetchCandles(new URLSearchParams({ticker:'SBER',interval})),/Unsupported/);
});

test('MOEX adapter normalizes candle data, pagination parameters, and range statistics', async () => {
  const urls=[];
  const provider=createMoexIssProvider({requestJson:async url=>{urls.push(url);return {candles:{columns:['begin','open','high','low','close','volume'],data:[['2026-11-06 10:00:00','100','105','99','104','20'],['2026-11-07 10:00:00','104','110','103','108','30']]}};}});
  const result=await provider.fetchCandles(new URLSearchParams({ticker:'sber',interval:'1d',from:'2026-11-06',till:'2026-11-07'}));
  assert.equal(urls.length,1);assert.match(urls[0],/securities\/SBER\/candles/);assert.match(urls[0],/interval=24/);
  assert.equal(result.provider,'moex-iss');assert.equal(result.candles.length,2);assert.equal(result.candles[1].close,108);
  assert.deepEqual(result.stat,{last:108,open:100,high:110,low:99,volume:50,change:8,changePct:8,count:2});
});

test('MOEX adapter rejects malformed instruments, date ranges, and incomplete OHLCV responses', async () => {
  let calls=0;const provider=createMoexIssProvider({requestJson:async()=>{calls++;return {candles:{columns:['open'],data:[[1]]}};}});
  await assert.rejects(provider.fetchCandles(new URLSearchParams({ticker:'SBER;DROP'})),/Unsupported/);
  await assert.rejects(provider.fetchCandles(new URLSearchParams({ticker:'SBER',from:'2026-12-01',till:'2026-11-01'})),/date range/);
  await assert.rejects(provider.fetchCandles(new URLSearchParams({ticker:'SBER'})),/missing required fields/);
  assert.equal(calls,1);
});

test('MOEX adapter retries a transient provider failure and then returns data', async () => {
  let attempts=0;const provider=createMoexIssProvider({sleep:async()=>{},requestJson:async()=>{if(++attempts===1)throw new Error('MOEX HTTP 503');return {candles:{columns:['begin','open','high','low','close','volume'],data:[]}};}});
  const result=await provider.fetchCandles(new URLSearchParams({ticker:'SBER'}));
  assert.equal(attempts,2);assert.deepEqual(result.candles,[]);
});

test('MOEX provider caches identical successful requests and avoids repeat network calls',async()=>{let calls=0,now=1000;const provider=createMoexIssProvider({now:()=>now,cacheTtlMs:60000,requestJson:async()=>{calls++;return {candles:{columns:['begin','open','high','low','close','volume'],data:[['2026-11-06 10:00:00',1,2,1,2,3]]}};}});const params=new URLSearchParams({ticker:'SBER',interval:'1d',from:'2026-11-06',till:'2026-11-07'});const first=await provider.fetchCandles(params),second=await provider.fetchCandles(params);assert.equal(calls,1);assert.deepEqual(second,first);assert.equal(first.currency,'RUB');});

test('MOEX provider fetches historical pages concurrently in bounded groups',async()=>{let active=0,maxActive=0;const provider=createMoexIssProvider({sleep:async()=>{},cacheTtlMs:0,requestJson:async url=>{const start=Number(new URL(url).searchParams.get('start'));active++;maxActive=Math.max(maxActive,active);await new Promise(r=>setTimeout(r,2));active--;const count=start===0||start===500||start===1000?500:0;const data=Array.from({length:count},(_,i)=>['2026-11-06 10:00:00',100,101,99,100,1]);return {candles:{columns:['begin','open','high','low','close','volume'],data}};}});const result=await provider.fetchCandles(new URLSearchParams({ticker:'SBER',interval:'1m',from:'2026-11-06',till:'2026-11-07'}));assert.equal(result.candles.length,1500);assert.equal(maxActive,6);});
