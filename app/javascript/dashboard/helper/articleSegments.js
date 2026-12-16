import MessageFormatter from 'shared/helpers/MessageFormatter.js';
import { embeds } from 'dashboard/helper/markdownEmbeds';

const SRC_REGEX = /\ssrc="([^"]+)"/;

// The player of a link that stands alone in its paragraph, using the same rules as the public help center.
export const embedForLink = href => {
  const embed = embeds.find(({ regex }) => regex.test(href));
  if (!embed) return null;
  const { groups = {} } = href.match(embed.regex);
  const srcTemplate = embed.template.match(SRC_REGEX)?.[1];
  const src = srcTemplate?.replace(
    /%\{(\w+)\}/g,
    (_, key) => groups[key] ?? ''
  );
  if (!src?.startsWith('https://') && !src?.startsWith('http://')) return null;
  return { type: embed.template.includes('<video') ? 'video' : 'iframe', src };
};

// Coesa: splits an article into HTML blocks and video players, so who only reads the help center inside the
// dashboard watches the videos on the page instead of getting a link.
export const articleSegments = content => {
  const html = new MessageFormatter(content ?? '').formattedMessage;
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  const segments = [];
  [...body.childNodes].forEach(node => {
    const link = node.nodeName === 'P' ? node.querySelector('a[href]') : null;
    const isAlone = link && node.textContent.trim() === link.textContent.trim();
    const embed = isAlone ? embedForLink(link.getAttribute('href')) : null;
    if (embed) {
      segments.push(embed);
      return;
    }
    const markup = node.outerHTML ?? node.textContent;
    const last = segments[segments.length - 1];
    if (last?.type === 'html') last.html += markup;
    else if (markup.trim()) segments.push({ type: 'html', html: markup });
  });
  return segments;
};
