/* GEV posts for the Sports tech lab on /room/, and the Room's XI picked by GEV.
   SportsLab.astro holds the #gev-posts box and imports this script; the
   styles live in src/styles/gev.css (the CSP blocks injected <style> tags).
   To refresh the live ranking and the XI, replace public/gev-live.json only.
   If it can't be loaded, the copy below is shown. */
import { showDialog } from './dialog';

(function () {
  'use strict';
  const box = document.getElementById('gev-posts');
  const reader = document.getElementById('reader');
  const readerBody = document.getElementById('readerBody');
  if (!box || !reader || !readerBody) return;

  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const fmt = (n) => Number(n).toFixed(1);

  /* ---------- data ---------- */
  let live = {
    updated: '2026-12-02',
    season: '2026–27',
    minMinutes: 600,
    rows: [
      ['Lamine Yamal', 'Barcelona', 'Winger', 15.4, 23, 8.58],
      ['Jeffrey De Lange', 'Marseille', 'Goalkeeper', 14.3, 17, 7.55],
      ['Jude Bellingham', 'Real Madrid', 'Attacking mid', 13.3, 25, 8.0],
      ['Erling Haaland', 'Manchester City', 'Striker', 12.8, 22, 7.76],
      ['Álvaro Vallés', 'Real Betis', 'Goalkeeper', 12.8, 19, 7.4],
      ['Kylian Mbappé', 'Real Madrid', 'Striker', 12.5, 21, 8.3],
      ['Michael Olise', 'Bayern', 'Winger', 11.7, 19, 8.24],
      ['Raphinha', 'Barcelona', 'Striker', 11.5, 20, 8.11],
      ['Arda Güler', 'Real Madrid', 'Winger', 10.8, 22, 8.04],
      ['Donyell Malen', 'Roma', 'Striker', 10.5, 19, 7.97],
      ['Dayot Upamecano', 'Bayern', 'Centre-back', 10.2, 18, 7.7],
      ['Gabriel', 'Arsenal', 'Centre-back', 9.8, 21, 7.19],
      ['Nikola Krstović', 'Atalanta', 'Striker', 9.5, 21, 7.37],
      ['Nico Paz', 'Como', 'Attacking mid', 9.3, 22, 8.08],
      ['Lukáš Horníček', 'Newcastle United', 'Goalkeeper', 9.3, 14, 7.12],
      ['Martin Ødegaard', 'Arsenal', 'Attacking mid', 9.2, 23, 7.66],
      ['Lukáš Hrádecký', 'Monaco', 'Goalkeeper', 9.2, 20, 7.19],
      ['Maximilian Mittelstädt', 'VfB Stuttgart', 'Full-back', 9.2, 17, 7.81],
      ['Jacobo Ramón', 'Como', 'Centre-back', 9.1, 18, 7.68],
      ['Florian Wirtz', 'Liverpool', 'Attacking mid', 9.1, 22, 7.82],
      ['Antonio Nusa', 'RB Leipzig', 'Winger', 8.9, 22, 7.76],
      ['Mario Hermoso', 'Roma', 'Centre-back', 8.7, 17, 7.58],
      ['Bart Verbruggen', 'Brighton', 'Goalkeeper', 8.7, 21, 7.17],
      ['Bruno Fernandes', 'Manchester United', 'Attacking mid', 8.6, 21, 7.8],
      ['Willi Orbán', 'RB Leipzig', 'Centre-back', 8.5, 21, 7.01],
    ].map(([name, club, pos, gev, matches, rating]) => ({ name, club, pos, gev, matches, rating })),
  };

  const lastSeason = [
    ['Michael Olise', 'Bayern', 'Winger', 35.0, 62, 8.09],
    ['Kylian Mbappé', 'Real Madrid', 'Striker', 29.0, 58, 8.18],
    ['Harry Kane', 'Bayern', 'Striker', 28.1, 58, 8.06],
    ['Erling Haaland', 'Manchester City', 'Striker', 27.6, 56, 7.74],
    ['Lamine Yamal', 'Barcelona', 'Winger', 26.9, 50, 8.18],
    ['Luis Díaz', 'Bayern', 'Winger', 26.6, 55, 7.77],
    ['Declan Rice', 'Arsenal', 'Defensive mid', 24.3, 62, 7.59],
    ['Virgil van Dijk', 'Liverpool', 'Centre-back', 23.9, 64, 7.34],
    ['Elliot Anderson', 'Nottingham Forest', 'Defensive mid', 23.4, 66, 7.51],
    ['Dominik Szoboszlai', 'Liverpool', 'Attacking mid', 22.7, 58, 7.75],
  ].map(([name, club, pos, gev, matches, rating]) => ({ name, club, pos, gev, matches, rating }));

  const dateLabel = (iso) => {
    const d = new Date(iso + 'T12:00:00Z');
    return isNaN(d)
      ? iso
      : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  };

  /* ---------- table helpers ---------- */
  function table(caption, head, rows, numCols, hl) {
    const th = head
      .map((h, i) => `<th scope="col"${numCols.includes(i) ? ' class="n"' : ''}>${esc(h)}</th>`)
      .join('');
    const tb = rows
      .map(
        (r, ri) =>
          `<tr${hl && ri === 0 ? ' class="top"' : ''}>${r.map((c, i) => `<td${numCols.includes(i) ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`,
      )
      .join('');
    return `<div class="gev-tw" role="region" tabindex="0" aria-label="${esc(caption)}"><table class="gev-t"><caption class="sr">${esc(caption)}</caption><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`;
  }
  const playerRows = (list) =>
    list.map((p, i) => [
      String(i + 1),
      esc(p.name),
      esc(p.club),
      esc(p.pos),
      `<b>${fmt(p.gev)}</b> GEV in ${esc(p.matches)} matches`,
      Number(p.rating).toFixed(2),
    ]);
  const P = (t) => `<p>${t}</p>`;
  const H = (t) => `<h3>${esc(t)}</h3>`;
  const L = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  const NOTE = (t) => `<p class="gev-note">${t}</p>`;
  const GOTO = (id, t) =>
    `<p><button type="button" class="btn-sm gev-goto" data-gev-open="${id}">${esc(t)}</button></p>`;

  /* ---------- posts ---------- */
  const posts = [
    {
      id: 'live',
      cat: 'GEV live ranking',
      title: 'The best players in the world right now',
      excerpt: () => {
        const r = live.rows[0];
        return `${r.name} leads on ${fmt(r.gev)} GEV in ${r.matches} matches. Updated ${dateLabel(live.updated)}.`;
      },
      meta: () => `Live table, updated ${dateLabel(live.updated)}`,
      body: () =>
        P(
          `Every club and international game of the ${esc(live.season)} season so far, from 1 August, scored with GEV. One GEV is worth one goal, and everything a player does is measured against it.`,
        ) +
        table(
          `GEV ranking ${live.season}`,
          ['#', 'Player', 'Club', 'Position', 'GEV in matches', 'Rating'],
          playerRows(live.rows),
          [0, 5],
          true,
        ) +
        NOTE(
          `Players in Europe's top five leagues with ${esc(live.minMinutes)}+ league minutes. Rating is the average FotMob match rating out of 10. Keepers rank high this early because a keeper's goals saved swings a lot over 20 games; it evens out over a full season.`,
        ) +
        GOTO('formula', 'How GEV works'),
    },
    {
      id: 'bdo',
      cat: "Ballon d'Or",
      title: "By GEV, the 2026 Ballon d'Or belongs to Michael Olise",
      excerpt: () =>
        'Harry Kane won the vote. Count every action in goals and Olise had the better season, with Kane third.',
      meta: () => '5 min read',
      body: () =>
        P(
          "Harry Kane won the 2026 Ballon d'Or in London on 26 October, ahead of Kylian Mbappé and Lamine Yamal. It was a fair pick by the usual measure: nobody in Europe's big leagues scored more.",
        ) +
        P(
          'GEV asks a different question: what was everything a player did worth, in goals? By that measure 2025–26 belonged to Michael Olise, with 35.0 GEV in 62 matches for Bayern and France. Mbappé is second on 29.0. Kane is third on 28.1.',
        ) +
        H('Where the gap comes from') +
        table(
          'GEV broken down, top five of 2025–26',
          ['Player', 'Goals', 'Created', 'Progression', 'Defending', 'Mistakes', 'GEV'],
          [
            ['Michael Olise', '11.6', '13.4', '5.0', '7.6', '−2.6', '<b>35.0</b>'],
            ['Kylian Mbappé', '19.7', '5.9', '4.1', '2.3', '−2.9', '<b>29.0</b>'],
            ['Harry Kane', '20.3', '4.7', '2.6', '6.8', '−6.2', '<b>28.1</b>'],
            ['Erling Haaland', '21.8', '2.3', '0.9', '4.8', '−2.2', '<b>27.6</b>'],
            ['Lamine Yamal', '9.7', '8.4', '5.5', '6.7', '−3.4', '<b>26.9</b>'],
          ],
          [1, 2, 3, 4, 5, 6],
          true,
        ) +
        P(
          "Olise didn't score the most. He made the most: the chances he set up were worth 28 goals before team scaling, more than twice Kane's. He also carried the ball forward and won it back more than any other forward in the top ten.",
        ) +
        P(
          'Kane scored 61 goals in the games GEV counts, but 17 were penalties, which GEV values at a quarter of a goal each because the foul did the hard part. He also missed two penalties, made two errors that led to goals and gave away two penalties. Those mistakes cost him 6.2 GEV, more than anyone else near the top.',
        ) +
        H('The GEV top ten, 2025–26') +
        table(
          'GEV top ten 2025–26',
          ['#', 'Player', 'Club', 'Position', 'GEV in matches', 'Rating'],
          playerRows(lastSeason),
          [0, 5],
          true,
        ) +
        NOTE(
          "GEV covers players in Europe's top five leagues across every club and international game from August 2025 to July 2026. Domestic cups aren't counted yet, so cup goals don't show up here.",
        ) +
        GOTO('formula', 'How GEV works'),
    },
    {
      id: 'formula',
      cat: 'GEV explained',
      title: 'GEV: every action a player makes, counted in goals',
      excerpt: () =>
        'One goal is one GEV. Here is how every pass, tackle, save and mistake gets measured against it.',
      meta: () => '7 min read',
      body: () =>
        P(
          'Goals decide matches, so a goal is the unit. One GEV, Goal-Equivalent Value, is worth one goal. Everything else a player does gets a value in goals too, so a centre-back, a keeper and a striker end up on the same scale.',
        ) +
        `<ol class="gev-flow" aria-label="How GEV works, in five steps">${[
          [
            'Count everything',
            'Goals, chances created, passes, dribbles, tackles, saves and mistakes, from every club and international game.',
          ],
          [
            'Turn it into goals',
            'Each action is worth what it adds to scoring or stopping goals, measured from FotMob matches. Keepers: goals saved vs an average keeper.',
          ],
          [
            'Count each goal once, cut the luck',
            "A team's attacking credit adds up to its real goals. Finishing counts half actual goals, half expected goals.",
          ],
          [
            'Big moments count more',
            "Decisive goals ×1.25–1.5. Games v Europe's top 15 on the day ×1.15–1.35, league top 4 ×1.15, knockouts ×1.2, finals ×1.4.",
          ],
          [
            'Rarer for your role = worth more',
            "Like fantasy football: a defender's goal or a striker's tackle counts up to ×1.5. That gives the GEV score.",
          ],
        ]
          .map(
            ([t, d], i) =>
              `<li${i === 4 ? ' class="last"' : ''}><span class="gev-step">${i + 1}</span><b>${esc(t)}</b><span>${esc(d)}</span></li>`,
          )
          .join('')}</ol>` +
        H('The formula') +
        `<p class="gev-f">GEV = team scale × (goals + chances created + progression) + defending + keeping − mistakes</p>` +
        P(
          'Each part is multiplied by a position multiplier, and each match carries its own weight for how much it mattered.',
        ) +
        H('1. Count everything') +
        P(
          'Goals, chances created, passes, dribbles, tackles, saves and mistakes from every club and international game, taken match by match from FotMob.',
        ) +
        H('2. Turn it into goals') +
        table(
          'Value of each action in GEV',
          ['Action', 'GEV'],
          [
            ['Non-penalty goal', 'half the goal, half its xG'],
            ['Penalty scored', '0.25'],
            ['Chance created (xA)', 'its xA'],
            ['Penalty won', '0.25'],
            ['Successful dribble', '0.032'],
            ['Pass into the final third', '0.0036'],
            ['Completed pass', '0.002'],
            ['Block', '0.05'],
            ['Tackle / interception', '0.03'],
            ['Clearance', '0.015'],
            ['Clearance off the line', '0.5'],
            ['Last-man tackle', '0.3'],
            ['Keeper: goal saved vs an average keeper', '1.0'],
            ['Error leading to a goal / own goal', '−1.0'],
            ['Penalty missed or conceded', '−0.75'],
          ],
          [1],
        ) +
        P(
          "Passing, dribbling, recoveries and aerials were measured from 1,941 matches: how much each one moves a team's chances of scoring and conceding. Tackles and blocks can't be measured that way, because teams make more of them when they're under pressure, so they use published research values.",
        ) +
        H('3. Count each goal once, cut the luck') +
        P(
          "A goal is usually built by several players. So a team's attacking credit is scaled to add up to its goals, and a goal isn't counted again through the assist and the build-up. Finishing counts half actual goals and half expected goals, so a lucky deflection doesn't make a season.",
        ) +
        H('4. Big moments count more') +
        L([
          'A goal in a one-goal win counts ×1.5, in a draw ×1.25.',
          "Against Europe's top 15 clubs on the day (Club Elo): ranks 1–5 ×1.35, 6–10 ×1.25, 11–15 ×1.15. National teams use the world Elo ranking.",
          'League games against a top-four side ×1.15.',
          'Knockout games ×1.2, finals ×1.4.',
          'Caps: goals at ×2, everything else at ×1.5.',
        ]) +
        H('5. Rarer for your role is worth more') +
        P(
          "Like fantasy football, a defender's goal is worth more than a striker's, and a striker's tackle more than a defender's.",
        ) +
        table(
          'Position multipliers',
          ['Position', 'Goals', 'Created', 'Defending', 'Progression'],
          [
            ['Striker', '1.00', '1.00', '1.50', '1.25'],
            ['Winger', '1.10', '1.00', '1.40', '1.10'],
            ['Attacking mid', '1.15', '1.00', '1.30', '1.10'],
            ['Central mid', '1.25', '1.10', '1.20', '1.00'],
            ['Defensive mid', '1.35', '1.15', '1.00', '1.00'],
            ['Full-back', '1.50', '1.10', '1.00', '1.10'],
            ['Centre-back', '1.50', '1.25', '1.00', '1.10'],
            ['Goalkeeper', '1.50', '1.50', '1.00', '1.25'],
          ],
          [1, 2, 3, 4],
        ) +
        H("What it can't do yet") +
        L([
          'It only sees what FotMob records, so movement off the ball and pressing without a tackle are missed.',
          'The measured values are correlations, not proof of cause.',
          "Domestic cups and players outside Europe's top five leagues aren't in yet.",
          "A keeper's goals saved is noisy over a few games.",
        ]) +
        GOTO('live', 'See the live ranking'),
    },
  ];

  /* ---------- cards ---------- */
  function card(p, lead) {
    const cat =
      p.id === 'live' ? `<span class="post-live"><i aria-hidden="true"></i>${esc(p.cat)}</span>` : esc(p.cat);
    const top3 =
      p.id === 'live'
        ? `<ol class="gev-top3" aria-label="Top three">${live.rows
            .slice(0, 3)
            .map(
              (r, i) =>
                `<li><span>${i + 1}. ${esc(r.name)}</span><span><b>${fmt(r.gev)}</b> in ${esc(r.matches)}</span></li>`,
            )
            .join('')}</ol>`
        : '';
    return `<article class="post${lead ? ' lead' : ''}" data-gev-card="${p.id}"><p class="post-cat">${cat}</p><h3><button type="button" class="post-open" data-gev-open="${p.id}">${esc(p.title)}</button></h3><p>${esc(p.excerpt())}</p>${top3}<p class="post-meta">${esc(p.meta())}</p></article>`;
  }
  function renderCards() {
    box.querySelectorAll('[data-gev-card]').forEach((n) => n.remove());
    const old = box.querySelector('.post.lead');
    if (old) old.classList.remove('lead');
    box.insertAdjacentHTML('afterbegin', posts.map((p, i) => card(p, i === 0)).join(''));
  }

  /* ---------- reader ---------- */
  // Same layout as a Room post in the shared reader dialog. GEV posts have no
  // page of their own, so the dialog's "Open as a page" link is hidden.
  function open(id, from) {
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    readerBody.innerHTML = `<article class="post-article gev-article"><p class="r-cat" id="readerCat"></p><h1 id="readerTitle"></h1><p class="r-meta" id="readerMeta"></p><div class="r-body">${p.body()}</div></article>`;
    document.getElementById('readerCat').textContent = p.cat;
    document.getElementById('readerTitle').textContent = p.title;
    document.getElementById('readerMeta').textContent = p.meta() + ', Devarya Jhunjhunwala';
    reader.setAttribute('aria-label', p.title);
    const pageLink = document.getElementById('readerPage');
    if (pageLink) pageLink.hidden = true;
    if (!reader.open) {
      if (typeof reader.showModal === 'function') showDialog(reader, from);
      else reader.setAttribute('open', '');
    }
    reader.scrollTop = 0;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gev-open]');
    if (!b) return;
    e.preventDefault();
    open(b.dataset.gevOpen, b);
  });

  /* ---------- best XI by GEV: the formation is whichever lets the best players play ---------- */
  let xiSquad = [
    ['Thibaut Courtois', 1.49, ['GK'], 'C'],
    ['Andriy Lunin', 0.54, ['GK'], 'C'],
    ['Ibrahima Konaté', 5.87, ['CB'], 'R'],
    ['Dean Huijsen', 5.18, ['CB'], 'L'],
    ['Antonio Rüdiger', 3.68, ['CB'], 'L'],
    ['Éder Militão', 0.67, ['CB'], 'R'],
    ['Marc Cucurella', 5.94, ['FB'], 'L'],
    ['Álvaro Carreras', 1.95, ['FB'], 'L'],
    ['Denzel Dumfries', 3.35, ['FB'], 'R'],
    ['Trent Alexander-Arnold', 3.02, ['FB'], 'R'],
    ['Federico Valverde', 7.29, ['DM', 'FB'], 'R'],
    ['Bernardo Silva', 3.84, ['DM'], 'C'],
    ['Eduardo Camavinga', 3.62, ['DM'], 'C'],
    ['Aurélien Tchouaméni', 1.75, ['DM'], 'C'],
    ['Jude Bellingham', 13.25, ['AM'], 'C'],
    ['Arda Güler', 10.78, ['W'], 'R'],
    ['Yan Diomande', 6.58, ['W'], 'LR'],
    ['Vinícius Júnior', 3.09, ['W'], 'L'],
    ['Brahim Díaz', 1.95, ['W'], 'R'],
    ['Kylian Mbappé', 12.53, ['ST'], 'C'],
    ['Carlos Espí', 2.54, ['ST'], 'C'],
    ['Endrick', 1.08, ['ST', 'W'], 'C'],
  ];
  // Rule: the best player is always in; then the best keeper, 3 defenders, 3 midfielders and 3 forwards;
  // the best player joins his own line, which sets the formation.
  const GROUP = { GK: 'GK', CB: 'DEF', FB: 'DEF', DM: 'MID', CM: 'MID', AM: 'MID', W: 'FWD', ST: 'FWD' };
  function pickXI(squad) {
    const ps = squad
      .map(([name, gev, roles, side]) => ({
        name,
        gev: +gev,
        role: roles[0],
        roles,
        side,
        g: GROUP[roles[0]] || 'MID',
      }))
      .sort((a, b) => b.gev - a.gev);
    const outfield = ps.filter((p) => p.g !== 'GK');
    if (!outfield.length) return null;
    const star = outfield[0];
    const take = (g, n) => ps.filter((p) => p.g === g && p !== star).slice(0, n);
    const gk = take('GK', 1),
      lines = { DEF: take('DEF', 3), MID: take('MID', 3), FWD: take('FWD', 3) };
    if (!gk.length || lines.DEF.length < 3 || lines.MID.length < 3 || lines.FWD.length < 3) return null;
    lines[star.g].push(star);
    const shifted = [];
    // a picked midfielder who also plays full-back fills an empty flank in the back line (e.g. Valverde at RB)
    for (const sd of ['R', 'L']) {
      if (lines.DEF.some((p) => p.role === 'FB' && p.side.includes(sd))) continue;
      const flex = lines.MID.filter((p) => p !== star && p.roles.includes('FB') && p.side.includes(sd)).sort(
        (a, b) => b.gev - a.gev,
      )[0];
      if (flex && lines.MID.length > 2) {
        lines.MID.splice(lines.MID.indexOf(flex), 1);
        lines.DEF.push(Object.assign({}, flex, { role: 'FB', side: sd }));
        shifted.push(`${flex.name} moves to ${sd === 'R' ? 'right' : 'left'}-back`);
      }
    }
    const wide = (p) => p.role === 'FB' || p.role === 'W';
    const sideKey = (p) =>
      p.side[0] === 'L' ? (wide(p) ? 0 : 1) : p.side[0] === 'R' ? (wide(p) ? 4 : 3) : 2;
    const order = (arr) => arr.slice().sort((a, b) => sideKey(a) - sideKey(b) || b.gev - a.gev);
    const spread = (arr, y, lo = 15, hi = 85) =>
      order(arr).map((p, i, A) => ({ p, x: A.length === 1 ? 50 : lo + ((hi - lo) * i) / (A.length - 1), y }));
    const label = (p) =>
      p.role === 'FB'
        ? p.side[0] === 'L'
          ? 'LB'
          : 'RB'
        : p.role === 'W'
          ? p.side[0] === 'L'
            ? 'LW'
            : 'RW'
          : p.role;
    const hasAM = lines.MID.some((p) => p.role === 'AM') && lines.MID.some((p) => p.role !== 'AM');
    const Y = hasAM ? { gk: 91, def: 71, mid: 51, am: 31, fwd: 11 } : { gk: 91, def: 69, mid: 44, fwd: 16 };
    const placed = [{ p: gk[0], x: 50, y: Y.gk }];
    placed.push(...spread(lines.DEF, Y.def, lines.DEF.length > 3 ? 12 : 22, lines.DEF.length > 3 ? 88 : 78));
    const am = lines.MID.filter((p) => p.role === 'AM'),
      deep = lines.MID.filter((p) => p.role !== 'AM');
    const parts = [lines.DEF.length];
    if (am.length && deep.length) {
      placed.push(
        ...spread(deep, Y.mid, deep.length > 3 ? 12 : 22, deep.length > 3 ? 88 : 78),
        ...spread(am, Y.am, 35, 65),
      );
      parts.push(deep.length, am.length);
    } else {
      placed.push(
        ...spread(lines.MID, Y.mid, lines.MID.length > 3 ? 12 : 22, lines.MID.length > 3 ? 88 : 78),
      );
      parts.push(lines.MID.length);
    }
    placed.push(...spread(lines.FWD, Y.fwd, lines.FWD.length > 3 ? 12 : 20, lines.FWD.length > 3 ? 88 : 80));
    parts.push(lines.FWD.length);
    const players = placed.map(({ p, x, y }) => ({
      pos: label(p),
      x: Math.round(x),
      y,
      name: p.name,
      gev: p.gev,
    }));
    return {
      formation: parts.join('-'),
      players,
      star,
      shifted,
      total: players.reduce((s, p) => s + p.gev, 0),
    };
  }
  function renderXI() {
    const pitch = document.getElementById('pitch');
    if (!pitch) return;
    const xi = pickXI(xiSquad);
    if (!xi) return;
    pitch.querySelectorAll('.player').forEach((n) => n.remove());
    xi.players.forEach((pl) =>
      pitch.insertAdjacentHTML(
        'beforeend',
        `<div class="player" style="left:${+pl.x}%;top:${+pl.y}%"><b>${esc(pl.pos)}</b><span>${esc(pl.name.split(' ').slice(-1)[0])}<em class="gev-xi">${fmt(pl.gev)}</em></span></div>`,
      ),
    );
    const form = document.getElementById('xiForm');
    if (form) form.textContent = xi.formation;
    pitch.setAttribute('aria-label', `Pitch showing a ${xi.formation} formation`);
    const head = pitch.closest('.xi');
    const h = head && head.querySelector('.xi-head h2, .xi-head h3');
    if (h) h.textContent = 'My XI, picked by GEV';
    // The dream XI's manager and subs don't belong under the GEV XI.
    const staff = head && head.querySelector('.xi-staff');
    if (staff) staff.hidden = true;
    const cap = document.getElementById('xiCap');
    const grp = { DEF: 'defender', MID: 'midfielder', FWD: 'forward' }[xi.star.g];
    if (cap)
      cap.textContent = `${xi.star.name} has the highest GEV in the squad (${fmt(xi.star.gev)}), so he starts. Then the best keeper, three defenders, three midfielders and three forwards by GEV. He's the extra ${grp}${xi.shifted.length ? ', ' + xi.shifted.join(', ') : ''}, which makes it ${xi.formation}: ${fmt(xi.total)} GEV in total. Updated ${dateLabel(live.updated)}.`;
  }

  renderCards();
  renderXI();

  /* ---------- live data ---------- */
  const valid = (d) =>
    d &&
    typeof d.updated === 'string' &&
    Array.isArray(d.rows) &&
    d.rows.length &&
    d.rows.every(
      (r) => r && typeof r.name === 'string' && Number.isFinite(+r.gev) && Number.isFinite(+r.matches),
    );
  if (/^https?:$/.test(location.protocol)) {
    fetch('/gev-live.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!valid(d)) return;
        live = Object.assign({ season: live.season, minMinutes: live.minMinutes }, d);
        renderCards();
        const sq = d.xi && d.xi.squad;
        if (
          Array.isArray(sq) &&
          sq.length >= 11 &&
          sq.every(
            (r) =>
              Array.isArray(r) &&
              typeof r[0] === 'string' &&
              Number.isFinite(+r[1]) &&
              Array.isArray(r[2]) &&
              typeof r[3] === 'string',
          )
        ) {
          xiSquad = sq.map((r) => [r[0], +r[1], r[2], r[3]]);
        }
        renderXI();
      })
      .catch(() => {});
  }
})();
