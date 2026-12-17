const axios = require('axios');
const cheerio = require('cheerio');
const { sql, getPool } = require('./db');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9'
};

function firstNumberInRange(text, min, max) {
  if (!text) return null;
  const matches = text.replace(/,/g, '').match(/\d+(?:\.\d+)?/g);
  if (!matches) return null;
  for (const m of matches) {
    const val = parseFloat(m);
    if (Number.isFinite(val) && val >= min && val <= max) {
      return val;
    }
  }
  return null;
}

// 1. Scrape Cement from MaterialRate.pk
async function scrapeCement() {
  const url = 'https://materialrate.pk/cement-rate-today/';
  const res = await axios.get(url, { timeout: 15000, headers: HEADERS });
  const $ = cheerio.load(res.data);
  const items = [];

  $('table tr').each((_, tr) => {
    const cols = $(tr)
      .find('td')
      .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cols.length >= 2) {
      const brand = cols[0];
      if (!brand || /white|brand/i.test(brand)) return;
      const rate = firstNumberInRange(cols[1], 1250, 1800);
      if (rate) {
        items.push({
          MaterialCategory: 'Cement',
          BrandOrSupplier: brand,
          Unit: '50 kg Bag',
          RatePKR: rate,
          SourceURL: url
        });
      }
    }
  });
  return items;
}

// 2. Scrape Steel (Saria) from MaterialRate.pk (converts per-kg rate to Per Ton 1000 kg)
async function scrapeSteel() {
  const url = 'https://materialrate.pk/steel-price-in-pakistan/';
  const res = await axios.get(url, { timeout: 15000, headers: HEADERS });
  const $ = cheerio.load(res.data);
  const items = [];

  $('table tr').each((_, tr) => {
    const cols = $(tr)
      .find('td')
      .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cols.length >= 2) {
      const brand = cols[0];
      if (!brand || /brand|sotar|item/i.test(brand)) return;
      const rowRest = cols.slice(1).join(' ');
      // Check if per-ton or per-kg
      const perTon = firstNumberInRange(rowRest, 210000, 350000);
      const perKg = firstNumberInRange(rowRest, 210, 350);
      const finalRate = perTon || (perKg ? perKg * 1000 : null);

      if (finalRate) {
        items.push({
          MaterialCategory: 'Steel',
          BrandOrSupplier: `${brand} (Grade 60)`,
          Unit: 'Per Ton (1000 kg)',
          RatePKR: finalRate,
          SourceURL: url
        });
      }
    }
  });
  return items;
}

// 3. Scrape Bricks from MaterialRate.pk
async function scrapeBricks() {
  const url = 'https://materialrate.pk/brick-price-in-pakistan/';
  const res = await axios.get(url, { timeout: 15000, headers: HEADERS });
  const $ = cheerio.load(res.data);
  const items = [];

  $('table tr').each((_, tr) => {
    const cols = $(tr)
      .find('td')
      .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cols.length >= 2) {
      const brickType = cols[0];
      if (!brickType || /brick type|fire|refractory|block/i.test(brickType)) return;
      const rowRest = cols.slice(1).join(' ');
      const perThousand = firstNumberInRange(rowRest, 8500, 28000);
      const perBrick = firstNumberInRange(rowRest, 8.5, 28);
      const finalRate = perThousand || (perBrick ? Math.round(perBrick * 1000) : null);

      if (finalRate) {
        items.push({
          MaterialCategory: 'Bricks',
          BrandOrSupplier: brickType,
          Unit: 'Per 1,000 Bricks',
          RatePKR: finalRate,
          SourceURL: url
        });
      }
    }
  });
  return items;
}

