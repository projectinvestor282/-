/* ═══════════════════════════════════════════════════════════
   MOEX Terminal — app.js
   Lightweight Charts v4 + Chart.js + SheetJS экспорт
═══════════════════════════════════════════════════════════ */

'use strict';

// ── Конфигурация ──────────────────────────────────────────
const API_BASE = 'http://127.0.0.1:38647/api.php';

const COMPANIES = [
  { name: 'Сбербанк',       ticker: 'SBER',  sector: 'Финансы' },
  { name: 'Газпром',         ticker: 'GAZP',  sector: 'Энергетика' },
  { name: 'Лукойл',          ticker: 'LKOH',  sector: 'Энергетика' },
  { name: 'Норникель',       ticker: 'GMKN',  sector: 'Металлы' },
  { name: 'Татнефть',        ticker: 'TATN',  sector: 'Энергетика' },
  { name: 'Полюс',           ticker: 'PLZL',  sector: 'Металлы' },
  { name: 'Магнит',          ticker: 'MGNT',  sector: 'Ритейл' },
  { name: 'МосБиржа',        ticker: 'MOEX',  sector: 'Финансы' },
  { name: 'Сургутнефтегаз',  ticker: 'SNGS',  sector: 'Энергетика' },
  { name: 'Роснефть',        ticker: 'ROSN',  sector: 'Энергетика' },
  { name: 'ФосАгро',         ticker: 'PHOR',  sector: 'Химия' },
  { name: 'Северсталь',      ticker: 'CHMF',  sector: 'Металлы' },
  { name: 'РусГидро',        ticker: 'HYDR',  sector: 'Энергетика' },
  { name: 'АЛРОСА',          ticker: 'ALRS',  sector: 'Металлы' },
  { name: 'МТС',             ticker: 'MTSS',  sector: 'Телеком' },
  { name: 'ПИК',             ticker: 'PIKK',  sector: 'Строительство' },
  { name: 'Яндекс',          ticker: 'YDEX',  sector: 'Технологии' },
  { name: 'VK',              ticker: 'VKCO',  sector: 'Технологии' },
  { name: 'Аэрофлот',        ticker: 'AFLT',  sector: 'Транспорт' },
  { name: 'ММК',             ticker: 'MAGN',  sector: 'Металлы' },
  { name: 'НЛМК',            ticker: 'NLMK',  sector: 'Металлы' },
  { name: 'БСП',             ticker: 'BSPB',  sector: 'Финансы' },
  { name: 'М.видео',         ticker: 'MVID',  sector: 'Ритейл' },
  { name: 'Интер РАО',       ticker: 'IRAO',  sector: 'Энергетика' },
];
const US_COMPANIES = [
  {name:'Apple',ticker:'AAPL',sector:'Technology'},{name:'Microsoft',ticker:'MSFT',sector:'Technology'},{name:'NVIDIA',ticker:'NVDA',sector:'Technology'},
  {name:'Amazon',ticker:'AMZN',sector:'Consumer'},{name:'Alphabet',ticker:'GOOGL',sector:'Technology'},{name:'Meta Platforms',ticker:'META',sector:'Technology'},
  {name:'Tesla',ticker:'TSLA',sector:'Automotive'},{name:'Broadcom',ticker:'AVGO',sector:'Technology'},{name:'JPMorgan Chase',ticker:'JPM',sector:'Finance'},
  {name:'Berkshire Hathaway B',ticker:'BRK.B',sector:'Finance'},{name:'Walmart',ticker:'WMT',sector:'Retail'},{name:'Exxon Mobil',ticker:'XOM',sector:'Energy'},
  {name:'Visa',ticker:'V',sector:'Finance'},{name:'Mastercard',ticker:'MA',sector:'Finance'},{name:'Coca-Cola',ticker:'KO',sector:'Consumer'},
  {name:'Walt Disney',ticker:'DIS',sector:'Media'},{name:'Costco',ticker:'COST',sector:'Retail'},{name:'AMD',ticker:'AMD',sector:'Technology'},
  {name:'Intel',ticker:'INTC',sector:'Technology'},{name:'Bank of America',ticker:'BAC',sector:'Finance'}
];
window.StockMindCompanies = COMPANIES;

// ── Состояние ─────────────────────────────────────────────
const state = {
  exchange: 'moex', marketCurrency: 'RUB', moexInterval: '60m',
  ticker: 'SBER',
  interval: '60m',
  days: 30,
  chartType: 'candlestick',
  candles: [],
  indMA20: true,
  indMA50: false,
  indBB: false,
  indVol: true,
  theme: 'dark',
  sortCol: 'time',
  sortDir: -1,
  tableFilter: '',
};

