/* NGi-provider
{
  "api_version": 1,
  "id": "plugin_heyzo",
  "name": "HEYZO",
  "version": "1.1.1",
  "description": "HEYZO 官方站",
  "base_url": "https://www.heyzo.com",
  "categories": ["jav_uncensored"],
  "actor_gender": "F"
}
*/

const FALLBACK_BASE = 'https://www.heyzo.com';
const MOVIE_BASE = '/movie/';
const RSC_PARAM = '_rsc=1';
const OUTLINE_LIMIT = 3000;
const MAKER = 'HEYZO';

const clean = (value) => String(value == null ? '' : value).replace(/[\s\u3000]+/g, ' ').trim();

const decodeEntities = (text) =>
  String(text == null ? '' : text)
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (m, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&');

const plain = (html) =>
  decodeEntities(
    clean(
      String(html == null ? '' : html)
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/(p|div|li|h\d)>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
  );

const mediaUrl = (value) => {
  const text = String(value == null ? '' : value).trim();
  return text.indexOf('//') === 0 ? 'https:' + text : text;
};

// 站点只放行带 _rsc 参数请求的页面，所有页面请求都要追加
const withRsc = (url) => {
  const text = String(url == null ? '' : url);
  if (/_rsc=/i.test(text)) return text;
  return text + (text.indexOf('?') >= 0 ? '&' : '?') + RSC_PARAM;
};

const baseOf = (ctx) => {
  const base = ctx && ctx.baseUrl ? String(ctx.baseUrl) : '';
  return (base || FALLBACK_BASE).replace(/\/+$/, '');
};

const pathOf = (value) => {
  const text = clean(value);
  const m = text.match(/^https?:\/\/[^/]+(\/[^]*)$/i);
  if (m) return m[1];
  return text.charAt(0) === '/' ? text : '/' + text;
};

const absoluteOf = (ctx, value) => baseOf(ctx) + pathOf(value);

const movieIdOf = (number) => {
  const runs = String(number == null ? '' : number).match(/\d{1,6}/g);
  if (!runs || !runs.length) return '';
  const last = runs[runs.length - 1];
  return last.length >= 4 ? last : ('0000' + last).slice(-4);
};

const idOfUrl = (url) => {
  const m = String(url == null ? '' : url).match(/\/movie\/(\d{1,6})/i);
  return m ? m[1] : '';
};

const mediaOf = (html) => {
  const text = String(html == null ? '' : html);
  const og = text.match(/property="og:image"\s+content="([^"]+)"/i);
  const media = text.match(/\/contents\/(\d+)\/(\d+)\//);
  const gallery = [];
  const re = /gallery(?:%2F|\/)(?:thumbnail_)?(\d{3})\.jpg/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (gallery.indexOf(m[1]) < 0) gallery.push(m[1]);
  }
  gallery.sort();
  return {
    label: media ? media[1] : '3000',
    id: media ? media[2] : '',
    og: og ? decodeEntities(og[1]) : '',
    gallery: gallery,
  };
};

const titleOf = (html) => {
  const text = String(html == null ? '' : html);
  const h1 = text.match(/<h1[^>]*>([^]*?)<\/h1>/i);
  if (h1) {
    const value = plain(h1[1]);
    if (value) return value;
  }
  const og = text.match(/property="og:title"\s+content="([^"]*)"/i);
  if (og) return clean(decodeEntities(og[1])).replace(/\s*\|\s*HEYZO\s*$/i, '');
  return '';
};

const outlineOf = (html) => {
  const text = String(html == null ? '' : html);
  const body = text.match(/<p[^>]*class="[^"]*Movie_memo[^"]*"[^>]*>([^]*?)<\/p>/i);
  let outline = body ? plain(body[1]) : '';
  if (!outline) {
    const og = text.match(/property="og:description"\s+content="([^"]*)"/i);
    if (og) outline = clean(decodeEntities(og[1]));
  }
  return outline.length > OUTLINE_LIMIT ? outline.slice(0, OUTLINE_LIMIT) : outline;
};

const rowOf = (html, label) => {
  const re = new RegExp('<span[^>]*>\\s*' + label + '\\s*</span>([^]*?)(?=<div[^>]*class="[^"]*Movie_item|$)', 'i');
  const m = String(html == null ? '' : html).match(re);
  return m ? m[1] : '';
};

