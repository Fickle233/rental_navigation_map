import type { RawRental, SearchRequest } from '../types';

/**
 * 租房数据源 Provider 接口（抽象层）
 * - MockProvider：内置合成数据，开箱即用
 * - ShellProvider：opencli 驱动贝壳（需本地 Chrome + 登录态）
 *
 * Provider 只负责拉取原始房源列表（title/community/area/layout/price/url），
 * 不负责经纬度/地铁站/距离——这些由前端 AMap JS SDK 补全。
 */
export interface RentalProvider {
  /** 数据源标识 */
  readonly name: 'mock' | 'shell';

  /**
   * 按条件拉取租房列表
   * @param req 搜索条件（address/city/price/radius/limit）
   * @returns 原始房源列表（未补全经纬度）
   * @throws {BeikeAuthError} 贝壳需要登录/验证码（仅 shell）
   * @throws {ProviderError} 数据源不可用
   */
  search(req: SearchRequest): Promise<RawRental[]>;
}

/** 贝壳鉴权错误（验证码/未登录） */
export class BeikeAuthError extends Error {
  code = 'BEIKE_AUTH_REQUIRED' as const;
  constructor(msg = '贝壳需要登录或验证码，请在 Chrome 中登录 ke.com 并完成验证后重试') {
    super(msg);
    this.name = 'BeikeAuthError';
  }
}

/** 数据源通用错误 */
export class ProviderError extends Error {
  code = 'PROVIDER_ERROR' as const;
  constructor(msg: string) {
    super(msg);
    this.name = 'ProviderError';
  }
}