// ── DOM refs ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

// ── Lightweight Charts instances ──────────────────────────
let lwChart = null, mainSeries = null, volSeries = null;
let ma20Series = null, ma50Series = null, bbUpSeries = null, bbDnSeries = null;
let rsiLwChart = null, rsiSeries = null;

// ── Chart.js instances ────────────────────────────────────
let histChartInst = null, volBarChartInst = null, volChartInst = null, changeChartInst = null;
let loadSequence = 0;

// ══════════════ INIT ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  $('exchangeSelect').value = state.exchange;
  configureMarketControls();
  window.StockMindCompanies = companiesForMarket();
  applyTheme(state.theme);
  buildSidebar();
  initLWChart();
  initRsiChart();
  bindEvents();
  setStatus('Загружаем SBER · 1ч · 30 дней…');
  loadData({ silent: true });
});

// ══════════════ THEME ══════════════════════════════════════
function applyTheme(theme) {
  document.body.dataset.theme = theme;
  if (lwChart) {
    lwChart.applyOptions(lwThemeOptions(theme));
  }
}
function lwThemeOptions(theme) {
  const dark = theme === 'dark';
  return {
    layout: {
      background: { color: dark ? '#0d1117' : '#f3f4f6' },
      textColor: dark ? '#8b949e' : '#57606a',
    },
    grid: {
      vertLines: { color: dark ? '#1c2230' : '#e0e3e8' },
      horzLines: { color: dark ? '#1c2230' : '#e0e3e8' },
    },
    crosshair: {
      mode: LightweightCharts.CrosshairMode.Normal,
    },
  };
}

// ══════════════ SIDEBAR ════════════════════════════════════
function buildSidebar() {
  const list = $('sidebarList');
  list.innerHTML = '';
  companiesForMarket().forEach(c => {
    const div = document.createElement('div');
    div.className = 'sb-item' + (c.ticker === state.ticker ? ' active' : '');
    div.innerHTML = `<span class="sb-name">${c.name}</span><span class="sb-ticker">${c.ticker}</span>`;
    div.addEventListener('click', () => {
      state.ticker = c.ticker;
      $('tickerInput').value = c.ticker;
      document.querySelectorAll('.sb-item').forEach(el => el.classList.remove('active'));
      div.classList.add('active');
      loadData();
    });
    list.appendChild(div);
  });
}

function companiesForMarket() { return state.exchange === 'us' ? US_COMPANIES : COMPANIES; }
function configureMarketControls() {
  const isUs = state.exchange === 'us';
  document.querySelectorAll('#intervalPills .pill').forEach(p => { p.hidden = isUs && p.dataset.val !== '1d'; });
  state.interval = isUs ? '1d' : (state.moexInterval || '60m');
  document.querySelectorAll('#intervalPills .pill').forEach(p => p.classList.toggle('active', p.dataset.val === state.interval));
  const maxDays=isUs?90:state.interval==='1m'?7:state.interval==='10m'?182:state.interval==='60m'?730:1825;
  const minDays=isUs?7:1;
  document.querySelectorAll('#periodPills .pill').forEach(p => { const days=Number(p.dataset.val);p.hidden=days<minDays||days>maxDays; });
  if (state.days < minDays) state.days = minDays;
  if (state.days > maxDays) state.days = maxDays;
  const activePeriod = [...document.querySelectorAll('#periodPills .pill')].find(p => Number(p.dataset.val) === state.days && !p.hidden) || [...document.querySelectorAll('#periodPills .pill')].find(p => !p.hidden);
  if (activePeriod) { state.days = Number(activePeriod.dataset.val); document.querySelectorAll('#periodPills .pill').forEach(p => p.classList.toggle('active', p === activePeriod)); }
  window.StockMindCompanies = companiesForMarket();
}

