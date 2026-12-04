'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAlphaVantageProvider } = require('../electron/providers/alpha-vantage.cjs');

const params = (extra = {}) => new URLSearchParams({ ticker: 'AAPL', interval: '1d', from: '2026-01-01', till: '2026-01-05', ...extra });

test('Alpha Vantage requires a key and supports only US daily candles', async () => {
  const missing = createAlphaVantageProvider({ getApiKey: () => '' });
  await assert.rejects(missing.fetchCandles(params()), /API key is required/);
  const provider = createAlphaVantageProvider({ getApiKey: () => 'secret-key', requestJson: async () => ({}) });
  await assert.rejects(provider.fetchCandles(params({ interval: '60m' })), /daily interval 1d only/);
});

test('Alpha Vantage normalizes daily bars and preserves USD/provider metadata', async () => {
  const provider = createAlphaVantageProvider({
    getApiKey: () => 'user-key',
    requestJson: async url => {
      assert.match(url, /function=TIME_SERIES_DAILY/);
      assert.match(url, /symbol=AAPL/);
      assert.match(url, /outputsize=compact/);
      assert.match(url, /apikey=user-key/);
      return { 'Time Series (Daily)': {
        '2026-01-05': { '1. open': '101', '2. high': '105', '3. low': '99', '4. close': '104', '5. volume': '1200' },
        '2026-01-02': { '1. open': '98', '2. high': '102', '3. low': '97', '4. close': '100', '5. volume': '900' }
      } };
    }
  });
  const result = await provider.fetchCandles(params());
  assert.equal(result.exchange, 'us');
  assert.equal(result.currency, 'USD');
  assert.equal(result.provider, 'alpha-vantage');
  assert.deepEqual(result.candles.map(c => c.close), [100, 104]);
  assert.equal(result.candles[0].volume, 900);
});

test('Alpha Vantage returns actionable quota and invalid-request errors without leaking API key', async () => {
  const limited = createAlphaVantageProvider({ getApiKey: () => 'private-key', requestJson: async () => ({ Note: 'Thank you for using Alpha Vantage! Your API call frequency is 25 API requests per day. key=private-key' }) });
  await assert.rejects(limited.fetchCandles(params()), e => /Лимит Alpha Vantage достигнут/.test(e.message) && !e.message.includes('private-key'));
  const invalid = createAlphaVantageProvider({ getApiKey: () => 'private-key', requestJson: async () => ({ 'Error Message': 'Invalid API call for private-key' }) });
  await assert.rejects(invalid.fetchCandles(params()), e => e.message.includes('Invalid API call') && e.message.includes('[ключ скрыт]') && !e.message.includes('private-key'));
});

test('Alpha Vantage response with no daily series is not treated as a successful empty dataset', async () => {
  const provider = createAlphaVantageProvider({ getApiKey: () => 'key', requestJson: async () => ({ Information: 'demo response has no daily series' }) });
  await assert.rejects(provider.fetchCandles(params()), /Alpha Vantage отклонил запрос/);
});
