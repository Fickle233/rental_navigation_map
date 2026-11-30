import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

// 捕获控制台错误（用于测试验证）
const errors = [];
const logs = [];
page.on('console', (msg) => {
  const t = msg.text();
  if (msg.type() === 'error') errors.push(t);
  if (t.startsWith('[walk]') || t.startsWith('[transit]')) logs.push(t);
});
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

console.log('1. 打开 localhost:3000 ...');
await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 30000 });

// 等待房源卡片出现（说明 API + geocode 完成）
console.log('2. 等待房源加载（API + geocode）...');
try {
  await page.waitForSelector('.card', { timeout: 30000 });
  console.log('   房源卡片已出现');
} catch {
  console.log('   [警告] 30s 内未出现房源卡片');
}

// 额外等待地图瓦片渲染
await page.waitForTimeout(4000);

// 截图 1：默认总览（地图 + 列表）
await page.screenshot({ path: `${OUT}/01-overview.png` });
console.log('   -> 01-overview.png');

// 截图 2：点击第一个房源 → 信息窗
const firstCard = await page.$('.card');
if (firstCard) {
  await firstCard.click();
  await page.waitForTimeout(2500); // 飞行动画 + 信息窗打开
  await page.screenshot({ path: `${OUT}/02-infowindow.png` });
  console.log('   -> 02-infowindow.png');

  // 截图 3：点「导航到这里」→ 步行路线
  const navBtn = await page.$('.amap-info-content [data-nav], [data-nav]');
  if (navBtn) {
    await navBtn.click();
    await page.waitForTimeout(3500); // 路线规划
    await page.screenshot({ path: `${OUT}/03-walking-route.png` });
    console.log('   -> 03-walking-route.png');

    // 截图 4：切换公交
    const transitBtn = await page.$('.route-info [data-mode="transit"]');
    if (transitBtn) {
      await transitBtn.click();
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${OUT}/04-transit-route.png` });
      console.log('   -> 04-transit-route.png');
    } else {
      console.log('   [警告] 未找到公交切换按钮');
    }
  } else {
    console.log('   [警告] 未找到导航按钮');
  }
} else {
  console.log('   [警告] 未找到房源卡片');
}

// 截图 5：错误状态（切换到不存在的地址看空状态）—— 可选
await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1000);
// 填入冷门地址触发空（mock 会返回全部，不一定空，跳过）

console.log('\n=== 控制台错误（若有）===');
if (errors.length === 0) {
  console.log('无错误 ✓');
} else {
  errors.slice(0, 10).forEach((e) => console.log(' -', e));
}
console.log('\n=== 路线调试日志 ===');
logs.forEach((l) => console.log(' ', l));

await browser.close();
console.log('\n截图完成，保存到', OUT);