// ══════════════ LIGHTWEIGHT CHARTS ═════════════════════════
function initLWChart() {
  const container = $('mainChart');
  lwChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: container.clientHeight,
    ...lwThemeOptions(state.theme),
    timeScale: {
      timeVisible: true,
      secondsVisible: false,
      borderColor: '#30363d',
    },
    rightPriceScale: { borderColor: '#30363d' },
    handleScroll: true,
    handleScale: true,
  });

  mainSeries = lwChart.addCandlestickSeries({
    upColor: '#3fb950',
    downColor: '#f85149',
    borderUpColor: '#3fb950',
    borderDownColor: '#f85149',
    wickUpColor: '#3fb950',
    wickDownColor: '#f85149',
  });

  volSeries = lwChart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: 'vol',
    scaleMargins: { top: 0.8, bottom: 0 },
    color: '#58a6ff44',
  });

  // Crosshair tooltip
  lwChart.subscribeCrosshairMove(param => {
    const box = $('crosshairInfo');
    if (!param || !param.time || !param.seriesData.size) {
      box.style.display = 'none';
      return;
    }
    const cdata = param.seriesData.get(mainSeries);
    if (!cdata) { box.style.display = 'none'; return; }
    const dt = new Date(param.time * 1000).toLocaleString('ru-RU', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
    const chg = cdata.close - cdata.open;
    const chgPct = ((chg / cdata.open) * 100).toFixed(2);
    const chgColor = chg >= 0 ? '#3fb950' : '#f85149';
    box.innerHTML = `<div class="crosshair-row">
      <span class="ci-label">${dt}</span>
      <span class="ci-label ci-o">O</span><span class="ci-val">${fmt(cdata.open)}</span>
      <span class="ci-label ci-h">H</span><span class="ci-val">${fmt(cdata.high)}</span>
      <span class="ci-label ci-l">L</span><span class="ci-val">${fmt(cdata.low)}</span>
      <span class="ci-label ci-c">C</span><span class="ci-val">${fmt(cdata.close)}</span>
      <span style="color:${chgColor};font-weight:700">${chg >= 0 ? '+' : ''}${fmt(chg)} (${chgPct}%)</span>
    </div>`;
    box.style.display = 'block';
  });

  // Resize observer
  const ro = new ResizeObserver(() => {
    if (lwChart) lwChart.resize(container.clientWidth, container.clientHeight);
  });
  ro.observe(container);
}

function initRsiChart() {
  const container = $('rsiChart');
  rsiLwChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: 90,
    ...lwThemeOptions(state.theme),
    timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#30363d' },
    rightPriceScale: { borderColor: '#30363d', scaleMargins: { top: 0.1, bottom: 0.1 } },
    leftPriceScale: { visible: false },
  });
  rsiSeries = rsiLwChart.addLineSeries({ color: '#d29922', lineWidth: 1, priceFormat: { precision: 1, minMove: 0.1 } });

  // Синхронизация timeScale
  lwChart.timeScale().subscribeVisibleLogicalRangeChange(range => {
    if (range && rsiLwChart) rsiLwChart.timeScale().setVisibleLogicalRange(range);
  });
  const ro = new ResizeObserver(() => {
    if (rsiLwChart) rsiLwChart.resize(container.clientWidth, 90);
  });
  ro.observe(container);
}

