import { reloadOnStaleBuild } from '../staleBuild';

describe('reloadOnStaleBuild', () => {
  const to = { fullPath: '/app/accounts/1/portals' };
  const missing = new TypeError(
    'Failed to fetch dynamically imported module: /vite/assets/Page-abc.js'
  );
  const { location } = window;

  beforeEach(() => {
    sessionStorage.clear();
    delete window.location;
    window.location = { assign: vi.fn() };
  });
  afterEach(() => {
    window.location = location;
  });

  it('opens the page again when its file is gone, only once', () => {
    reloadOnStaleBuild(missing, to);
    reloadOnStaleBuild(missing, to);

    expect(window.location.assign).toHaveBeenCalledTimes(1);
    expect(window.location.assign).toHaveBeenCalledWith(to.fullPath);
  });

  it('leaves other errors alone', () => {
    reloadOnStaleBuild(new Error('Network Error'), to);
    expect(window.location.assign).not.toHaveBeenCalled();
  });
});
