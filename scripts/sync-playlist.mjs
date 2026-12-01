import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileAtomic } from './lib/atomic-write.mjs';

/**
 * 构建期抓取网易云歌单 → public/playlist.json（供站内播放器按需 fetch）。
 *
 * 为什么是「构建期生成 + 提交进仓库」而不是运行时接口：
 *   1. 线上是纯静态产物，服务器上没有 Node 运行环境（见 AGENTS.md 第六节）；
 *   2. music.163.com 的接口不带 CORS 头，浏览器端无法直接 fetch；
 *   3. 与 public/gallery.json 的既有模式一致：生成型数据由脚本产出，不要手改。
 *
 * 为什么不抓音频直链：实测 music.163.com 已封掉无凭据的取流
 *   （/song/media/outer/url 一律 302 到 /404，未加密的 enhance/player/url 返回 code=-110），
 *   所以播放交给官方外链播放器 iframe，本脚本只提供歌单元数据。
 *
 * 本脚本**不进 npm run build**：构建不应依赖外网，网络失败会阻断发版。
 * 换歌单后手动执行 npm run sync:playlist，再随发布一起上线。
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const configPath = path.join(projectRoot, 'src', 'data', 'playlist.config.json');
const targetJson = path.join(projectRoot, 'public', 'playlist.json');

/** 网易云接口要求带 Referer，否则可能被拒或被判定为爬虫 */
const NETEASE_HEADERS = {
  Referer: 'https://music.163.com/',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
};

/** 封面等资源在接口里常为 http，站点是 https，必须升级，否则被混合内容策略拦掉 */
function toHttps(url) {
  if (!url || typeof url !== 'string') return '';
  return url.startsWith('http://') ? `https://${url.slice(7)}` : url;
}

/**
 * 拉歌单元信息 + 全量曲目 id。
 *
 * 必须用 v3 接口：`/api/playlist/detail` 对**普通歌单**在未登录下只返回前 10 首 tracks，
 * 连 trackCount 都被压成 10（实测一个真实 138 首的歌单，旧接口报 10 首、tracks 也 10 首），
 * 只有官方榜单（如热歌榜）才给全量。`/api/v3/playlist/detail` 会给出真实 trackCount
 * 与**完整的 trackIds**（138 个），但 tracks 同样只带 10 首，所以曲目详情必须另按 id 批量补。
 */