// ══════════════ BIND EVENTS ════════════════════════════════
function bindEvents() {
  // Загрузить
  $('loadBtn').addEventListener('click', loadData);
  $('exchangeSelect').addEventListener('change', () => {
    if (state.exchange === 'moex') state.moexInterval = state.interval;
    state.exchange = $('exchangeSelect').value === 'us' ? 'us' : 'moex';
    state.ticker = state.exchange === 'us' ? 'AAPL' : 'SBER';
    $('tickerInput').value = state.ticker;
    configureMarketControls(); buildSidebar(); updateSidebarActive(); loadData();
  });

  // Тема
  $('themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    $('themeToggle').textContent = state.theme === 'dark' ? '🌙' : '☀️';
    applyTheme(state.theme);
    if (rsiLwChart) rsiLwChart.applyOptions(lwThemeOptions(state.theme));
  });

  // Полноэкранный
  $('fullscreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  // Sidebar toggle
  $('sidebarToggle').addEventListener('click', () => {
    $('sidebar').classList.toggle('collapsed');
    $('sidebarToggle').textContent = $('sidebar').classList.contains('collapsed') ? '▶' : '◀';
  });

  // Интервал
  document.querySelectorAll('#intervalPills .pill').forEach(p => {
    p.addEventListener('click', () => {
      document.querySelectorAll('#intervalPills .pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      state.interval = p.dataset.val;
      if (state.exchange === 'moex') state.moexInterval = state.interval;
      configureMarketControls();
      loadData();
    });
  });

  // Период
  document.querySelectorAll('#periodPills .pill').forEach(p => {
    p.addEventListener('click', () => {
      document.querySelectorAll('#periodPills .pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      state.days = parseInt(p.dataset.val);
      loadData();
    });
  });

  // Тип графика
  document.querySelectorAll('#chartTypePills .pill').forEach(p => {
    p.addEventListener('click', () => {
      document.querySelectorAll('#chartTypePills .pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      state.chartType = p.dataset.val;
      if (state.candles.length) rebuildMainSeries();
    });
  });

  // Индикаторы
  $('indMA20').addEventListener('change', e => { state.indMA20 = e.target.checked; if (state.candles.length) drawIndicators(); });
  $('indMA50').addEventListener('change', e => { state.indMA50 = e.target.checked; if (state.candles.length) drawIndicators(); });
  $('indBB').addEventListener('change', e => { state.indBB = e.target.checked; if (state.candles.length) drawIndicators(); });
  $('indVol').addEventListener('change', e => { state.indVol = e.target.checked; if (state.candles.length) drawVolume(); });

  // Поиск тикера
  const inp = $('tickerInput');
  const dd = $('tickerDropdown');
  inp.addEventListener('input', () => {
    const q = inp.value.toLowerCase();
    if (!q) { dd.classList.remove('open'); return; }
    const filtered = companiesForMarket().filter(c => c.ticker.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
    if (!filtered.length) { dd.classList.remove('open'); return; }
    dd.innerHTML = filtered.slice(0, 12).map(c =>
      `<div class="dd-item" data-ticker="${c.ticker}">
        <span class="dd-ticker">${c.ticker}</span>
        <span class="dd-name">${c.name}</span>
        <span class="dd-sector">${c.sector}</span>
      </div>`
    ).join('');
    dd.classList.add('open');
    dd.querySelectorAll('.dd-item').forEach(el => {
      el.addEventListener('click', () => {
        state.ticker = el.dataset.ticker;
        inp.value = state.ticker;
        dd.classList.remove('open');
        updateSidebarActive();
      });
    });
  });
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { dd.classList.remove('open'); loadData(); }
    if (e.key === 'Escape') dd.classList.remove('open');
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) dd.classList.remove('open'); });

  // Вкладки
  document.querySelectorAll('.tab').forEach(t => {
    t.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      $('tab' + capitalize(t.dataset.tab)).classList.add('active');
      if (t.dataset.tab === 'extra' && state.candles.length) drawExtraCharts();
      if (t.dataset.tab === 'chart' && lwChart) {
        setTimeout(() => lwChart.resize($('mainChart').clientWidth, $('mainChart').clientHeight), 50);
      }
    });
  });

  // Таблица: сортировка
  document.querySelectorAll('th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (state.sortCol === col) state.sortDir *= -1;
      else { state.sortCol = col; state.sortDir = -1; }
      renderTable();
    });
  });

  // Таблица: фильтр
  $('tableSearch').addEventListener('input', e => {
    state.tableFilter = e.target.value.toLowerCase();
    renderTable();
  });

  // Экспорт
  $('exportCsvBtn').addEventListener('click', exportCsv);
  $('exportXlsxBtn').addEventListener('click', exportXlsx);
  $('watchAddBtn')?.addEventListener('click', () => { try { StockMindCore.addToWatchlist(window.StockMindWorkspace?.getActiveWatchlistId() || 'main', state.ticker); StockMindWorkspace.renderWatchlist(); setStatus(`${state.ticker} добавлен в список`); } catch(e) { alert(e.message); } });
}

function updateSidebarActive() {
  document.querySelectorAll('.sb-item').forEach(el => {
    el.classList.toggle('active', el.querySelector('.sb-ticker').textContent === state.ticker);
  });
}

