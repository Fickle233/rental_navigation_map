'use client';

interface Props {
  kind: 'loading' | 'empty' | 'beike' | 'quota' | 'error';
  message?: string;
  hint?: string;
  onRetry?: () => void;
}

const MAP: Record<Props['kind'], { ico: string; h4: string; t: string; cls?: string; btn?: string }> = {
  loading: { ico: '⏳', h4: '正在查询…', t: '正在从贝壳获取房源并地理编码' },
  empty: { ico: '🔍', h4: '该范围没有匹配房源', t: '试试调高预算或扩大半径，或换个地址' },
  beike: { ico: '🔒', h4: '贝壳需要登录或验证', t: '触发了验证码，请在 Chrome 中登录 ke.com 并完成验证后重试', cls: 'err-warning', btn: '打开 ke.com 登录' },
  quota: { ico: '🚦', h4: '地图服务调用已达上限', t: '高德 API 配额超限，请稍后再试', cls: 'err-danger', btn: '稍后重试' },
  error: { ico: '⚠️', h4: '查询出错', t: '请检查网络或稍后重试', cls: 'err-danger', btn: '重试' },
};

export default function StateView({ kind, message, hint, onRetry }: Props) {
  const s = MAP[kind];
  return (
    <div className={`state-view ${s.cls || ''}`}>
      <span className="ico">{s.ico}</span>
      <h4>{s.h4}</h4>
      <div>{message || s.t}</div>
      {hint ? <div style={{ marginTop: 4, fontSize: 11 }}>{hint}</div> : null}
      {s.btn ? (
        <div className="act">
          <button className="primary" onClick={() => {
            if (kind === 'beike') window.open('https://ke.com', '_blank');
            onRetry?.();
          }}>
            {s.btn}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** 骨架屏（6 张占位卡） */
export function SkeletonList() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="skel-card" key={i}>
          <div className="skel p" />
          <div className="skel l1" />
          <div className="skel l2" />
          <div className="skel l3" />
        </div>
      ))}
    </>
  );
}
