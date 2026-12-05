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

hexo.extend.generator.register('zine-pages', function (locals) {
  const posts = locals.posts.sort('-date').toArray();

  const searchIndex = posts.map(function (post) {
    return {
      title: post.title,
      url: '/' + post.path,
      date: post.date.format('YYYY.MM.DD'),
      cats: post.categories && post.categories.length
        ? post.categories.toArray().map(function (c) { return c.name; })
        : ['手记'],
      tags: post.tags && post.tags.length
        ? post.tags.toArray().map(function (t) { return t.name; })
        : [],
      text: plain(post.content).slice(0, 6000)
    };
  });

  return [
    {
      path: 'search.json',
      data: JSON.stringify(searchIndex)
    },
    {
      path: 'tags/index.html',
      layout: 'tags',
      data: { title: '标签', type: 'tags' }
    },
    {
      path: 'categories/index.html',
      layout: 'categories',
      data: { title: '分类', type: 'categories' }
    },
    {
      path: 'about/index.html',
      layout: 'about',
      data: { title: '关于' }
    },
    {
      path: '404.html',
      layout: '404',
      data: { title: '页面走丢了' }
    }
  ];
});