// ══════════════ LOAD DATA ══════════════════════════════════
function statFromCandles(candles) {
  if (!candles?.length) return {};
  const first=candles[0],last=candles.at(-1),high=Math.max(...candles.map(c=>c.high)),low=Math.min(...candles.map(c=>c.low));
  const volume=candles.reduce((sum,c)=>sum+(Number(c.volume)||0),0),change=last.close-first.open;
  return {last:last.close,open:first.open,high,low,volume,change,changePct:first.open?change/first.open*100:0,count:candles.length};
}
function paintCandles(ticker,candles,stat) {
  state.candles=candles;renderStat(stat||statFromCandles(candles),ticker);window.StockMindWorkspace?.updateAnalytics(candles);
  rebuildMainSeries();renderTable();if(document.querySelector('.tab.active[data-tab="extra"]'))drawExtraCharts();
}
async function loadData(options = {}) {
  const requestId=++loadSequence,exchange=state.exchange;
  const ticker=($('tickerInput').value.trim().toUpperCase()||state.ticker);state.ticker=ticker;$('tickerInput').value=ticker;updateSidebarActive();
  const till=new Date(),from=new Date(till-state.days*86400000),fromStr=fmt8601(from),tillStr=fmt8601(till);
  const cached=window.StockMindCore?.load()?.cachedCandles?.[ticker],cachedExchange=cached?.exchange||'moex';
  const matchingCache=Array.isArray(cached?.candles)&&cached.candles.length&&cachedExchange===exchange&&cached.interval===state.interval&&cached.days===state.days;
  if(matchingCache){state.marketCurrency=cached.currency||(exchange==='us'?'USD':'RUB');paintCandles(ticker,cached.candles,statFromCandles(cached.candles));hideLoader();setStatus(`Показываю локальный кэш ${exchange==='us'?'USD':''} для ${ticker} · сохранено ${new Date(cached.savedAt).toLocaleString('ru-RU')} · проверяю обновление…`);}
  else{state.candles=[];state.marketCurrency=exchange==='us'?'USD':'RUB';rebuildMainSeries();renderTable();showLoader(`Загрузка ${ticker} (${state.interval})…`);setStatus(`Загрузка данных для ${ticker}…`);}
  try {
    const url=`${API_BASE}?action=candles&exchange=${encodeURIComponent(exchange)}&ticker=${encodeURIComponent(ticker)}&interval=${encodeURIComponent(state.interval)}&from=${fromStr}&till=${tillStr}`;
    const res=await fetch(url,{cache:'no-store',headers:{'X-StockMind-Token':window.StockMindDb?.apiToken||''}});let data;try{data=await res.json();}catch{throw new Error(`Локальный шлюз вернул некорректный ответ (HTTP ${res.status}). Перезапустите приложение.`);}
    if(!res.ok||data.error)throw new Error(data.error||`Сервер данных ответил HTTP ${res.status}`);if(requestId!==loadSequence)return;
    const candles=Array.isArray(data.candles)?data.candles:[];
    if(!candles.length){if(matchingCache)setStatus(`Нет новых свечей; оставлен кэш для ${ticker}.`);else setStatus(`${data.provider==='alpha-vantage'?'Alpha Vantage':'MOEX ISS'} не вернул свечи ${ticker} · ${state.interval} за выбранный период.`);return;}
    state.marketCurrency=data.currency||(exchange==='us'?'USD':'RUB');
    window.StockMindWorkspace?.cache(ticker,candles,{exchange,currency:state.marketCurrency,provider:data.provider,interval:state.interval,days:state.days});
    paintCandles(ticker,candles,data.stat||statFromCandles(candles));
    const source=exchange==='us'?'Alpha Vantage · USD · история дневных цен':'MOEX ISS · RUB';
    const limit=data.limited?' · бесплатный архив: до 100 дневных свечей':'';
    setStatus(`✓ Загружено ${candles.length} свечей · ${ticker} · ${state.interval} · ${state.days} дней · ${source}${limit}`);
  } catch(e) {
    if(requestId!==loadSequence)return;
    if(matchingCache){state.marketCurrency=cached.currency||(exchange==='us'?'USD':'RUB');setStatus(`Сеть/источник недоступны; показан сохранённый кэш ${ticker} от ${new Date(cached.savedAt).toLocaleString('ru-RU')}. ${e.message}`);}
    else{setStatus(`Ошибка загрузки ${ticker}: ${e.message}`);if(!options.silent)alert(`Не удалось загрузить ${ticker} · ${state.interval}.\n${e.message}${exchange==='us'?'\n\nДля США проверь зашифрованный API-ключ на вкладке «Обзор» и суточную квоту Alpha Vantage.':''}`);}
  } finally {if(requestId===loadSequence)hideLoader();}
}

// ══════════════ MAIN SERIES ════════════════════════════════
function rebuildMainSeries() {
  // Убрать старую серию
  try { lwChart.removeSeries(mainSeries); } catch {}

  const closes = state.candles.map(c => ({ time: c.time, value: c.close }));

  switch (state.chartType) {
    case 'line':
      mainSeries = lwChart.addLineSeries({ color: '#58a6ff', lineWidth: 2 });
      mainSeries.setData(closes);
      break;
    case 'area':
      mainSeries = lwChart.addAreaSeries({
        topColor: 'rgba(88,166,255,.4)',
        bottomColor: 'rgba(88,166,255,.0)',
        lineColor: '#58a6ff', lineWidth: 2,
      });
      mainSeries.setData(closes);
      break;
    case 'bar':
      mainSeries = lwChart.addBarSeries({ upColor: '#3fb950', downColor: '#f85149' });
      mainSeries.setData(state.candles.map(c => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close })));
      break;
    default: // candlestick
      mainSeries = lwChart.addCandlestickSeries({
        upColor: '#3fb950', downColor: '#f85149',
        borderUpColor: '#3fb950', borderDownColor: '#f85149',
        wickUpColor: '#3fb950', wickDownColor: '#f85149',
      });
      mainSeries.setData(state.candles.map(c => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close })));
  }

  lwChart.timeScale().fitContent();
  drawIndicators();
  drawVolume();
}

