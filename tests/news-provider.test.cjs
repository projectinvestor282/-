'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {normalizeArticles,parseDate,categorize,createNewsProvider}=require('../electron/providers/news-gdelt.cjs');

test('GDELT metadata normalization preserves original publisher attribution and links',()=>{
 const rows=normalizeArticles({articles:[{url:'https://example.com/markets/1','title':'Company reports quarterly earnings',seendate:'20261107T141500Z',domain:'example.com',sourcecountry:'US',language:'English'},{url:'javascript:alert(1)',title:'bad',seendate:'20261107T141500Z'}]});
 assert.equal(rows.length,1);assert.equal(rows[0].source,'example.com');assert.equal(rows[0].publishedAt,'2026-11-07T14:15:00.000Z');assert.equal(rows[0].category,'Markets');assert.equal(rows[0].summary,'');assert.equal(rows[0].provider,'GDELT');
});
test('GDELT search provider bounds requests and normalizes results',async()=>{
 let requested;const provider=createNewsProvider({requestJson:async url=>{requested=new URL(url);return {articles:[{url:'https://news.test/x',title:'Rates and markets',seendate:'20261107T120000Z',domain:'news.test'}]};}});
 const result=await provider.fetchLatest('SBER');assert.equal(requested.searchParams.get('query'),'"SBER"');assert.equal(requested.searchParams.get('maxrecords'),'20');assert.equal(requested.searchParams.get('timespan'),'1d');assert.equal(result.articles[0].source,'news.test');
});
test('GDELT publication filters use source-domain queries for trusted financial journals',async()=>{
 let requested;const provider=createNewsProvider({requestJson:async url=>{requested=new URL(url);return {articles:[]};}});
 const result=await provider.fetchLatest('inflation','economist');assert.equal(requested.searchParams.get('query'),'"inflation" domain:economist.com');assert.equal(result.publication,'economist');
 await assert.rejects(provider.fetchLatest('','unknown-source'),/Unknown news publication/);
});
test('GDELT parser ignores malformed metadata and categorizes headlines',()=>{
 assert.equal(parseDate('nonsense'),null);assert.equal(normalizeArticles({articles:[{title:'missing URL',seendate:'20261107T120000Z'}]}).length,0);assert.equal(categorize('Oil prices jump'),'Energy');assert.equal(categorize('Chipmakers expand'),'Technology');
 assert.equal(normalizeArticles({articles:[null,3,{title:'valid',url:'https://example.com/story',seendate:'20261107T120000Z'}]}).length,1);
});
test('GDELT provider does not retry HTTP 429 and suppresses calls during cooldown',async()=>{let attempts=0,time=1_000_000;const provider=createNewsProvider({requestJson:async()=>{attempts++;const e=new Error('limited');e.statusCode=429;e.retryAfterMs=20000;throw e;},now:()=>time,delay:async ms=>{time+=ms;},rateLimitCooldownMs:60000});await assert.rejects(provider.fetchLatest(),/GDELT ограничила частоту/);await assert.rejects(provider.fetchLatest(),/GDELT ограничила частоту/);assert.equal(attempts,1);});
test('GDELT provider spaces distinct calls at least five seconds apart',async()=>{let time=0,calls=0,delays=[];const provider=createNewsProvider({requestJson:async()=>{calls++;return {articles:[]};},now:()=>time,delay:async ms=>{delays.push(ms);time+=ms;},minIntervalMs:5000});await provider.fetchLatest('markets');await provider.fetchLatest('energy');assert.equal(calls,2);assert.deepEqual(delays,[5000]);});
test('GDELT provider coalesces concurrent identical searches',async()=>{let calls=0,release;const blocker=new Promise(r=>release=r);const provider=createNewsProvider({requestJson:async()=>{calls++;await blocker;return {articles:[]};},now:()=>0,delay:async()=>{}});const a=provider.fetchLatest('SBER'),b=provider.fetchLatest('SBER');release();const [x,y]=await Promise.all([a,b]);assert.equal(calls,1);assert.equal(x.articles.length,0);assert.equal(y.articles.length,0);});
