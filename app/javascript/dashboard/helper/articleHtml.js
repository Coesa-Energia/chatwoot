import { articleSegments, embedForLink } from './articleSegments';

// Coesa: an article can be a whole HTML page instead of text. It is told apart by how the content starts, so
// drafts, versions and the API need nothing new.
const DOCTYPE = '<!doctype html>';

export const isHtmlArticle = content =>
  (content || '').trimStart().slice(0, DOCTYPE.length).toLowerCase() ===
  DOCTYPE;

export const toHtmlArticle = html =>
  isHtmlArticle(html) ? html : `${DOCTYPE}\n${html}`;

// The page runs inside the dashboard, so it must not run code: styles, images and videos are fine, scripts are
// not. Keep in sync with Article::HTML_PAGE_POLICY, used by the public help center.
const POLICY =
  "script-src 'none'; object-src 'none'; frame-src https:; base-uri 'none'; form-action 'none'";

// Where a click on a link in the page leads. A guide points to the next one with the dashboard's own address, which
// may have been copied from another of its domains, so any /app/ link opens here, in the same tab.
export const articleLinkTarget = href => {
  if (!href) return null;
  if (href.startsWith('#')) {
    return { type: 'section', id: decodeURIComponent(href.slice(1)) };
  }
  if (/^(mailto|tel):/i.test(href)) return { type: 'external', href };
  let url;
  try {
    url = new URL(href, 'http://relative.invalid');
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  if (url.pathname.startsWith('/app/')) {
    return { type: 'app', path: url.pathname + url.search + url.hash };
  }
  if (url.hostname === 'relative.invalid') return null;
  return { type: 'external', href: url.href };
};

export const htmlArticleDocument = content =>
  `${DOCTYPE}<meta data-frame http-equiv="Content-Security-Policy" content="${POLICY}"><meta data-frame charset="utf-8">${content}`;

// The opposite way: the page as it is after being edited on the screen.
export const htmlFromDocument = doc => {
  const page = doc.documentElement.cloneNode(true);
  page.querySelectorAll('[data-frame]').forEach(node => node.remove());
  return `${DOCTYPE}\n${page.outerHTML}`;
};

const escapeAttribute = value =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const imageMarkup = url =>
  `<img src="${escapeAttribute(url)}" alt="" style="display:block;max-width:100%;height:auto;margin:16px 0">`;

const playerMarkup = ({ type, src }) =>
  type === 'video'
    ? `<video src="${escapeAttribute(src)}" controls preload="metadata" style="display:block;width:100%;margin:16px 0"></video>`
    : `<iframe src="${escapeAttribute(src)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen style="display:block;width:100%;aspect-ratio:16/9;border:0;margin:16px 0"></iframe>`;

export const videoMarkup = url =>
  playerMarkup(embedForLink(url) || { type: 'video', src: url });

const PAGE_STYLE = `
  body { max-width: 760px; margin: 0 auto; padding: 32px 20px; font: 16px/1.65 system-ui, sans-serif; color: #1c2024; background: #fff; }
  h1, h2, h3 { line-height: 1.25; text-wrap: balance; }
  h2 { margin-top: 2em; }
  a { color: #2a7a31; }
  img, video, iframe { display: block; max-width: 100%; margin: 24px 0; border: 0; border-radius: 12px; }
  video, iframe { width: 100%; aspect-ratio: 16 / 9; }
`;

// Turns what is already written into a page to continue from.
export const pageFromText = (content, title = '') => {
  const body = articleSegments(content)
    .map(segment =>
      segment.type === 'html' ? segment.html.trim() : playerMarkup(segment)
    )
    .join('\n');
  return `${DOCTYPE}
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</h1>
${body}
</body>
</html>
`;
};