// ══════════════ INDICATORS ═════════════════════════════════
function removeIndicatorSeries(...series) {
  series.forEach(s => { if (s) { try { lwChart.removeSeries(s); } catch {} } });
}

function drawIndicators() {
  removeIndicatorSeries(ma20Series, ma50Series, bbUpSeries, bbDnSeries);
  ma20Series = ma50Series = bbUpSeries = bbDnSeries = null;

  const closes = state.candles.map(c => c.close);
  const times  = state.candles.map(c => c.time);

  if (state.indMA20 && closes.length >= 20) {
    ma20Series = lwChart.addLineSeries({ color: '#d29922', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
    ma20Series.setData(calcMA(times, closes, 20));
  }
  if (state.indMA50 && closes.length >= 50) {
    ma50Series = lwChart.addLineSeries({ color: '#8957e5', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
    ma50Series.setData(calcMA(times, closes, 50));
  }
  if (state.indBB && closes.length >= 20) {
    const bb = calcBollingerBands(times, closes, 20, 2);
    bbUpSeries = lwChart.addLineSeries({ color: 'rgba(88,166,255,.5)', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false });
    bbDnSeries = lwChart.addLineSeries({ color: 'rgba(88,166,255,.5)', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false });
    bbUpSeries.setData(bb.upper);
    bbDnSeries.setData(bb.lower);
  }

  // RSI
  if (closes.length >= 15) {
    const rsi = calcRSI(times, closes, 14);
    rsiSeries.setData(rsi);
    $('rsiWrap').style.display = 'block';
  } else {
    $('rsiWrap').style.display = 'none';
  }
}

function drawVolume() {
  try { lwChart.removeSeries(volSeries); } catch {}
  if (!state.indVol) return;

  volSeries = lwChart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: 'vol',
    scaleMargins: { top: 0.8, bottom: 0 },
  });
  volSeries.setData(state.candles.map(c => ({
    time: c.time,
    value: c.volume,
    color: c.close >= c.open ? 'rgba(63,185,80,.35)' : 'rgba(248,81,73,.35)',
  })));
}

// ══════════════ STAT BAR ═══════════════════════════════════
function renderStat(stat, ticker) {
  const pos = stat.change >= 0;
  const currency=state.marketCurrency||'RUB';
  $('sLast').textContent = fmt(stat.last);
  $('sOpen').textContent = fmt(stat.open);
  $('sHigh').textContent = fmt(stat.high);
  $('sLow').textContent  = fmt(stat.low);
  $('sVol').textContent  = fmtVol(stat.volume);
  $('sCnt').textContent  = stat.count;

  const chgEl = $('sChange');
  chgEl.textContent = `${pos ? '+' : ''}${fmt(stat.change)} (${pos ? '+' : ''}${stat.changePct}%)`;
  chgEl.className = 'stat-val ' + (pos ? 'pos' : 'neg');

  // Header badge
  document.querySelector('.badge-ticker').textContent = ticker;
  $('hdrPrice').textContent = `${fmt(stat.last)} ${currency}`;
  $('hdrPrice').title = `Котировка в валюте ${currency}`;
  const hdrChg = $('hdrChange');
  hdrChg.textContent = `${pos ? '+' : ''}${stat.changePct}%`;
  hdrChg.className = 'badge-change ' + (pos ? 'pos' : 'neg');
}

// ══════════════ TABLE ══════════════════════════════════════
function renderTable() {
  const col = state.sortCol;
  const dir = state.sortDir;
  const filt = state.tableFilter;

  let rows = [...state.candles];
  if (filt) {
    rows = rows.filter(c => {
      const dt = new Date(c.time * 1000).toLocaleString('ru-RU');
      return dt.toLowerCase().includes(filt);
    });
  }
  rows.sort((a, b) => {
    const av = a[col] ?? 0, bv = b[col] ?? 0;
    return av < bv ? -dir : av > bv ? dir : 0;
  });

  $('tableCount').textContent = `${rows.length} строк`;

  const tbody = $('tableBody');
  tbody.innerHTML = rows.map(c => {
    const dt = new Date(c.time * 1000);
    const dtStr = dt.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const bull = c.close >= c.open;
    const cls = bull ? 'td-bull' : 'td-bear';
    const icon = bull ? '🟢' : '🔴';
    return `<tr>
      <td>${dtStr}</td>
      <td class="${cls}">${fmt(c.open)}</td>
      <td class="${cls}">${fmt(c.high)}</td>
      <td class="${cls}">${fmt(c.low)}</td>
      <td class="${cls}">${fmt(c.close)}</td>
      <td>${fmtVol(c.volume)}</td>
      <td class="candle-icon">${icon}</td>
    </tr>`;
  }).join('');
}

// ══════════════ EXTRA CHARTS (Chart.js) ════════════════════
function drawExtraCharts() {
  if (!state.candles.length) return;
  const closes = state.candles.map(c => c.close);
  const dates  = state.candles.map(c => {
    const d = new Date(c.time * 1000);
    return d.toLocaleDateString('ru-RU', { day:'2-digit', month:'2-digit' });
  });
  const dark = state.theme === 'dark';
  const gridColor = dark ? '#1c2230' : '#e0e3e8';
  const textColor = dark ? '#8b949e' : '#57606a';
  Chart.defaults.color = textColor;

  // Гистограмма цен
  const bins = 20;
  const mn = Math.min(...closes), mx = Math.max(...closes);
  const step = (mx - mn) / bins;
  const hist = Array(bins).fill(0);
  const labels = [];
  for (let i = 0; i < bins; i++) {
    labels.push(fmt(mn + i * step));
    closes.forEach(c => { if (c >= mn + i * step && c < mn + (i + 1) * step) hist[i]++; });
  }
  drawOrUpdate('histChart', histChartInst, inst => { histChartInst = inst; }, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Частота', data: hist, backgroundColor: '#58a6ff88', borderColor: '#58a6ff', borderWidth: 1 }] },
    options: { plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor }, ticks: { maxTicksLimit: 8 } }, y: { grid: { color: gridColor } } } },
  });

  // Объём по дням недели
  const dayNames = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
  const dayVol = [0,0,0,0,0,0,0];
  state.candles.forEach(c => { const d = new Date(c.time * 1000).getDay(); dayVol[d] += c.volume; });
  drawOrUpdate('volBarChart', volBarChartInst, inst => { volBarChartInst = inst; }, {
    type: 'bar',
    data: { labels: dayNames, datasets: [{ label: 'Объём', data: dayVol, backgroundColor: ['#f8514944','#f8514944','#3fb95088','#3fb95088','#3fb95088','#58a6ff88','#f8514944'] }] },
    options: { plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor } }, y: { grid: { color: gridColor } } } },
  });

  // Скользящая волатильность (std dev 20)
  const volPoints = [];
  const volLabels = [];
  for (let i = 20; i < closes.length; i++) {
    const slice = closes.slice(i - 20, i);
    const mean = slice.reduce((a, b) => a + b, 0) / 20;
    const std = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / 20);
    volPoints.push(std.toFixed(2));
    volLabels.push(dates[i] ?? '');
  }
  drawOrUpdate('volChart', volChartInst, inst => { volChartInst = inst; }, {
    type: 'line',
    data: { labels: volLabels, datasets: [{ label: 'σ(20)', data: volPoints, borderColor: '#d29922', backgroundColor: 'rgba(210,153,34,.12)', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 1.5 }] },
    options: { plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor }, ticks: { maxTicksLimit: 12 } }, y: { grid: { color: gridColor } } } },
  });

  // Дневное изменение %
  const changes = [], chgLabels = [];
  for (let i = 1; i < Math.min(closes.length, 200); i++) {
    const pct = ((closes[i] - closes[i - 1]) / closes[i - 1] * 100).toFixed(2);
    changes.push(parseFloat(pct));
    chgLabels.push(dates[i] ?? '');
  }
  drawOrUpdate('changeChart', changeChartInst, inst => { changeChartInst = inst; }, {
    type: 'bar',
    data: { labels: chgLabels, datasets: [{ label: 'Δ%', data: changes, backgroundColor: changes.map(v => v >= 0 ? '#3fb95066' : '#f8514966'), borderColor: changes.map(v => v >= 0 ? '#3fb950' : '#f85149'), borderWidth: 1 }] },
    options: { plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor }, ticks: { maxTicksLimit: 15 } }, y: { grid: { color: gridColor } } } },
  });
}

