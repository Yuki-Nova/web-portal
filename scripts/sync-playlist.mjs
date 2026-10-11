import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

/** 拉取歌单原始数据；任何异常都抛出，由调用方决定降级行为 */
async function fetchPlaylist(playlistId) {
  const url = `https://music.163.com/api/playlist/detail?id=${encodeURIComponent(playlistId)}`;
  const res = await fetch(url, { headers: NETEASE_HEADERS, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const payload = await res.json();
  if (payload.code !== 200) throw new Error(`接口返回 code=${payload.code}`);

  const playlist = payload.result || payload.playlist;
  if (!playlist || !Array.isArray(playlist.tracks) || playlist.tracks.length === 0) {
    throw new Error('返回结构异常或歌单为空');
  }
  return playlist;
}

/** 裁剪成前端真正需要的字段：原始响应约 600 KB，裁剪后约 20 KB */
function normalize(playlist, playlistId, maxTracks) {
  let tracks = playlist.tracks
    .map((track) => ({
      id: track.id,
      name: track.name || '',
      artist: (track.artists || track.ar || []).map((a) => a.name).join(' / '),
      album: (track.album || track.al || {}).name || '',
      duration: track.duration || track.dt || 0,
      // 版权标记：0 免费 / 1 VIP / 4 购买专辑 / 8 低音质免费。
      // 仅供前端提示，不代表官方播放器一定拒绝播放。
      fee: typeof track.fee === 'number' ? track.fee : 0,
    }))
    .filter((track) => track.id && track.name);

  if (maxTracks > 0) tracks = tracks.slice(0, maxTracks);

  return {
    id: String(playlistId),
    name: playlist.name || '',
    cover: toHttps(playlist.coverImgUrl || ''),
    trackCount: tracks.length,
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
    const playlist = await fetchPlaylist(playlistId);
    next = normalize(playlist, playlistId, Number(config.maxTracks) || 0);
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

  fs.writeFileSync(targetJson, JSON.stringify(next), 'utf8');
  const kb = (fs.statSync(targetJson).size / 1024).toFixed(1);
  console.log(
    `[sync-playlist] 已同步歌单《${next.name}》${next.tracks.length} 首 → ` +
      `${path.relative(projectRoot, targetJson)}（${kb} KB）`
  );
}

// 直接运行模式
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await syncPlaylist();
}