async function fetchPlaylistMeta(playlistId) {
  const url = `https://music.163.com/api/v3/playlist/detail?id=${encodeURIComponent(playlistId)}&n=1000&s=0`;
  const res = await fetch(url, { headers: NETEASE_HEADERS, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const payload = await res.json();
  if (payload.code !== 200) throw new Error(`接口返回 code=${payload.code}`);

  const playlist = payload.playlist || payload.result;
  if (!playlist) throw new Error('返回结构异常');
  return playlist;
}

/** trackIds 的元素可能是数字，也可能是 { id, v, at... } 对象，两种都要兼容 */
function extractTrackIds(playlist) {
  return (playlist.trackIds || [])
    .map((item) => (item && typeof item === 'object' ? item.id : item))
    .filter((id) => typeof id === 'number' && id > 0);
}

/** 分批按 id 取曲目详情：一次 GET 塞太多 id 会超 URL 长度，50 一批 */
async function fetchTracksByIds(ids) {
  const CHUNK_SIZE = 50;
  const byId = new Map();

  for (let offset = 0; offset < ids.length; offset += CHUNK_SIZE) {
    const chunk = ids.slice(offset, offset + CHUNK_SIZE);
    const idsParam = encodeURIComponent(`[${chunk.join(',')}]`);
    const url = `https://music.163.com/api/song/detail?ids=${idsParam}`;
    const res = await fetch(url, { headers: NETEASE_HEADERS, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`批量取曲目详情 HTTP ${res.status}`);

    const payload = await res.json();
    if (payload.code !== 200) throw new Error(`批量取曲目详情 code=${payload.code}`);
    for (const song of payload.songs || []) byId.set(song.id, song);
  }
  return byId;
}

/** 裁剪成前端真正需要的字段：原始响应几十 KB，裁剪后约 1~25 KB */
function normalize(playlist, songs, playlistId, maxTracks) {
  let tracks = songs
    .map((track) => ({
      id: track.id,
      name: track.name || '',
      artist: (track.artists || track.ar || []).map((a) => a.name).join(' / '),
      album: (track.album || track.al || {}).name || '',
      duration: track.duration || track.dt || 0,
      // 版权标记：0 免费 / 1 VIP / 4 购买专辑 / 8 低音质免费。
      // 官方外链播放器对未登录访客只放免费的，VIP 曲目须访客自己登录会员账号。
      fee: typeof track.fee === 'number' ? track.fee : 0,
    }))
    .filter((track) => track.id && track.name);

  if (maxTracks > 0) tracks = tracks.slice(0, maxTracks);

  return {
    id: String(playlistId),
    name: playlist.name || '',
    cover: toHttps(playlist.coverImgUrl || ''),
    trackCount: tracks.length,
    // 歌单声明的曲目总数：与 trackCount 不等时说明有歌取不到详情（下架/无版权）
    declaredCount: typeof playlist.trackCount === 'number' ? playlist.trackCount : tracks.length,
    updatedAt: new Date().toISOString().slice(0, 10),
    tracks,
  };
}

export async function syncPlaylist() {
  if (!fs.existsSync(configPath)) {
    console.error(`[sync-playlist] 找不到歌单配置: ${configPath}`);
    process.exitCode = 1;
    return;
  }

  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (err) {
    console.error(`[sync-playlist] 配置解析失败: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const playlistId = String(config.playlistId || '').trim();
  if (!/^\d+$/.test(playlistId)) {
    console.error(`[sync-playlist] playlistId 必须是纯数字，当前为「${playlistId}」`);
    process.exitCode = 1;
    return;
  }

  let next;
  try {
    const playlist = await fetchPlaylistMeta(playlistId);
    const ids = extractTrackIds(playlist);
    const inlineTracks = Array.isArray(playlist.tracks) ? playlist.tracks : [];

    let songs;
    if (ids.length) {
      const byId = await fetchTracksByIds(ids);
      // 按歌单原顺序组装；取不到详情的（下架/无版权）跳过并如实告知
      songs = ids.map((id) => byId.get(id)).filter(Boolean);
      const missing = ids.length - songs.length;
      if (missing > 0) {
        console.warn(`[sync-playlist] 有 ${missing} 首取不到详情（可能已下架或无版权），已跳过`);
      }
      if (!songs.length) songs = inlineTracks;
    } else {
      songs = inlineTracks;
    }

    if (!songs.length) throw new Error('歌单为空或返回结构异常');
    next = normalize(playlist, songs, playlistId, Number(config.maxTracks) || 0);
  } catch (err) {
    // 抓取失败一律保留旧文件：宁可歌单陈旧，也不能把站点发成空播放器
    console.error(`[sync-playlist] 拉取歌单 ${playlistId} 失败: ${err.message}`);
    if (fs.existsSync(targetJson)) {
      console.error(`[sync-playlist] 已保留现有 ${path.relative(projectRoot, targetJson)}，请检查网络或歌单 ID`);
    } else {
      console.error('[sync-playlist] 且当前没有可用的旧文件，站内播放器将显示为空');
    }
    process.exitCode = 1;
    return;
  }

  // 歌单未变化时不重写文件，避免每次执行都产生 updatedAt 的假 diff。
  // 比较刻意**不含 cover**：网易云会在 p1~p4.music.126.net 之间轮换封面域名
  // （实测同一资源的路径完全一致，仅 host 不同），纳入比较会导致每次都判为「有变化」。
  if (fs.existsSync(targetJson)) {
    try {
      const prev = JSON.parse(fs.readFileSync(targetJson, 'utf8'));
      const unchanged =
        prev.name === next.name && JSON.stringify(prev.tracks) === JSON.stringify(next.tracks);
      if (unchanged) {
        console.log(`[sync-playlist] 歌单未变化（${next.tracks.length} 首），跳过写入`);
        return;
      }
    } catch {
      // 旧文件损坏则直接覆盖
    }
  }

  writeFileAtomic(targetJson, JSON.stringify(next));
  const kb = (fs.statSync(targetJson).size / 1024).toFixed(1);
  const gap = next.declaredCount - next.tracks.length;
  console.log(
    `[sync-playlist] 已同步歌单《${next.name}》${next.tracks.length} 首 → ` +
      `${path.relative(projectRoot, targetJson)}（${kb} KB）` +
      (gap > 0 ? `，另有 ${gap} 首未收录` : '')
  );
}

// 直接运行模式：未捕获的 rejection 会让 Node 以非零码退出，但报错不可读，
// 这里显式 catch 并保留旧文件（抓取失败绝不能把线上歌单发成空播放器）。
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    await syncPlaylist();
  } catch (err) {
    console.error(`[sync-playlist] 未预期的错误: ${err?.stack || err}`);
    process.exitCode = 1;
  }
}
