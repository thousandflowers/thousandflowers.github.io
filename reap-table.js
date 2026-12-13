/* reap-table.js: the report table's sorting, its REAP filter, and arrow-key
   movement through the rows.

   Everything here is an addition to a table that is already correct without it.
   The markup ships in the order the tool prints, the verdict and the last use
   are columns rather than tooltips, and the scroll container is reachable by
   keyboard on its own: with this file blocked the page loses sorting, not the
   report. That is why the sort headers are drawn as plain text until the line
   below runs, and why the filter is hidden in the markup rather than shown and
   then wired up. */

(function () {
  'use strict';

  var table = document.querySelector('.reap');
  if (!table) return;
  document.documentElement.classList.add('js');

  var tbody = table.tBodies[0];
  var rows  = [].slice.call(tbody.rows);
  var heads = [].slice.call(table.tHead.rows[0].cells);
  var tools = document.querySelector('.panel-tools');
  var count = tools && tools.querySelector('.count');
  var total = rows.length;

  // Twenty is where the weight is: the twenty heaviest rows are 30% of every
  // token loaded into a session, and what follows them is a tail of items worth
  // a few dozen each. The markup ships all 407 in the tool's own order, so with
  // this file blocked the reader gets the whole report rather than a truncated
  // one; the cap is applied here, by the same code that offers the way out.
  var TOP = 20;
  var expanded = false;

  // The sort key is read once. Reading it per comparison meant touching the DOM
  // n log n times and the first click on a 407-row table stalled the scroll.
  function key(row, i, type) {
    var cell = row.cells[i];
    // The item cell carries the hover detail as well as the name, and reading
    // the whole cell sorted "blender-continuity" above "blender": the sentence
    // after the name decided the comparison. Sort by the name when there is one.
    var nm   = cell.querySelector('.nm');
    var raw  = cell.hasAttribute('data-v') ? cell.getAttribute('data-v')
                                           : (nm || cell).textContent.trim();
    if (type === 'num') return parseFloat(raw) || 0;
    if (type === 'date') return raw || '';        // "" is never, and never sorts first
    return raw.toLowerCase();
  }

  function sortBy(i) {
    var th   = heads[i];
    var type = th.getAttribute('data-type') || 'text';
    var dir  = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;

    heads.forEach(function (h) { h.setAttribute('aria-sort', 'none'); });
    th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');

    var keyed = rows.map(function (r) { return { r: r, k: key(r, i, type) }; });
    keyed.sort(function (a, b) {
      if (a.k < b.k) return -dir;
      if (a.k > b.k) return dir;
      return 0;
    });
    var frag = document.createDocumentFragment();
    keyed.forEach(function (o) { frag.appendChild(o.r); });
    tbody.appendChild(frag);
    rows = keyed.map(function (o) { return o.r; });
    apply();
  }

  heads.forEach(function (th, i) {
    var b = th.querySelector('.sort');
    if (b) b.addEventListener('click', function () { sortBy(i); });
  });

  // Only REAP and Show all both work by hiding rows rather than removing them,
  // so a sort still sorts the whole report and neither control can lose a row.
  // apply() is the single place that decides what is visible: with two
  // independent toggles, deciding it in each handler is how one of them ends up
  // silently undoing the other.
  var reapOnly = false;

  function apply() {
    var shown = 0;
    rows.forEach(function (r) {
      var keep = !reapOnly || !!r.querySelector('.v-reap');
      if (keep && !expanded && shown >= TOP) keep = false;
      r.hidden = !keep;
      if (keep) shown++;
    });
    var matching = reapOnly ? rows.filter(function (r) { return r.querySelector('.v-reap'); }).length : total;
    if (count) {
      count.textContent = shown === matching
        ? shown + ' of ' + total + ' rows'
        : 'showing ' + shown + ' of ' + matching + (reapOnly ? ' marked REAP' : ' rows');
    }
    setRoving(0);
  }

  if (tools) {
    tools.hidden = false;
    var filter = tools.querySelector('.filter');
    filter.addEventListener('click', function () {
      reapOnly = filter.getAttribute('aria-pressed') !== 'true';
      filter.setAttribute('aria-pressed', reapOnly ? 'true' : 'false');
      apply();
    });
    var expand = tools.querySelector('.expand');
    expand.addEventListener('click', function () {
      expanded = expand.getAttribute('aria-expanded') !== 'true';
      expand.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      expand.textContent = expanded ? 'Show the heaviest ' + TOP : 'Show all ' + total;
      apply();
    });
  }

  /* One tab stop, not 407. A table this long with every row focusable turns the
     rest of the page into a hundred tab presses, so the rows behave like a grid:
     you tab in once and move with the arrows, which is also what makes the
     last-use detail reachable without a pointer. */
  function visible() { return rows.filter(function (r) { return !r.hidden; }); }

  function setRoving(i) {
    var vis = visible();
    rows.forEach(function (r) { r.tabIndex = -1; });
    if (vis[i]) vis[i].tabIndex = 0;
  }

  tbody.addEventListener('keydown', function (e) {
    var vis = visible();
    var at  = vis.indexOf(document.activeElement);
    if (at < 0) return;
    var to = null;
    if (e.key === 'ArrowDown') to = vis[at + 1];
    else if (e.key === 'ArrowUp') to = vis[at - 1];
    else if (e.key === 'Home') to = vis[0];
    else if (e.key === 'End') to = vis[vis.length - 1];
    if (!to) return;
    e.preventDefault();
    document.activeElement.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });

  apply();
}());
