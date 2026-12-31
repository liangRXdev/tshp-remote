// 產生 site/videos.json。
// 有 YOUTUBE_API_KEY：YouTube Data API（完整清單、日期、片長、播放清單）。
// 沒有金鑰：官方嵌入播放器讀取頻道上傳清單的影片編號，再以 oEmbed 查公開標題。
import fs from 'node:fs';
import http from 'node:http';
const CHANNEL = 'UCcuPxKT3h1wvxjCw8x_FB1w', UPLOADS = 'UU' + CHANNEL.slice(2);
const OUT = new URL('../site/videos.json', import.meta.url);
const key = process.env.YOUTUBE_API_KEY;
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { videos: [] };

async function api(path, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
  Object.entries(params).forEach(([k, v]) => v && u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'x-goog-api-key': key } });
  if (!r.ok) throw new Error(`YouTube API ${path} ${r.status}`);
  return r.json();
}
async function all(path, params) {
  const out = []; let pageToken;
  do { const d = await api(path, { ...params, maxResults: '50', pageToken }); out.push(...d.items); pageToken = d.nextPageToken; } while (pageToken);
  return out;
}
const iso = s => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
async function viaApi() {
  const map = new Map();
  for (const i of await all('playlistItems', { part: 'snippet,contentDetails', playlistId: UPLOADS })) {
    if (/^(Private|Deleted) video$/.test(i.snippet.title)) continue;
    map.set(i.contentDetails.videoId, { id: i.contentDetails.videoId, title: i.snippet.title, date: (i.contentDetails.videoPublishedAt || '').slice(0, 10), playlists: [] });
  }
  const ids = [...map.keys()];
  for (let i = 0; i < ids.length; i += 50) (await api('videos', { part: 'contentDetails', id: ids.slice(i, i + 50).join(',') })).items.forEach(v => { map.get(v.id).duration = iso(v.contentDetails.duration); });
  for (const p of await all('playlists', { part: 'snippet', channelId: CHANNEL }))
    for (const i of await all('playlistItems', { part: 'contentDetails', playlistId: p.id })) map.get(i.contentDetails.videoId)?.playlists.push(p.snippet.title);
  return [...map.values()];
}
async function viaPlayer() {
  const { chromium } = await import('playwright-core');
  const page = `<!DOCTYPE html><meta charset=utf-8><div id=p></div><script>
    function onYouTubeIframeAPIReady(){const p=new YT.Player('p',{width:640,height:360,events:{
      onReady:()=>p.cuePlaylist({listType:'playlist',list:'${UPLOADS}'}),
      onStateChange:()=>{const l=p.getPlaylist();if(l&&l.length)window.ids=l},onError:e=>{window.err=e.data}}})}
  </script><script src="https://www.youtube.com/iframe_api"></script>`;
  const srv = http.createServer((q, r) => r.setHeader('content-type', 'text/html').end(page)).listen(0, '127.0.0.1');
  await new Promise(ok => srv.once('listening', ok));
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`);
    await p.waitForFunction(() => window.ids || window.err, null, { timeout: 45000 });
    const ids = await p.evaluate(() => window.ids);
    if (!ids) throw new Error('播放器錯誤 ' + await p.evaluate(() => window.err));
    const known = new Map(old.videos.filter(v => !v.untitled).map(v => [v.id, v])), out = [];
    for (const id of ids) {
      if (known.has(id)) { out.push(known.get(id)); continue; }
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
      out.push(r.ok ? { id, title: (await r.json()).title } : { id, title: '標題讀取失敗', untitled: true });
      await new Promise(ok => setTimeout(ok, 150));
    }
    if (ids.length >= 200) console.warn('::warning::播放器清單可能有約 200 支的上限，設定 YOUTUBE_API_KEY 可取得完整清單');
    return out;
  } finally { await b.close(); srv.close(); }
}
const videos = key ? await viaApi() : await viaPlayer();
const bad = videos.filter(v => v.untitled).length;
// 防呆：來源異常時不覆蓋既有清單
if (!videos.length || videos.length < old.videos.length * 0.8 || bad > videos.length / 4) throw new Error(`結果異常：${videos.length} 支（原 ${old.videos.length}），${bad} 支無標題`);
if (JSON.stringify(videos) === JSON.stringify(old.videos)) console.log('沒有變動');
else fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), videos }, null, 1) + '\n');
console.log(`${videos.length} 支影片，${bad} 支無標題，來源：${key ? 'Data API' : '嵌入播放器'}`);
