// GET/HEAD /media/<key> → 从 KV 读出媒体文件
// KV 不支持服务端 Range，这里手动按浏览器的 Range 头切片返回（206），播放拖进度条可用
export async function onRequest({ request, env, params }) {
  if (!env.MEDIA) return new Response('KV 未绑定', { status: 404 });

  // catch-all 路由的 params.key 是按路径段拆分的数组，要拼回完整键名
  const raw = Array.isArray(params.key) ? params.key.join('/') : String(params.key || '');
  const key = raw.replace(/\/+$/, '');
  if (!key) return new Response('Not Found', { status: 404 });

  // 键名前缀白名单：全站写入 MEDIA 的媒体键只有这七种前缀
  //（upload/import 的 music|video|image、外观背景 bg/、头像 avatars/、专辑封面 covers/、
  //  首页资料卡头像 profile/——2026-11-26 新增，独立于管理员头像）。
  // 备份 backup: 等非媒体键与媒体同库，但含用户哈希等全量敏感数据，绝不允许经公开路由读出
  const ALLOWED = ['music/', 'video/', 'image/', 'bg/', 'avatars/', 'covers/', 'profile/'];
  if (!ALLOWED.some((p) => key.startsWith(p))) return new Response('Not Found', { status: 404 });

  // getWithMetadata 返回 { value, metadata }；KV 有边缘缓存，同地区第二次读取走缓存
  const obj = await env.MEDIA.getWithMetadata(key, { type: 'arrayBuffer', cacheTtl: 300 });
  if (!obj || !obj.value) return new Response('Not Found', { status: 404 });

  const buf = obj.value;
  const size = buf.byteLength;

  const headers = new Headers();
  const mime = (obj.metadata && obj.metadata.mime) || 'application/octet-stream';
  headers.set('Content-Type', mime);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=31536000'); // 键名含唯一 UUID，内容永不变化
  // svg 经同源 /media/ 直开可执行内嵌脚本（后台页与 /api/admin/* 同源，自 XSS 面）：
  // CSP 掐掉脚本/网络能力，作为 <img> 引用不受影响
  if (mime.indexOf('svg') > -1) headers.set('Content-Security-Policy', "default-src 'none'");

  const range = request.headers.get('Range');
  const m = range && range.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] !== '' || m[2] !== '')) {
    let start;
    let end;
    if (m[1] === '') {
      // bytes=-N：取末尾 N 字节
      const n = Number(m[2]);
      if (n <= 0) return rangeNotSatisfiable(headers, size);
      start = Math.max(0, size - n);
      end = size - 1;
    } else {
      start = Number(m[1]);
      end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
    }
    if (start > end || start >= size) return rangeNotSatisfiable(headers, size);

    const slice = buf.slice(start, end + 1);
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(slice.byteLength));
    return new Response(slice, { status: 206, headers });
  }

  headers.set('Content-Length', String(size));
  return new Response(buf, { status: 200, headers });
}

function rangeNotSatisfiable(headers, size) {
  const h = new Headers(headers);
  h.set('Content-Range', `bytes */${size}`);
  return new Response(null, { status: 416, headers: h });
}
