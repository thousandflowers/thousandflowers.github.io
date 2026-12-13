// Counters that follow GitHub instead of standing still.
//   <data data-live="stars:Raccoon" value="131">131</data>
//   <data data-live="downloads:Forge:.dmg" value="85">85</data>
// The number written in the page is the last one measured by hand. It is what
// shows without JavaScript, and what stays if GitHub does not answer.
(() => {
  const API = 'https://api.github.com/repos/thousandflowers/';
  // one entry per kind of counter: where to ask, and how to read the answer
  const READ = {
    stars: { path: '', count: repo => repo.stargazers_count },
    // ponytail: one page of releases, so the sum stops growing past 100 releases; follow the Link header then
    downloads: { path: '/releases?per_page=100', count: (releases, suffix = '') => releases
      .flatMap(release => release.assets)
      .filter(asset => asset.name.endsWith(suffix))   // the app itself, not the update feed beside it
      .reduce((sum, asset) => sum + asset.download_count, 0) },
  };
  // the visit's memory, so GitHub is asked once (it allows 60 questions an hour).
  // A browser that refuses storage is simply asked nothing: the counter goes to GitHub again.
  const recall = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
  const remember = (key, n) => { try { sessionStorage.setItem(key, n); } catch { /* nowhere to keep it; the number is on the page already */ } };

  const asked = new Map();   // one request per address, however many counters share it
  const ask = url => asked.get(url) || asked.set(url, fetch(url).then(res => res.ok ? res.json() : Promise.reject(new Error(`GitHub answered ${res.status}`)))).get(url);

  async function follow(el) {
    const [kind, repo, suffix] = el.dataset.live.split(':');
    const key = 'live:' + el.dataset.live;
    let n = Number(recall(key) ?? NaN);
    const remembered = Number.isInteger(n);
    if (!remembered) {
      n = READ[kind].count(await ask(API + repo + READ[kind].path), suffix);
      if (!Number.isInteger(n) || n < 0) throw new Error(`no number for ${el.dataset.live}`);
    }
    el.value = n;
    el.textContent = n.toLocaleString('en-US');
    if (!remembered) remember(key, n);   // after the page shows it: a full store must not cost the number
  }
  // a counter that cannot be read keeps the number in the page; the reason goes to the console
  document.querySelectorAll('[data-live]').forEach(el => follow(el).catch(err => console.warn('live counter:', err.message)));
})();
