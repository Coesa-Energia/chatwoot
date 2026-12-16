// Coesa: each deploy renames the page files, so a tab opened before it can no longer load a page it had not
// visited yet and would stay on the spinner forever. Loading the address again brings the new version.
const MISSING_FILE =
  /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;
const STORAGE_KEY = 'stale_build_reloaded_at';
const RETRY_AFTER = 30000; // in ms; a file that is still missing must not reload the tab in a loop

const reloadedRecently = () => {
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY));
    if (Date.now() - last < RETRY_AFTER) return true;
    sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
    return false;
  } catch {
    return true;
  }
};

export const reloadOnStaleBuild = (error, to) => {
  if (!MISSING_FILE.test(error?.message || '') || reloadedRecently()) return;
  window.location.assign(to.fullPath);
};