function drawOrUpdate(canvasId, existingInst, setter, config) {
  if (existingInst) existingInst.destroy();
  const canvas = document.getElementById(canvasId);
  setter(new Chart(canvas, config));
}

// ══════════════ INDICATORS MATH ════════════════════════════
function calcMA(times, closes, period) {
  const result = [];
  for (let i = period - 1; i < closes.length; i++) {
    const sum = closes.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    result.push({ time: times[i], value: parseFloat((sum / period).toFixed(4)) });
  }
  return result;
}

function calcBollingerBands(times, closes, period, mult) {
  const upper = [], lower = [];
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const std = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period);
    upper.push({ time: times[i], value: parseFloat((mean + mult * std).toFixed(4)) });
    lower.push({ time: times[i], value: parseFloat((mean - mult * std).toFixed(4)) });
  }
  return { upper, lower };
}

function calcRSI(times, closes, period) {
  const result = [];
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff; else losses -= diff;
  }
  let avgGain = gains / period, avgLoss = losses / period;
  for (let i = period; i < closes.length; i++) {
    if (i > period) {
      const diff = closes[i] - closes[i - 1];
      avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    }
    const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    result.push({ time: times[i], value: parseFloat(rsi.toFixed(2)) });
  }
  return result;
}

// ══════════════ EXPORT ═════════════════════════════════════
function exportCsv() {
  if (!state.candles.length) { alert('Нет данных для экспорта'); return; }
  const bom = '\uFEFF';
  const header = 'Дата/Время;Открытие;Максимум;Минимум;Закрытие;Объём\n';
  const rows = state.candles.map(c => {
    const dt = new Date(c.time * 1000).toLocaleString('ru-RU');
    return `${dt};${c.open};${c.high};${c.low};${c.close};${c.volume}`;
  }).join('\n');
  downloadText(bom + header + rows, `${state.ticker}_${state.interval}.csv`, 'text/csv');
}

