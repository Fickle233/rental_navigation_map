import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { RawRental, SearchRequest } from '../types';
import type { RentalProvider } from './rental-provider';
import { BeikeAuthError, ProviderError } from './rental-provider';

const execAsync = promisify(exec);

/**
 * Shell 数据源 - 通过 opencli 驱动本地 Chrome 抓取贝壳找房租房列表
 *
 * 前置条件：
 * 1. 已安装 opencli（npm i -g opencli 或参考 opencli releases）
 * 2. Chrome 装好 Browser Bridge 扩展（opencli doctor 通过）
 * 3. 在 Chrome 中登录 ke.com 并手动过一次验证码
 *
 * 返回字段：title / community / area / layout / price / url（无经纬度，前端 geocode 补全）
 *
 * 注意：贝壳反爬严格，验证码可能再次触发；本 Provider 失败时上层可降级到 Mock。
 */

// 城市名 → opencli 城市代码
const CITY_CODE: Record<string, string> = {
  '北京': 'bj', 'bj': 'bj', 'beijing': 'bj',
  '上海': 'sh', 'sh': 'sh', 'shanghai': 'sh',
  '广州': 'gz', 'gz': 'gz',
  '深圳': 'sz', 'sz': 'sz',
  '杭州': 'hz', 'hz': 'hz',
  '成都': 'cd', 'cd': 'cd',
};

interface KeResultRow {
  title?: string;
  community?: string;
  area?: string | number;
  layout?: string;
  price?: string | number;
  url?: string;
  [k: string]: unknown;
}

function toNum(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const m = v.replace(/[^\d.]/g, '');
    return m ? parseFloat(m) : 0;
  }
  return 0;
}

export class ShellProvider implements RentalProvider {
  readonly name = 'shell' as const;
  private bin: string;

  constructor(bin = 'opencli') {
    this.bin = bin;
  }

  async search(req: SearchRequest): Promise<RawRental[]> {
    const city = req.city || '北京';
    const code = CITY_CODE[city] || CITY_CODE[city.toLowerCase()] || 'bj';
    // 多抓一些用于价格过滤后仍有足量结果
    const fetch = Math.min(60, Math.ceil((req.limit ?? 30) * 1.8));

    const args = [
      this.bin, 'ke', 'zufang',
      '--city', code,
      '--limit', String(fetch),
      '-f', 'json',
    ];
    const cmd = args.join(' ');

    let stdout: string;
    try {
      const res = await execAsync(cmd, { timeout: 45000, maxBuffer: 5 * 1024 * 1024 });
      stdout = res.stdout;
    } catch (e: unknown) {
      const err = e as { stdout?: string; stderr?: string; message?: string };
      const out = (err.stdout || '') + (err.stderr || '') + (err.message || '');
      // 贝壳验证码 / 未登录
      if (/AUTH_REQUIRED|验证码|未登录|not.*login/i.test(out)) {
        throw new BeikeAuthError();
      }
      // opencli 未安装
      if (/not found|command not found|ENOENT/i.test(out)) {
        throw new ProviderError('opencli 未安装或不在 PATH 中，请先安装 opencli');
      }
      throw new ProviderError('opencli 执行失败：' + (err.message || '未知错误').slice(0, 200));
    }

    // 检测验证码错误（即便退出码 0 也可能在 stdout 里报错）
    if (/AUTH_REQUIRED|验证码/i.test(stdout)) {
      throw new BeikeAuthError();
    }

    const rows = this.parse(stdout);
    if (rows.length === 0) {
      throw new ProviderError('贝壳未返回房源数据（可能页面结构变更或被反爬拦截）');
    }

    // 转换为 RawRental
    const rentals: RawRental[] = rows
      .map((r) => ({
        title: String(r.title || '').trim(),
        community: String(r.community || '').trim(),
        area: String(r.area || '').trim(),
        layout: String(r.layout || '').trim(),
        price: toNum(r.price),
        url: String(r.url || '').trim(),
      }))
      .filter((r) => r.title && r.community && r.price > 0);

    // 价格过滤
    const min = req.priceMin ?? 0;
    const max = req.priceMax ?? 99999;
    const filtered = rentals.filter((r) => r.price >= min && r.price <= max);

    return filtered.slice(0, req.limit ?? 30);
  }

  /** 解析 opencli JSON 输出（兼容数组、{data:[]}、{rows:[]} 等结构） */
  private parse(stdout: string): KeResultRow[] {
    const text = stdout.trim();
    // 尝试直接 JSON.parse
    try {
      const j = JSON.parse(text);
      if (Array.isArray(j)) return j as KeResultRow[];
      if (Array.isArray(j?.data)) return j.data as KeResultRow[];
      if (Array.isArray(j?.rows)) return j.rows as KeResultRow[];
      if (Array.isArray(j?.result)) return j.result as KeResultRow[];
    } catch {
      // 不是纯 JSON，尝试从文本里提取 JSON 数组片段
      const m = text.match(/\[[\s\S]*\]/);
      if (m) {
        try {
          return JSON.parse(m[0]) as KeResultRow[];
        } catch {
          /* ignore */
        }
      }
    }
    return [];
  }
}
