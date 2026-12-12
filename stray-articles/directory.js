(() => {
  const sections = [
    ['inspiration', '灵感', [
      ['long-night', '长夜将尽：3代人的寻亲故事'],
      ['outside', '门外：美国足球不确定的未来'],
      ['godmaking', '造神之路'],
      ['short-drama-ai', '短剧AI化，人该何去何从？']
    ]],
    ['thoughts', '随想', [
      ['iag2-your-finale-my-beginning', '【IAG2.0】你的收官，我的开始']
    ]],
    ['travel', '旅途', []]
  ];

  function summary(title, className) {
    return `<summary class="${className}">${title}<span class="reading-chevron" aria-hidden="true"></span></summary>`;
  }

  function group([id, title, articles]) {
    const links = articles.map(([slug, name]) =>
      `<li><a href="../${slug}/index.html">${name}</a></li>`
    ).join('');
    return `<details class="reading-group" data-section="${id}" open>
      ${summary(title, 'reading-group__title')}
      <div class="reading-panel"><div class="reading-content">
        ${links ? `<ul class="reading-group__list">${links}</ul>` : '<p class="reading-group__empty">暂无文章，敬请期待。</p>'}
      </div></div>
    </details>`;
  }

  const side = document.querySelector('.article-side');
  side.innerHTML = `<details class="reading-directory" open>
    ${summary('选择文章', 'reading-directory__toggle')}
    <div class="reading-panel"><div class="reading-content">
      <nav class="reading-directory__nav" aria-label="文章目录">${sections.map(group).join('')}</nav>
    </div></div>
  </details>`;
  const current = new URL('index.html', location.href).href;
  for (const link of side.querySelectorAll('a')) {
    if (link.href === current) link.setAttribute('aria-current', 'page');
  }
})();