function exportXlsx() {
  if (!state.candles.length) { alert('Нет данных для экспорта'); return; }
  const ws_data = [
    ['Дата/Время', 'Открытие', 'Максимум', 'Минимум', 'Закрытие', 'Объём'],
    ...state.candles.map(c => [
      new Date(c.time * 1000).toLocaleString('ru-RU'),
      c.open, c.high, c.low, c.close, c.volume,
    ])
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(ws_data);
  // Ширина столбцов
  ws['!cols'] = [{ wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Данные');

  // Листок со статистикой
  const stat = calcStat();
  const ws_stat_data = [
    ['Параметр', 'Значение'],
    ['Тикер', state.ticker],
    ['Интервал', state.interval],
    ['Период (дней)', state.days],
    ['Свечей', state.candles.length],
    ['Последняя цена', stat.last],
    ['Открытие периода', stat.open],
    ['Максимум', stat.high],
    ['Минимум', stat.low],
    ['Суммарный объём', stat.vol],
    ['Изменение ₽', stat.change],
    ['Изменение %', stat.changePct + '%'],
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(ws_stat_data);
  ws2['!cols'] = [{ wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Статистика');

  XLSX.writeFile(wb, `${state.ticker}_${state.interval}.xlsx`);
}

function calcStat() {
  const c = state.candles;
  const closes = c.map(x => x.close);
  const highs  = c.map(x => x.high);
  const lows   = c.map(x => x.low);
  const vols   = c.map(x => x.volume);
  const last = c[c.length - 1].close;
  const open = c[0].open;
  const chg = last - open;
  return {
    last, open,
    high: Math.max(...highs),
    low:  Math.min(...lows),
    vol:  vols.reduce((a, b) => a + b, 0),
    change: chg.toFixed(2),
    changePct: open ? (chg / open * 100).toFixed(2) : '0.00',
  };
}

function downloadText(text, filename, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
}

// ══════════════ HELPERS ════════════════════════════════════
function fmt(v) {
  if (v == null) return '—';
  return parseFloat(v).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

function fmtVol(v) {
  if (v == null) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(2) + ' млрд';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + ' млн';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + ' тыс';
  return v.toLocaleString('ru-RU');
}

function fmt8601(d) {
  return d.toISOString().slice(0, 10);
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function setStatus(msg) { $('statusMsg').textContent = msg; }

function showLoader(msg) {
  $('loaderText').textContent = msg;
  $('loaderOverlay').classList.add('visible');
}
function hideLoader() { $('loaderOverlay').classList.remove('visible'); }

window.StockMindApp = Object.freeze({
  reloadData: () => loadData(),
  openTicker: (ticker, exchange='moex') => {
    const target=exchange==='us'?'us':'moex';
    if(state.exchange==='moex'&&target==='us')state.moexInterval=state.interval;
    state.exchange=target;$('exchangeSelect').value=target;configureMarketControls();buildSidebar();
    state.ticker=String(ticker||'').toUpperCase();$('tickerInput').value=state.ticker;updateSidebarActive();return loadData();
  }
});
