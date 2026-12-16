import { articleSegments } from '../articleSegments';

describe('articleSegments', () => {
  it('turns a video link that stands alone into a player', () => {
    const segments = articleSegments(
      '# Maria\n\nVeja como funciona:\n\nhttps://www.youtube.com/watch?v=abc123\n\nFim.'
    );

    expect(segments.map(({ type }) => type)).toEqual([
      'html',
      'iframe',
      'html',
    ]);
    expect(segments[0].html).toContain('Veja como funciona');
    expect(segments[1].src).toBe(
      'https://www.youtube-nocookie.com/embed/abc123'
    );
  });

  it('plays uploaded mp4 files', () => {
    const url = 'https://chat.example.com/rails/active_storage/x/aula.mp4';

    expect(articleSegments(`[aula.mp4](${url})`)).toEqual([
      { type: 'video', src: url },
    ]);
  });

  it('keeps links inside a sentence and other links as text', () => {
    const [segment, ...rest] = articleSegments(
      'Assista https://youtu.be/abc123 hoje.\n\nhttps://coesasolar.com.br'
    );

    expect(rest).toEqual([]);
    expect(segment.html).toContain('https://youtu.be/abc123');
    expect(segment.html).toContain('https://coesasolar.com.br');
  });

  it('handles empty articles', () => {
    expect(articleSegments(undefined)).toEqual([]);
  });
});
