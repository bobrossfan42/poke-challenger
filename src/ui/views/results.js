/**
 * Results view (Phase 4.6) — real Gym Challenge outcomes.
 *
 * Reads the persistent challenge store: outcome (badge / defeat), the
 * per-trainer route record, final team condition (HP/PP/status/faints),
 * and leftover items. When no challenge exists, offers to start one.
 */

import { getChallenge, getGymConfig, resetChallenge } from '../../state/challenge.js';
import { badgeCountFor } from '../../state/history.js';
import { typeBadges } from '../../components/typeBadge.js';
import { hpBar } from '../../components/hpBar.js';
import { notice } from '../../components/notice.js';
import { pokemonSprite } from '../../data/sprites.js';
import { itemDisplay } from '../../data/items.js';
import { gymBadgeArt } from '../../components/gymBadgeArt.js';
import { navigate, ROUTES } from '../router.js';

const STATUS_LABELS = { psn: 'PSN', brn: 'BRN', par: 'PAR', slp: 'SLP', frz: 'FRZ' };

export function renderResults(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Results</h1>
    <p>Challenge outcome, route record, team condition and item usage.</p>
  `;
  el.appendChild(heading);

  const challenge = getChallenge();
  if (!challenge) {
    el.appendChild(
      notice('No Gym Challenge has been run yet — results appear here once one starts.', 'info'),
    );
    const btn = document.createElement('button');
    btn.className = 'btn btn--primary';
    btn.textContent = 'Choose a Gym Challenge';
    btn.addEventListener('click', () => navigate(ROUTES.PROJECT_GYM));
    el.appendChild(btn);
    return;
  }

  const gym = getGymConfig(challenge.gymId);
  const won = challenge.phase === 'won';
  const lost = challenge.phase === 'lost';

  // Outcome banner.
  el.appendChild(
    notice(
      won
        ? `Victory! ${gym.gym.leader.name} is defeated — the ${gym.gym.badge} is yours.`
        : lost
          ? `The challenge ends in defeat. Review the route record below and try again.`
          : 'Challenge in progress — the full record appears here when it ends.',
      won ? 'success' : lost ? 'warning' : 'info',
    ),
  );

  // Victory moment: the earned badge, front and center.
  if (won && gym) {
    const badgeWrap = document.createElement('div');
    badgeWrap.className = 'results-badge';
    badgeWrap.appendChild(gymBadgeArt(gym.gym.badge));
    const cap = document.createElement('p');
    cap.className = 'results-badge__caption';
    cap.textContent = `${gym.gym.badge} earned — the ${gym.gym.name} route is complete.`;
    badgeWrap.appendChild(cap);

    // Badge ledger: badges stack per gym, so the running total rides along
    // (beat Brock 55 times and this reads ×55).
    const total = badgeCountFor(challenge.gymId);
    if (total > 0) {
      const tot = document.createElement('p');
      tot.className = 'results-badge__total';
      tot.textContent = `${gym.gym.badge} ×${total} from ${gym.gym.leader.name}'s gym so far.`;
      badgeWrap.appendChild(tot);
    }
    el.appendChild(badgeWrap);
  }

  // Route record.
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.marginBottom = '1.5rem';

  const h2 = document.createElement('h2');
  h2.textContent = 'Route record';
  panel.appendChild(h2);

  const list = document.createElement('ul');
  list.className = 'results-list';
  for (const r of challenge.results) {
    const li = document.createElement('li');
    li.textContent =
      `${r.kind === 'leader' ? 'Gym Leader' : `Trainer ${r.index}`} — ${r.trainer}: ` +
      (r.won ? 'defeated ✓' : 'defeat ✗');
    if (r.won) li.classList.add('results-list__win');
    else li.classList.add('results-list__loss');
    list.appendChild(li);
  }
  if (!challenge.results.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'The route has not been fought yet.';
    list.appendChild(li);
  }
  panel.appendChild(list);
  el.appendChild(panel);

  // Team condition.
  const h2b = document.createElement('h2');
  h2b.textContent = 'Team condition';
  el.appendChild(h2b);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  challenge.team.forEach((mon) => {
    const card = document.createElement('article');
    card.className = 'card';
    if (mon.fainted) card.classList.add('card--fainted');

    const img = pokemonSprite(mon.speciesId, { alt: mon.name, className: 'card__sprite' });
    card.appendChild(img);

    const name = document.createElement('h3');
    name.textContent = mon.name;
    card.appendChild(name);

    card.appendChild(typeBadges(mon.types));

    const status = mon.status
      ? STATUS_LABELS[mon.status] ?? mon.status.toUpperCase()
      : 'healthy';
    const hpText = document.createElement('p');
    hpText.className = 'data-mono';
    hpText.style.fontSize = '0.8rem';
    hpText.textContent = mon.fainted
      ? 'Fainted'
      : `${mon.hp} / ${mon.maxHp} HP · ${status}`;
    card.appendChild(hpText);

    card.appendChild(hpBar(mon.hp, mon.maxHp));

    // PP recap across the moveset.
    const pp = document.createElement('p');
    pp.className = 'muted';
    pp.style.fontSize = '0.75rem';
    pp.textContent = mon.moves
      .map((m) => `${m.pp}/${m.maxPp}`)
      .join(' · ');
    card.appendChild(pp);

    grid.appendChild(card);
  });
  el.appendChild(grid);

  // Leftover items.
  const itemsPanel = document.createElement('div');
  itemsPanel.className = 'panel';
  itemsPanel.style.marginTop = '1.5rem';
  const h2c = document.createElement('h2');
  h2c.textContent = 'Unused recovery items';
  itemsPanel.appendChild(h2c);
  const row = document.createElement('div');
  row.className = 'slot-row';
  let any = false;
  for (const [slug, qty] of Object.entries(challenge.inventory)) {
    if (qty <= 0) continue;
    any = true;
    const display = itemDisplay(slug);
    const chip = document.createElement('div');
    chip.className = 'team-slot team-slot--filled';
    if (display) {
      const img = document.createElement('img');
      img.src = display.spriteUrl;
      img.alt = display.name;
      img.loading = 'lazy';
      img.addEventListener(
        'error',
        () => {
          img.src = display.fallbackUrl;
        },
        { once: true },
      );
      chip.appendChild(img);
    }
    chip.appendChild(document.createTextNode(`${display?.name ?? slug} ×${qty}`));
    row.appendChild(chip);
  }
  if (!any) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Every recovery item was used — full resource management!';
    itemsPanel.appendChild(p);
  } else {
    itemsPanel.appendChild(row);
  }
  el.appendChild(itemsPanel);

  // Actions.
  const actions = document.createElement('div');
  actions.className = 'form__actions';
  actions.style.marginTop = '1.5rem';

  if (!won && !lost) {
    const cont = document.createElement('button');
    cont.className = 'btn btn--primary';
    cont.textContent = 'Back to the Battle Arena';
    cont.addEventListener('click', () => navigate(ROUTES.PROJECT_BATTLE));
    actions.appendChild(cont);
  }

  const again = document.createElement('button');
  again.className = 'btn';
  again.textContent = won || lost ? 'Start a new challenge' : 'Abandon and start over';
  again.addEventListener('click', () => {
    // Clearing the challenge here means the Gym Selection view offers a
    // clean start (and the Battle Arena falls back to its empty state).
    resetChallenge();
    navigate(ROUTES.PROJECT_GYM);
  });
  actions.appendChild(again);

  const dex = document.createElement('button');
  dex.className = 'btn';
  dex.textContent = 'Open Pokédex';
  dex.addEventListener('click', () => navigate(ROUTES.PROJECT_DEX));
  actions.appendChild(dex);

  el.appendChild(actions);
}