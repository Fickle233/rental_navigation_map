import type { RawRental, SearchRequest } from '../types';
import type { RentalProvider } from './rental-provider';

/**
 * Mock 数据源 - 内置合成房源
 *
 * 覆盖北京中关村周边 6 个地铁站区域，共 30 条房源，
 * 价格分布 2500-6500，户型覆盖开间/一居/合租主卧。
 * 经纬度由前端 Geocoder 解析小区名得到，这里只给小区名。
 *
 * 合成数据仅供开发演示；正式数据由 ShellProvider 通过 opencli 抓取贝壳。
 */

interface MockEntry extends RawRental {
  district: string; // 所属区域，用于按地址粗略匹配
}

const MOCK_DATA: MockEntry[] = [
  // 苏州桥 / 人民大学一带
  { title: '南向一居 拎包入住 独卫', community: '苏州桥小区', area: '15㎡', layout: '1室1厅', price: 3800, url: 'https://m.ke.com/bj/zufang/', district: '苏州桥' },
  { title: '精装开间 近地铁 拎包入住', community: '万柳小区', area: '18㎡', layout: '开间', price: 4200, url: 'https://m.ke.com/bj/zufang/', district: '苏州桥' },
  { title: '合租主卧 限女生 近地铁', community: '人民大学学区房', area: '12㎡', layout: '合租主卧', price: 2900, url: 'https://m.ke.com/bj/zufang/', district: '人民大学' },
  { title: '一居 精装修 拎包入住', community: '友谊宾馆家属院', area: '22㎡', layout: '1室1厅', price: 4500, url: 'https://m.ke.com/bj/zufang/', district: '人民大学' },
  { title: '朝南一居 独卫 精装修', community: '北京理工大学家属区', area: '20㎡', layout: '1室1厅', price: 4100, url: 'https://m.ke.com/bj/zufang/', district: '人民大学' },

  // 海淀黄庄 / 中关村核心
  { title: '精装开间 近地铁 拎包入住', community: '海淀黄庄小区', area: '18㎡', layout: '开间', price: 4200, url: 'https://m.ke.com/bj/zufang/', district: '海淀黄庄' },
  { title: '一室一厅 拎包入住 独立厨卫', community: '中关村东路甲6号', area: '22㎡', layout: '1室1厅', price: 4800, url: 'https://m.ke.com/bj/zufang/', district: '中关村' },
  { title: '一居 精装修 拎包入住', community: '中关村南三街', area: '14㎡', layout: '1室', price: 3300, url: 'https://m.ke.com/bj/zufang/', district: '中关村' },
  { title: '开间 独立厨卫 精装', community: '中关村SOHO', area: '16㎡', layout: '开间', price: 5200, url: 'https://m.ke.com/bj/zufang/', district: '中关村' },
  { title: '南向一居 拎包入住', community: '海淀图书城小区', area: '19㎡', layout: '1室1厅', price: 4600, url: 'https://m.ke.com/bj/zufang/', district: '海淀黄庄' },

  // 知春里 / 知春路
  { title: '朝南一居 独卫 精装修', community: '知春里小区', area: '20㎡', layout: '1室1厅', price: 3600, url: 'https://m.ke.com/bj/zufang/', district: '知春里' },
  { title: '一居 拎包入住 近地铁', community: '知春路小区', area: '20㎡', layout: '1室1厅', price: 4100, url: 'https://m.ke.com/bj/zufang/', district: '知春路' },
  { title: '精装开间 近地铁', community: '大钟寺小区', area: '17㎡', layout: '开间', price: 3900, url: 'https://m.ke.com/bj/zufang/', district: '知春路' },
  { title: '合租主卧 限男生', community: '青云北区', area: '13㎡', layout: '合租主卧', price: 2700, url: 'https://m.ke.com/bj/zufang/', district: '知春里' },
  { title: '一室一厅 精装 拎包入住', community: '盈都大厦', area: '24㎡', layout: '1室1厅', price: 5300, url: 'https://m.ke.com/bj/zufang/', district: '知春路' },

  // 五道口 / 学院路
  { title: '开间 独立厨卫 精装', community: '华清嘉园', area: '16㎡', layout: '开间', price: 5200, url: 'https://m.ke.com/bj/zufang/', district: '五道口' },
  { title: '一居 拎包入住 近地铁', community: '东升园小区', area: '21㎡', layout: '1室1厅', price: 4400, url: 'https://m.ke.com/bj/zufang/', district: '五道口' },
  { title: '合租主卧 限女生', community: '语言大学家属院', area: '14㎡', layout: '合租主卧', price: 3100, url: 'https://m.ke.com/bj/zufang/', district: '五道口' },
  { title: '南向一居 精装', community: '展春园小区', area: '19㎡', layout: '1室1厅', price: 3800, url: 'https://m.ke.com/bj/zufang/', district: '五道口' },

  // 魏公村 / 国家图书馆
  { title: '一居 精装修 拎包入住', community: '魏公村小区', area: '25㎡', layout: '1室1厅', price: 5500, url: 'https://m.ke.com/bj/zufang/', district: '魏公村' },
  { title: '开间 近地铁 拎包入住', community: '民族大学家属院', area: '17㎡', layout: '开间', price: 4000, url: 'https://m.ke.com/bj/zufang/', district: '魏公村' },
  { title: '一室 精装 拎包入住', community: '国家图书馆家属区', area: '15㎡', layout: '1室', price: 3400, url: 'https://m.ke.com/bj/zufang/', district: '国家图书馆' },
  { title: '合租次卧 限男生', community: '白石桥小区', area: '11㎡', layout: '合租次卧', price: 2500, url: 'https://m.ke.com/bj/zufang/', district: '国家图书馆' },

  // 北土城 / 牡丹园
  { title: '一居 精装修 拎包入住', community: '牡丹园小区', area: '23㎡', layout: '1室1厅', price: 4700, url: 'https://m.ke.com/bj/zufang/', district: '北土城' },
  { title: '开间 独卫 精装', community: '北辰世纪中心', area: '18㎡', layout: '开间', price: 4900, url: 'https://m.ke.com/bj/zufang/', district: '北土城' },
  { title: '合租主卧 近地铁', community: '健翔桥小区', area: '13㎡', layout: '合租主卧', price: 2800, url: 'https://m.ke.com/bj/zufang/', district: '北土城' },

  // 望京 / 西二旗（多区域覆盖）
  { title: '一居 精装 拎包入住', community: '望京西园三区', area: '24㎡', layout: '1室1厅', price: 5100, url: 'https://m.ke.com/bj/zufang/', district: '望京' },
  { title: '开间 近地铁 独卫', community: '宝星园', area: '16㎡', layout: '开间', price: 4800, url: 'https://m.ke.com/bj/zufang/', district: '望京' },
  { title: '合租主卧 限女生', community: '融泽嘉园', area: '14㎡', layout: '合租主卧', price: 2600, url: 'https://m.ke.com/bj/zufang/', district: '西二旗' },
  { title: '一居 精装修 拎包入住', community: '领秀新硅谷', area: '22㎡', layout: '1室1厅', price: 4300, url: 'https://m.ke.com/bj/zufang/', district: '西二旗' },
];

export class MockProvider implements RentalProvider {
  readonly name = 'mock' as const;

  async search(req: SearchRequest): Promise<RawRental[]> {
    // 模拟网络延迟
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 400));

    let list = [...MOCK_DATA];

    // 按地址关键词粗略过滤所属区域（正式版由后端 geocode + 半径过滤）
    const addr = req.address?.trim();
    if (addr) {
      const matched = list.filter((r) => addr.includes(r.district) || r.district.includes(addr));
      // 若匹配到具体区域，优先返回该区域；否则返回全部（模拟"周边"语义）
      if (matched.length >= 3) list = matched;
    }

    // 价格过滤
    const min = req.priceMin ?? 0;
    const max = req.priceMax ?? 99999;
    list = list.filter((r) => r.price >= min && r.price <= max);

    // 限制数量
    const limit = req.limit ?? 30;
    return list.slice(0, limit).map(({ district, ...rest }) => rest);
  }
}
