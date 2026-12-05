'use strict';

let stripHTML;
try {
  stripHTML = require('hexo-util').stripHTML;
} catch (e) {
  stripHTML = function (str) {
    return String(str || '').replace(/<[^>]*>/g, ' ');
  };
}

function plain(html) {
  return stripHTML(String(html || ''))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function wordsOf(post) {
  const content = typeof post === 'string' ? post : (post && (post.content || post.excerpt)) || '';
  const text = plain(content);
  const cjk = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9][A-Za-z0-9'’._-]*/g) || []).length;
  return cjk + latin * 2;
}

function tagsOf(post) {
  if (!post || !post.tags) return [];
  return post.tags.toArray ? post.tags.toArray() : [];
}

function categoryOf(post) {
  if (!post) return '手记';
  const cats = post.categories;
  if (cats && cats.length) {
    const first = cats.first ? cats.first() : cats[0];
    return first && first.name ? first.name : '手记';
  }
  return '手记';
}

hexo.extend.helper.register('zine_plain', plain);

hexo.extend.helper.register('zine_words', function (post) {
  return wordsOf(post);
});

hexo.extend.helper.register('zine_reading', function (post) {
  return Math.max(1, Math.round(wordsOf(post) / 350));
});

hexo.extend.helper.register('zine_lede', function (post, len) {
  const limit = len || 76;
  const raw = (post && (post.description || post.excerpt || post.content)) || '';
  let text = plain(raw);
  if (text.length > limit) {
    text = text.slice(0, limit).replace(/[，。；：、\s"'”’]+$/g, '') + '…';
  }
  return text;
});

hexo.extend.helper.register('zine_num', function (n) {
  return String(Number(n) || 0).padStart(3, '0');
});

hexo.extend.helper.register('zine_ord', function (n) {
  return String(Number(n) || 0).padStart(2, '0');
});

hexo.extend.helper.register('zine_cat', categoryOf);
hexo.extend.helper.register('zine_tags', tagsOf);

hexo.extend.helper.register('zine_first_tag', function (post) {
  const tags = tagsOf(post);
  return tags.length ? tags[0].name : 'NOTE';
});

hexo.extend.helper.register('zine_year', function () {
  return new Date().getFullYear();
});

hexo.extend.helper.register('zine_menu_key', function (page) {
  const key = page && (page.layout || '');
  const path = String((page && page.path) || '');
  if (key === 'about' || path.indexOf('about/') === 0) return 'about';
  if (key === 'tags' || path.indexOf('tags/') === 0) return 'tags';
  if (key === 'categories' || path.indexOf('categories/') === 0) return 'categories';
  if (key === 'archive' || path.indexOf('archives/') === 0) return 'archive';
  return 'notes';
});

hexo.extend.helper.register('zine_year_groups', function (posts) {
  const groups = [];
  const map = {};
  posts.forEach(function (post) {
    const year = post.date.year();
    if (!map[year]) {
      map[year] = { year: year, posts: [] };
      groups.push(map[year]);
    }
    map[year].posts.push(post);
  });
  return groups;
});
