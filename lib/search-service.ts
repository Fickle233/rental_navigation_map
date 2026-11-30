import type { RawRental, Rental, SearchRequest, SearchResponse } from './types';
import type { RentalProvider } from './providers/rental-provider';
import { MockProvider } from './providers/mock-provider';
import { ShellProvider } from './providers/shell-provider';
import { BeikeAuthError, ProviderError } from './providers/rental-provider';

/**
 * 搜索服务 - 编排数据源调用
 *
 * 职责：
 * 1. 根据 env 选择 Provider（mock / shell）
 * 2. 调用 Provider 拿原始房源
 * 3. 补 id，组装 SearchResponse
 *
 * 不负责经纬度/地铁站/距离 —— 这些由前端 AMap JS SDK 补全（因为用户的 Key 是 JS API 类型，
 * 后端调高德 Web 服务会 USERKEY_PLAT_NOMATCH）。
 */

let cachedProvider: RentalProvider | null = null;

function getProvider(): RentalProvider {
  if (cachedProvider) return cachedProvider;
  const type = process.env.RENTAL_PROVIDER || 'mock';
  if (type === 'shell') {
    cachedProvider = new ShellProvider(process.env.OPENCLI_BIN || 'opencli');
  } else {
    cachedProvider = new MockProvider();
  }
  return cachedProvider;
}

export interface SearchResult {
  response: SearchResponse;
  /** 是否发生了降级（shell 失败回退到 mock） */
  degraded?: boolean;
  /** 错误（致命，未降级） */
  error?: { code: string; message: string; hint?: string };
}

export async function searchRentals(req: SearchRequest): Promise<SearchResult> {
  const started = Date.now();
  const provider = getProvider();
  const city = req.city || '北京';

  let raws: RawRental[];
  let source: 'mock' | 'shell' = provider.name;
  let degraded = false;
  let hint: string | undefined;

  try {
    raws = await provider.search(req);
  } catch (e) {
    // shell 失败：若是贝壳鉴权问题，降级到 mock 并提示
    if (e instanceof BeikeAuthError) {
      if (provider.name === 'shell') {
        const mock = new MockProvider();
        raws = await mock.search(req);
        source = 'mock';
        degraded = true;
        hint = '贝壳需要登录验证，已降级为演示数据。请在 Chrome 登录 ke.com 后重试获取真实房源';
      } else {
        return {
          error: { code: 'BEIKE_AUTH_REQUIRED', message: (e as Error).message, hint: '请在 Chrome 中登录 ke.com 并完成验证码' },
          response: emptyResponse(req, city, started),
        };
      }
    } else if (e instanceof ProviderError) {
      // opencli 不可用等：降级 mock
      if (provider.name === 'shell') {
        const mock = new MockProvider();
        raws = await mock.search(req);
        source = 'mock';
        degraded = true;
        hint = '贝壳数据源不可用：' + (e as Error).message + '；已降级为演示数据';
      } else {
        return {
          error: { code: 'PROVIDER_ERROR', message: (e as Error).message },
          response: emptyResponse(req, city, started),
        };
      }
    } else {
      return {
        error: { code: 'PROVIDER_ERROR', message: (e as Error).message || '数据源未知错误' },
        response: emptyResponse(req, city, started),
      };
    }
  }

  // 补 id
  const rentals: Rental[] = raws.map((r, i) => ({
    ...r,
    id: `r${i + 1}`,
  }));

  const response: SearchResponse = {
    center: { name: req.address, lnglat: { lng: 0, lat: 0 } }, // lnglat 由前端 geocode 填
    rentals,
    total: rentals.length,
    elapsedMs: Date.now() - started,
    source,
    hint,
  };

  return { response, degraded };
}

function emptyResponse(req: SearchRequest, city: string, started: number): SearchResponse {
  return {
    center: { name: req.address || city, lnglat: { lng: 0, lat: 0 } },
    rentals: [],
    total: 0,
    elapsedMs: Date.now() - started,
    source: 'mock',
  };
}