// 4. Scrape Sand from MaterialRate.pk (converts Per CFT to Per 100 CFT)
async function scrapeSand() {
  const url = 'https://materialrate.pk/sand-price-in-pakistan/';
  const res = await axios.get(url, { timeout: 15000, headers: HEADERS });
  const $ = cheerio.load(res.data);
  const items = [];

  $('table tr').each((_, tr) => {
    const cols = $(tr)
      .find('td')
      .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cols.length >= 2) {
      const sandType = cols[0];
      if (!sandType || /sand type/i.test(sandType)) return;
      const perCft = firstNumberInRange(cols[1], 30, 150);
      if (perCft) {
        items.push({
          MaterialCategory: 'Sand',
          BrandOrSupplier: sandType,
          Unit: 'Per 100 CFT',
          RatePKR: Math.round(perCft * 100),
          SourceURL: url
        });
      }
    }
  });
  return items;
}

// 5. Scrape Crush (Bajri) from MaterialRate.pk (converts 1 Cubic Feet rate to Per 100 CFT)
async function scrapeCrush() {
  const url = 'https://materialrate.pk/bajri-price-in-pakistan/';
  const res = await axios.get(url, { timeout: 15000, headers: HEADERS });
  const $ = cheerio.load(res.data);
  const items = [];

  $('table').each((tableIdx, table) => {
    const headingText = $(table).prevAll('h2, h3, h4').first().text().trim();
    const supplierName = /sargodha/i.test(headingText)
      ? 'Sargodha Crush (Bajri)'
      : 'Margalla Crush (Bajri)';

    $(table)
      .find('tr')
      .each((_, tr) => {
        const cols = $(tr)
          .find('td')
          .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
          .get();

        if (cols.length >= 2 && /1\s*cubic\s*feet/i.test(cols[0])) {
          const perCft = firstNumberInRange(cols[1], 70, 250);
          if (perCft) {
            items.push({
              MaterialCategory: 'Crush',
              BrandOrSupplier: `${supplierName} - ${cols[0].split('–')[0].trim()}`,
              Unit: 'Per 100 CFT',
              RatePKR: Math.round(perCft * 100),
              SourceURL: url
            });
          }
        }
      });
  });
  return items;
}

async function runLiveScrapeAndSync() {
  const pool = await getPool();
  const allScraped = [];
  const errors = [];

  const tasks = [
    { name: 'Cement', fn: scrapeCement },
    { name: 'Steel', fn: scrapeSteel },
    { name: 'Bricks', fn: scrapeBricks },
    { name: 'Sand', fn: scrapeSand },
    { name: 'Crush', fn: scrapeCrush }
  ];

  for (const t of tasks) {
    try {
      console.log(`[MaterialRate.pk] Scraping ${t.name}...`);
      const rows = await t.fn();
      console.log(`[MaterialRate.pk] ${t.name}: ${rows.length} rates fetched.`);
      allScraped.push(...rows);
    } catch (err) {
      console.error(`[MaterialRate.pk Error] ${t.name}:`, err.message);
      errors.push({ category: t.name, error: err.message });
    }
  }

  // Deduplicate
  const map = new Map();
  for (const item of allScraped) {
    const key = `${item.MaterialCategory}::${item.BrandOrSupplier.toLowerCase()}`;
    if (!map.has(key)) map.set(key, item);
  }
  const uniqueItems = Array.from(map.values());

  // Clear all previous rates in SQL Server and insert fresh MaterialRate.pk rates
  if (uniqueItems.length > 0) {
    await pool.request().query('DELETE FROM MaterialRates');
  }

  for (const item of uniqueItems) {
    await pool
      .request()
      .input('Category', sql.NVarChar(50), item.MaterialCategory)
      .input('Brand', sql.NVarChar(150), item.BrandOrSupplier)
      .input('Unit', sql.NVarChar(50), item.Unit)
      .input('RatePKR', sql.Decimal(18, 2), item.RatePKR)
      .input('SourceURL', sql.NVarChar(500), item.SourceURL)
      .query(`
        INSERT INTO MaterialRates (MaterialCategory, BrandOrSupplier, Unit, RatePKR, SourceURL, IsScrapedLive, LastUpdated)
        VALUES (@Category, @Brand, @Unit, @RatePKR, @SourceURL, 1, GETDATE())
      `);
  }

  return { scrapedCount: uniqueItems.length, items: uniqueItems, errors };
}

module.exports = { runLiveScrapeAndSync };