const linksOf = (fragment) => {
  const out = [];
  const re = /<a[^>]*href="([^"]*)"[^>]*>([^]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(fragment == null ? '' : fragment))) !== null) {
    const text = plain(m[2]);
    if (text) out.push({ href: m[1], text: text });
  }
  return out;
};

const textsOf = (fragment) => {
  const out = [];
  const links = linksOf(fragment);
  for (let i = 0; i < links.length; i += 1) {
    if (out.indexOf(links[i].text) < 0) out.push(links[i].text);
  }
  return out;
};

const trailerOf = (html) => {
  const text = String(html == null ? '' : html);
  const patterns = [
    /property="og:video"\s+content="([^"]+?\.(?:m3u8|mp4)(?:\?[^"]*)?)"/i,
    /"contentUrl"\s*:\s*"([^"]+?\.(?:m3u8|mp4)(?:\?[^"]*)?)"/i,
  ];
  for (let i = 0; i < patterns.length; i += 1) {
    const m = text.match(patterns[i]);
    if (m && m[1]) return mediaUrl(decodeEntities(m[1].replace(/\\\//g, '/')));
  }
  return '';
};

const dateOf = (text) => {
  const m = clean(text).match(/(\d{4})\s*[年\/\-.]\s*(\d{1,2})\s*[月\/\-.]\s*(\d{1,2})/);
  if (!m) return '';
  return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
};

const parseDetail = (html, url) => {
  const media = mediaOf(html);
  const id = idOfUrl(url) || media.id;
  const dir = 'https://www.heyzo.com/contents/' + media.label + '/' + (media.id || id) + '/';

  const result = {};
  if (id) result.Number = 'HEYZO-' + id;

  const title = titleOf(html);
  if (title) {
    result.Title = title;
    result.OriginalTitle = title;
  }

  const actors = textsOf(rowOf(html, '出演'));
  if (actors.length) result.Actors = actors;

  result.Studio = MAKER;
  result.Publisher = MAKER;

  const series = textsOf(rowOf(html, 'シリーズ'));
  if (series.length) result.Series = series[0];

  const tags = textsOf(rowOf(html, 'タグ'));
  if (tags.length) result.Tags = tags;

  const release = dateOf(rowOf(html, '配信日'));
  if (release) {
    result.Release = release;
    result.Year = Number(release.slice(0, 4));
  }

  const outline = outlineOf(html);
  if (outline) result.Outline = outline;

  const gallery = [];
  for (let i = 0; i < media.gallery.length; i += 1) {
    gallery.push(mediaUrl(dir + 'gallery/' + media.gallery[i] + '.jpg'));
  }
  if (gallery.length) result.Cover = gallery[0];
  else if (media.og) result.Cover = mediaUrl(media.og);

  result.Poster = mediaUrl(dir + 'images/player_thumbnail.jpg');
  if (gallery.length > 1) result.ExtraFanart = gallery.slice(1);

  const trailer = trailerOf(html);
  if (trailer) result.Trailer = trailer;

  return result;
};

export default {
  async search(ctx, number) {
    const id = movieIdOf(number);
    if (!id) {
      ctx.log('无法从番号解析出数字 id：' + number);
      return [];
    }
    const url = withRsc(absoluteOf(ctx, MOVIE_BASE + id));
    let html = '';
    try {
      html = await ctx.http.get(url);
    } catch (error) {
      ctx.log('请求失败：' + url + ' —— ' + error);
      return [];
    }
    const text = String(html == null ? '' : html);
    if (text.length < 2000 || !/<h1[^>]*>/i.test(text)) {
      ctx.log('页面无有效内容，判定番号不存在：' + url);
      return [];
    }
    ctx.log('命中：' + number + ' -> ' + url);
    return [{ number: String(number), url: url }];
  },

  async detail(ctx, url) {
    const target = withRsc(absoluteOf(ctx, url));
    let html = '';
    try {
      html = await ctx.http.get(target);
    } catch (error) {
      throw new Error('请求 ' + target + ' 失败：' + error);
    }
    const result = parseDetail(String(html == null ? '' : html), target);
    if (!result.Number || !result.Title) {
      throw new Error('详情页缺少番号或标题，请检查页面结构：' + target);
    }
    return result;
  },
};
