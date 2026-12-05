/**
 * Gym Selection view (Phase 4.6, restyled in the playtest-polish pass) —
 * data-driven from the gym registry.
 *
 * Gyms come from src/data/gyms/ (registered at startup); nothing about a
 * gym is hardcoded here. Today the registry ships one gym (Pewter); future
 * gyms appear automatically as configs are added.
 *
 * Each gym renders as a centered "challenge card" themed to the gym's
 * type(s): a type-gradient banner, the Leader's portrait, the badge the
 * route awards (original vector art — see components/gymBadgeArt.js), and
 * the route/supply summary.
 */

import { GYM_IDS } from '../../data/gyms/index.js';
import { getGymConfig, getChallenge } from '../../state/challenge.js';
import { typeBadge } from '../../components/typeBadge.js';
import { gymBadgeArt } from '../../components/gymBadgeArt.js';
import { trainerSpriteUrl } from '../../data/trainerSprites.js';
import { itemDisplay } from '../../data/items.js';
import { notice } from '../../components/notice.js';
import { navigate, ROUTES } from '../router.js';

export function renderGymSelection(el) {
  el.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Gym Selection</h1>
    <p>Choose a Gym Challenge. Each challenge is independent: prepare a team
    of three, manage your limited recovery items, and face the Gym Trainers
    in order before the Gym Leader.</p>
  `;
  el.appendChild(heading);

  const active = getChallenge();
  if (active) {
    el.appendChild(
      notice('A Gym Challenge is already in progress — continue it from the Battle Arena.', 'info'),
    );
    const resume = document.createElement('button');
    resume.className = 'btn btn--primary gym-resume';
    resume.textContent = 'Continue Challenge →';
    resume.addEventListener('click', () => navigate(ROUTES.PROJECT_BATTLE));
    el.appendChild(resume);
  }

  const list = document.createElement('div');
  list.className = 'gym-list';

  for (const gymId of GYM_IDS) {
    const gym = getGymConfig(gymId);
    if (!gym) continue;
    list.appendChild(renderGymCard(gym, Boolean(active)));
  }

  el.appendChild(list);
}

/**
 * One centered Gym Challenge card: type-themed banner, Leader portrait,
 * reward badge art, route summary, and the challenge CTA.
 */
function renderGymCard(gym, hasActiveChallenge) {
  const specialty = gym.gym.specialty.toLowerCase();
  const card = document.createElement('article');
  card.className = `gym-card gym-card--${specialty}`;

  /* ---------- banner: city + name + specialty badge ---------- */
  const banner = document.createElement('header');
  banner.className = 'gym-card__banner';

  const city = document.createElement('span');
  city.className = 'gym-card__city';
  city.textContent = `${gym.gym.city} · ${gym.gym.specialty} Gym`;
  banner.appendChild(city);

  const title = document.createElement('h2');
  title.className = 'gym-card__title';
  title.textContent = gym.gym.name;
  banner.appendChild(title);

  const badges = document.createElement('div');
  badges.className = 'type-badges gym-card__badges';
  badges.appendChild(typeBadge(specialty));
  banner.appendChild(badges);

  card.appendChild(banner);

  /* ---------- body: Leader portrait + reward badge ---------- */
  const body = document.createElement('div');
  body.className = 'gym-card__body';

  const leaderEnc = gym.encounters.find((e) => e.kind === 'leader');
  const leaderSprite = leaderEnc?.trainer?.sprite;

  const leader = document.createElement('div');
  leader.className = 'gym-card__leader';
  if (leaderSprite) {
    const frame = document.createElement('div');
    frame.className = 'gym-card__portrait-frame';
    const img = document.createElement('img');
    img.className = 'gym-card__portrait';
    img.src = trainerSpriteUrl(leaderSprite);
    img.alt = `${gym.gym.leader.name}, ${gym.gym.leader.title}`;
    frame.appendChild(img);
    leader.appendChild(frame);
  }
  const leaderInfo = document.createElement('div');
  leaderInfo.className = 'gym-card__leader-info';
  const leaderName = document.createElement('span');
  leaderName.className = 'gym-card__leader-name';
  leaderName.textContent = gym.gym.leader.name;
  leaderInfo.appendChild(leaderName);
  const leaderTitle = document.createElement('span');
  leaderTitle.className = 'gym-card__leader-title muted';
  leaderTitle.textContent = gym.gym.leader.title;
  leaderInfo.appendChild(leaderTitle);
  leader.appendChild(leaderInfo);
  body.appendChild(leader);

  const badgeWrap = document.createElement('div');
  badgeWrap.className = 'gym-card__badge-wrap';
  badgeWrap.appendChild(gymBadgeArt(gym.gym.badge));
  const badgeName = document.createElement('span');
  badgeName.className = 'gym-card__badge-name';
  badgeName.textContent = gym.gym.badge;
  badgeWrap.appendChild(badgeName);
  body.appendChild(badgeWrap);

  card.appendChild(body);

  /* ---------- summary ---------- */
  const desc = document.createElement('p');
  desc.className = 'gym-card__desc muted';
  desc.textContent = gym.gym.description;
  card.appendChild(desc);

  const trainers = gym.encounters.filter((e) => e.kind === 'trainer').length;
  const meta = document.createElement('p');
  meta.className = 'gym-card__meta data-mono';
  meta.textContent =
    `${trainers} Gym Trainers + Leader · badge: ${gym.gym.badge}`;
  card.appendChild(meta);

  const pool = document.createElement('p');
  pool.className = 'gym-card__pool muted';
  pool.textContent = `Selection pool: ${gym.playerPool.length} Pokémon`;
  card.appendChild(pool);

  // Fixed-allotment preview: sprite-carrying chips, never raw slugs.
  const stock = document.createElement('div');
  stock.className = 'bag-stock gym-card__stock';
  for (const allot of gym.itemAllotment) {
    const display = itemDisplay(allot.item);
    const chip = document.createElement('span');
    chip.className = 'bag-stock__chip';
    chip.title = display?.description ?? '';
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
    chip.appendChild(
      document.createTextNode(`${display?.name ?? allot.item} ×${allot.quantity}`),
    );
    stock.appendChild(chip);
  }
  card.appendChild(stock);

  /* ---------- CTA ---------- */
  const footer = document.createElement('footer');
  footer.className = 'gym-card__footer';
  const btn = document.createElement('button');
  btn.className = 'btn btn--primary gym-card__cta';
  btn.textContent = hasActiveChallenge
    ? 'New challenge (restarts)'
    : 'Start Challenge';
  btn.addEventListener('click', () => navigate(ROUTES.PROJECT_PREPARE));
  footer.appendChild(btn);
  card.appendChild(footer);

  return card;
}
