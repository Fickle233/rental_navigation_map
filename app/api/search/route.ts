import { NextRequest, NextResponse } from 'next/server';
import { searchRentals } from '@/lib/search-service';
import type { SearchRequest, ErrorResponse } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/search
 * 搜索周边租房
 *
 * 入参（JSON body）：{
 *   address: string,        // 目标地址（地铁站/小区/地名）
 *   city?: string,          // 城市，默认"北京"
 *   priceMin?: number,
 *   priceMax?: number,
 *   radius?: number,        // 半径（米），默认 2000
 *   limit?: number          // 最大返回数，默认 30
 * }
 *
 * 返回：SearchResponse | ErrorResponse
 */
export async function POST(req: NextRequest) {
  let body: Partial<SearchRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<ErrorResponse>(
      { error: '请求体不是合法 JSON', code: 'INVALID_PARAMS' },
      { status: 400 }
    );
  }

  const address = (body.address || '').trim();
  if (!address) {
    return NextResponse.json<ErrorResponse>(
      { error: 'address 不能为空', code: 'INVALID_PARAMS', hint: '请输入地铁站/小区/地址' },
      { status: 400 }
    );
  }

  const searchReq: SearchRequest = {
    address,
    city: body.city || '北京',
    priceMin: body.priceMin,
    priceMax: body.priceMax,
    radius: body.radius ?? 2000,
    limit: Math.min(50, Math.max(1, body.limit ?? 30)),
  };

  const { response, error } = await searchRentals(searchReq);

  if (error) {
    return NextResponse.json<ErrorResponse>(
      { error: error.message, code: error.code, hint: error.hint },
      { status: error.code === 'BEIKE_AUTH_REQUIRED' ? 503 : 500 }
    );
  }

  return NextResponse.json(response);
}
