import {
  htmlArticleDocument,
  htmlFromDocument,
  imageMarkup,
  isHtmlArticle,
  pageFromText,
  toHtmlArticle,
  videoMarkup,
} from '../articleHtml';

describe('articleHtml', () => {
  it('tells an HTML page from a text article', () => {
    expect(isHtmlArticle('\n<!DOCTYPE html><h1>Oi</h1>')).toBe(true);
    expect(isHtmlArticle('# Oi')).toBe(false);
    expect(isHtmlArticle(null)).toBe(false);
    expect(isHtmlArticle(toHtmlArticle('<h1>Oi</h1>'))).toBe(true);
  });

  it('blocks scripts before anything the page brings', () => {
    const page = htmlArticleDocument('<!doctype html><script>x()</script>');
    expect(page.indexOf("script-src 'none'")).toBeLessThan(
      page.indexOf('<script>')
    );
  });

  it('gives back the edited page without what the frame added', () => {
    const page = '<!doctype html><html><body><h1>Oi</h1></body></html>';
    const doc = new DOMParser().parseFromString(
      htmlArticleDocument(page),
      'text/html'
    );
    doc.querySelector('h1').textContent = 'Olá';

    const edited = htmlFromDocument(doc);
    expect(edited).toContain('<h1>Olá</h1>');
    expect(edited).not.toContain('Content-Security-Policy');
    expect(isHtmlArticle(edited)).toBe(true);
  });

  it('builds the markup of images and videos', () => {
    expect(imageMarkup('https://x.test/a"b.png')).toContain('a&quot;b.png');
    expect(videoMarkup('https://youtu.be/abc123')).toContain(
      '<iframe src="https://www.youtube-nocookie.com/embed/abc123"'
    );
    expect(videoMarkup('https://x.test/blobs/123')).toContain(
      '<video src="https://x.test/blobs/123" controls'
    );
  });

  it('turns a text article into a page', () => {
    const page = pageFromText('Olá **mundo**', 'Guia <1>');
    expect(isHtmlArticle(page)).toBe(true);
    expect(page).toContain('<h1>Guia &lt;1></h1>');
    expect(page).toContain('<strong>mundo</strong>');
  });
});
