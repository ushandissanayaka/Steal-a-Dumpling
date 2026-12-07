import './hud.css';
import { useUi, uiStore } from './store.js';
import { DifficultyFace } from './popupIcons.jsx';
import { useEffect, useState } from 'react';
import { CratePopup, DragonPopup, FeedbackPopup, FusionPopup, GiftPicker, IndexPopup, InvitePopup, OfflinePopup, SellShopPopup, TrailsShopPopup, OpenedReveal, PetsPanel, RebirthPopup, SteamerPanel, ShopPopup, SideMenu, SpinPopup } from './Popups.jsx';
import { SnowflakeArt } from './shopArt.jsx';
import { EggArt } from './popupIcons.jsx';
import { DIFFICULTY_COLOR, RARITY_COLOR, RULES, formatNumber } from '../shared/gameData.js';
import { FRIEND_BOOST, FRIEND_MAX, PASSIVE_CASH, SNOWFLAKE_CATCH } from '../shared/progression.js';

// the objective's icon: a round dumpling (no eggs in this game)
function EggIcon({ size = 44 }) {
  return <EggArt size={size} />;
}

// A number that counts up to its new value (over about half a second) instead of jumping, and
// pulses each time it goes up: the speed stat while you run on the treadmill.
function CountUp({ value }) {
  const [shown, setShown] = useState(value);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (value <= shown) { setShown(value); return undefined; }
    setBump((b) => b + 1);
    const from = shown, start = performance.now(), ms = 550;
    let raf = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      setShown(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span key={bump} className={bump ? 'count-up bump' : 'count-up'}>{formatNumber(shown)}</span>;
}

function ShoeIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M3 22 L5 10 L13 12 L16 17 L28 19 C30 20 30 25 28 25 L4 25 Z" fill="#35a8ff" stroke="#14141a" strokeWidth="2" />
      <rect x="4" y="23" width="25" height="3" fill="#ffffff" stroke="#14141a" strokeWidth="1.5" />
    </svg>
  );
}

function CashIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="9" width="28" height="15" rx="3" fill="#3fcf4b" stroke="#14141a" strokeWidth="2" />
      <circle cx="16" cy="16.5" r="4.2" fill="#a5f59c" stroke="#14141a" strokeWidth="1.6" />
    </svg>
  );
}

function Prompt({ prompt }) {
  return (
    <div className={`prompt${prompt.fill !== null && prompt.fill !== undefined ? ' hold' : ''}`} style={{ left: prompt.x, top: prompt.y }}>
      <span className="prompt-key">
        {prompt.fill > 0 && <i className="prompt-key-fill" style={{ height: `${prompt.fill * 100}%` }} />}
        <em>E</em>
      </span>
      <span className="prompt-text">
        <small>{prompt.title}</small>
        <b>{prompt.verb}</b>
        {prompt.fill !== null && prompt.fill !== undefined && (
          <span className="prompt-bar"><i style={{ width: `${prompt.fill * 100}%` }} /></span>
        )}
      </span>
    </div>
  );
}

// Day or night, and how long until it changes (they take turns every 5 minutes).
const WEATHER_LABEL = {
  day: { now: 'Day', next: 'NIGHT' },
  night: { now: 'Night', next: 'DAY' },
};
function WeatherChip({ weather }) {
  const label = WEATHER_LABEL[weather.kind] || WEATHER_LABEL.day;
  const m = Math.floor(weather.left / 60), sec = String(weather.left % 60).padStart(2, '0');
  return (
    <div className={`weather-chip ${weather.kind}`}>
      {weather.kind === 'night' ? <MoonIcon /> : <SunIcon />}
      <div className="weather-text">
        <small>{label.now}</small>
        <b>{label.next} IN {m}:{sec}</b>
      </div>
    </div>
  );
}

function SunIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="29" y="2" width="6" height="12" rx="3" fill="#ffb21f" stroke="#14141a" strokeWidth="2" transform={`rotate(${i * 45} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="15" fill="#ffd84a" stroke="#14141a" strokeWidth="3" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M40 6 A26 26 0 1 0 58 44 A20 20 0 0 1 40 6 Z" fill="#e8eeff" stroke="#14141a" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="22" cy="40" r="4" fill="#b8c4e8" />
      <circle cx="32" cy="50" r="2.6" fill="#b8c4e8" />
    </svg>
  );
}

// Now and then a big snowflake drifts down the screen: click it for Snowflakes.
function FallingSnowflake({ onCatch }) {
  const [flake, setFlake] = useState(null);
  useEffect(() => {
    let timer;
    const next = () => {
      timer = setTimeout(() => {
        setFlake({ key: Date.now(), left: 10 + Math.random() * 75 });
        timer = setTimeout(() => { setFlake(null); next(); }, 9000);
      }, SNOWFLAKE_CATCH.everyMs + Math.random() * 20_000);
    };
    next();
    return () => clearTimeout(timer);
  }, []);
  if (!flake) return null;
  return (
    <button
      key={flake.key} type="button" className="falling-flake" style={{ left: `${flake.left}%` }} aria-label="Catch the snowflake"
      onPointerDown={(e) => { e.stopPropagation(); onCatch(); setFlake(null); }}
    >
      <SnowflakeArt size={92} />
    </button>
  );
}

function FistIcon() {
  return (
    <svg width="54" height="54" viewBox="0 0 40 40" aria-hidden="true">
      <rect x="8" y="12" width="25" height="20" rx="5" fill="#f4f6f8" stroke="#14141a" strokeWidth="2.4" />
      <path d="M14 12 V20 M20 12 V20 M26 12 V20" stroke="#14141a" strokeWidth="2" />
      <rect x="4" y="18" width="9" height="9" rx="3" fill="#f4f6f8" stroke="#14141a" strokeWidth="2.2" />
    </svg>
  );
}

function Reveal({ reveal }) {
  return (
    <div className="reveal">
      <small>From the {reveal.egg} box!</small>
      <b style={{ color: RARITY_COLOR[reveal.rarity] }}>{reveal.name}</b>
      <span style={{ color: RARITY_COLOR[reveal.rarity] }}>{reveal.rarity}</span>
      <em>${formatNumber(reveal.cash)}/s</em>
    </div>
  );
}

// Top right: who you are playing as (your Boxity account, or your Boxity guest name and picture),
// the sound on/off (Boxity's synced master volume) and your Gems. The game draws no Log in / Log out:
// Boxity's toolbar does that.
function ProfileCard({ profile, onMute }) {
  if (!profile) return null;
  return (
    <div className="profile-card">
      <img className="profile-pfp" src={profile.pfp} alt="" width="44" height="44" />
      <b className="profile-name">{profile.name}</b>
      <button type="button" className="profile-sound" aria-label={profile.muted ? "Sound on" : "Sound off"} onClick={() => onMute(!profile.muted)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="#c8ccd4" />
          {profile.muted
            ? <path d="M16 9l6 6M22 9l-6 6" stroke="#ff6a6a" strokeWidth="2.4" strokeLinecap="round" />
            : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#c8ccd4" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
        </svg>
      </button>
      <i className="profile-split" />
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l8.66 5v10L12 22l-8.66-5V7z" fill="#35a8ff" stroke="#1f6ad6" strokeWidth="1.5" />
        <path d="M12 6l5.2 3v6L12 18l-5.2-3V9z" fill="#7fd0ff" />
      </svg>
      <b className="profile-gems">{formatNumber(profile.gems || 0)}</b>
    </div>
  );
}

export default function Hud({ onDrop, onAction, onMute }) {
  const store = useUi();
  const ui = { ...store, act: (type, payload = {}) => onAction?.(type, payload) };

  if (ui.phase !== 'playing') return null; // loading, reconnecting or retrying: the loading page shows

  const { stats } = ui;
  return (
    <div className="hud">
      {ui.objective && (
        <div className="objective">
          <EggIcon />
          <span>{ui.objective}</span>
        </div>
      )}

      {/* an egg protector is after me: the edges of the screen glow red, pulsing */}
      {ui.chased && <div className="chase-vignette" aria-hidden="true" />}

      {/* the messages at the top, stacked so they never overlap (and kept clear of the corners) */}
      <div className="top-stack">
        {ui.zone && (
          <div className="zone-banner" key={ui.zone.name}>
            <div className="zone-title" style={{ '--zc': DIFFICULTY_COLOR[ui.zone.difficulty] }}>
              <b>{ui.zone.name}</b>
              <DifficultyFace difficulty={ui.zone.difficulty} size={92} />
            </div>
            <div className="zone-rec">
              <span>Recommended:</span>
              <ShoeIcon />
              <em>{formatNumber(ui.zone.speed)} Speed</em>
            </div>
          </div>
        )}
        {ui.chased && <div className="run-banner">RUN!</div>}
        {ui.reveal && <Reveal reveal={ui.reveal} />}
        {ui.toast && <div className="toast" style={{ color: ui.toast.color }} key={ui.toast.at}>{ui.toast.text}</div>}
      </div>

      {ui.prompt && <Prompt prompt={ui.prompt} />}
      {ui.tip && <div className="tip" key={ui.tip.at}>💡 {ui.tip.text}</div>}

      <div className="stats">
        <div className="friend-boost">
          <button type="button" className="fb-plus" aria-label="Invite friends" onClick={() => uiStore.set({ popup: 'invite' })}>+</button>
          <span>{Math.round(FRIEND_BOOST * 100 * Math.min(FRIEND_MAX, ui.meta?.friendsHere || 0))}% Friend Boost</span>
        </div>
        <div className="stat speed">
          <span className="stat-icon">
            <ShoeIcon />
            <button type="button" className="stat-plus" aria-label="Buy speed" onClick={() => uiStore.set({ popup: 'shop', shopSection: 'speed' })}>+</button>
          </span>
          <CountUp value={stats.speed} />
          {(ui.meta?.runMult || 1) > 1 && <small className="mult">(x{formatNumber(ui.meta.runMult)})</small>}
        </div>
        <div className="stat cash"><CashIcon /><span>${formatNumber(stats.cash)}</span><small>+${formatNumber(stats.income + PASSIVE_CASH.amount * 1000 / PASSIVE_CASH.everyMs)}/s</small></div>
      </div>

      {ui.perf.tier && (
        <div className={`perf perf-${ui.perf.network}`} title="Graphics quality adjusts automatically to keep the game smooth">
          <b>{ui.perf.tier}</b>
          <span>{ui.perf.fps} FPS</span>
          <span>{ui.perf.ping === null ? '-- ms' : `${ui.perf.ping} ms`}{ui.perf.network === 'unstable' ? ' !' : ''}</span>
        </div>
      )}

      {ui.weather?.kind === 'night' && <FallingSnowflake onCatch={() => ui.act('snowflake')} />}
      {ui.weather && <WeatherChip weather={ui.weather} />}
      <button type="button" className={`slow-mode${ui.slowMode ? ' on' : ''}`} onClick={() => uiStore.set({ slowMode: !ui.slowMode })}>
        <i /><span>Slow Mode</span>
      </button>


      {ui.carried > 0 && (
        <div className="carry">
          <div className="carry-count">
            <EggIcon size={38} />
            <span>{ui.carried}/{RULES.carryCap}</span>
          </div>
          <button type="button" className="carry-drop" onClick={onDrop} aria-label="Drop dumplings">
            <svg viewBox="0 0 24 24" width="46" height="46" aria-hidden="true"><path d="M8 3h8v9h5l-9 10L3 12h5z" fill="#e8173e" stroke="#fff" strokeWidth="1.4" /></svg>
            <kbd>Q</kbd>
          </button>
        </div>
      )}


      <SideMenu ui={ui} />
      {ui.panel === 'pets' && <PetsPanel ui={ui} />}
      {ui.panel === 'steamer' && <SteamerPanel ui={ui} />}
      {ui.popup === 'shop' && <ShopPopup ui={ui} />}
      {ui.popup === 'index' && <IndexPopup ui={ui} />}
      {ui.popup === 'rebirth' && <RebirthPopup ui={ui} />}
      {ui.popup === 'trails' && <TrailsShopPopup ui={ui} />}
      {ui.popup === 'sell' && <SellShopPopup ui={ui} />}
      {ui.popup === 'invite' && <InvitePopup ui={ui} />}
      {ui.popup === 'fusion' && <FusionPopup ui={ui} winter />}
      {ui.popup === 'fuse' && <FusionPopup ui={ui} />}
      {ui.popup === 'dragon' && <DragonPopup ui={ui} />}
      {ui.popup === 'feedback' && <FeedbackPopup ui={ui} />}
      {ui.popup === 'crate' && <CratePopup ui={ui} />}
      {ui.popup === 'spin' && <SpinPopup ui={ui} />}
      {ui.opened && <OpenedReveal opened={ui.opened} />}
      {ui.giftFor && <GiftPicker ui={ui} />}
      {ui.offline && <OfflinePopup ui={ui} />}
      <ProfileCard profile={ui.profile} onMute={onMute} />
    </div>
  );
}
