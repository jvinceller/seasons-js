# seasons.js

Seasonal decorations for any web page. One file, no dependencies, no images.

## Install

```html
<script src="seasons.js"></script>
<script>
  Seasons.init({ allow: ['snow', 'snowcaps', 'santa', 'moon'] });
</script>
```

No code at all: `<script src="seasons.js" data-seasons-auto data-allow="snow,santa"></script>`

Leave out `allow` (or `data-allow`) to allow **every** effect, including the colour change.

## Effects and default schedule (visitor's local time)

| Name | What it does | When | Repeats |
|---|---|---|---|
| `snow` | falling snow | 1 Dec - 15 Feb | continuous |
| `snowcaps` | snow on buttons, logos, `h1`/`h2` letters | 1 Dec - 15 Feb | continuous |
| `red-theme` | red buttons and links, red frame | 20 - 26 Dec | continuous |
| `golden-headlines` | shimmering gold headlines | 20 - 26 Dec | continuous |
| `sparkles` | glints | 15 - 31 Dec | continuous |
| `gifts` | clickable surprise boxes | 20 - 26 Dec | continuous |
| `santa` | Santa, sleigh, reindeer, Rudolph | 20 - 26 Dec | every 60-180 s, 70 % chance, 14 s |
| `moon` | moon in the corner, lit edges | 20:00-05:00, within 36 h of full moon | continuous |
| `easter-eggs` | eggs pop up and vanish | Easter -7 to +1 days | continuous |
| `bunnies` | bunnies peek from below | Easter -7 to +1 days | every 30-90 s, 12 s |
| `sun` | sun with rays | 21 Jun - 10 Sep, 09:00-19:00 | continuous |
| `blossoms` | spring petals | 20 Mar - 10 May | once per page load, 30 s, 60 % of days |
| `leaves` | autumn leaves | 23 Sep - 20 Nov | continuous |
| `hearts` | rising hearts | 14 Feb | continuous |
| `fireworks` | fireworks | 31 Dec 18:00 - 02:00 | every 45-120 s, 15 s |
| `bats` | Halloween bats | 25 - 31 Oct, 17:00-06:00 | every 40-100 s, 14 s |

## More occasions

`region` is `'US'`, `'MX'`, `'DE'`, a list such as `['US', 'MX']`, or `'auto'` (from the browser language).
National days only run by themselves when your region matches. Without a region they stay off.
Manual triggers work for all of them. Setting your own `when` for an effect overrides the region rule.

| Name | When | Regions |
|---|---|---|
| `pumpkins` | 20 - 31 Oct | any |
| `ghosts` | 25 - 31 Oct, 17:00-06:00 | any |
| `spider` | 25 - 31 Oct | any |
| `halloween-theme` | 31 Oct | any |
| `us-bunting`, `us-fireworks` | 1 - 4 Jul, evening of 4 Jul | US |
| `turkey`, `harvest` | around Thanksgiving | US, CA |
| `papel-picado`, `marigolds`, `calaveras` | 31 Oct - 2 Nov (skulls 1 - 2 Nov) | MX |
| `mexico-banner`, `mexico-fireworks` | 13 - 16 Sep, evening of 15 Sep | MX |
| `mothers-day` | 2nd Sunday of May; 10 May (MX); Mothering Sunday (GB) | any |
| `fathers-day` | 3rd Sunday of June; Ascension Day (DE) | any |
| `shamrocks` | 17 Mar | IE, US, GB |
| `carnival` | Thursday to Tuesday before Lent | DE, AT, CH |
| `st-martin` | 9 - 11 Nov, 16:00-22:00 | DE, AT |
| `oktoberfest` | 18 Sep - 3 Oct (fixed dates, adjust yearly) | DE |
| `lunar-new-year` | listed dates for 2027 - 2030 | CN, HK, TW, SG |

Mother's and Father's Day differ in many more countries than listed. Set `when` for yours.
`leaves` now runs until 30 Nov. `halloweenTheme` sets your CSS variables while the orange theme runs.

`when` also takes `nth: [month, weekday, n]` (0 = Sunday), `on: ['YYYY-MM-DD']` and `span: [from, to]` days.

`Seasons.groups()` lists the occasions, and `Seasons.demo({ group: 'Halloween' })` plays one.

## Configuration

```js
Seasons.init({
  allow: 'all',
  effects: {
    santa: {
      when: { dates: [['12-01', '12-31']], time: ['16:00', '23:00'] },
      probability: 0.5,        // 0..1
      interval: [120, 300],    // seconds between chances; null = continuous
      duration: 10             // seconds; null = as long as "when" matches
    },
    moon: { when: { time: ['21:00', '04:00'], fullMoonHours: 24 } }
  },
  hemisphere: 'north',         // 'south' shifts snow, sun, leaves, blossoms by 6 months
  density: 1,                  // more or fewer particles
  toggle: true,                // visitor on/off button, choice is remembered
  toggleLabels: ['Effects off', 'Effects on'],
  theme: { '--brand-color': '#b3122b' },   // your CSS variables, set while red-theme runs
  selectors: { buttons: '.cta', logos: '#logo', headlines: 'h1' },
  reducedMotion: 'respect',    // or 'ignore'
  urlTrigger: false,           // enables ?season=santa and ?season-date=2027-03-28T12:00
  zIndex: 2147483000,
  styleNonce: null,            // for a Content-Security-Policy
  autoStart: true,             // false = only manual triggers
  onGiftOpen: (index) => {}
});
```

`when` takes `dates` (`MM-DD` pairs), `easter` (day offsets), `time` (`HH:MM` pair) and `fullMoonHours`.
All given conditions must match. Ranges may wrap past New Year or midnight.

`probability` without an `interval` is decided once per visitor per day, so reloading does not flicker.

Mark elements with `data-season-target` to collect snow, or `data-season-ignore` to leave them alone.

## Testing

```js
Seasons.trigger('santa');                    // now, ignoring the schedule
Seasons.trigger('snow', { duration: 10 });
Seasons.demo({ seconds: 6 });                // all allowed effects in turn (returns a Promise)
Seasons.simulate('2027-03-28T12:00');        // pretend it is Easter; simulate(null) resets
Seasons.due('2026-12-24T23:00');             // names scheduled at that moment
Seasons.stop('snow'); Seasons.stopAll();     // off until the window ends or the page reloads
Seasons.list(); Seasons.disable(); Seasons.enable(); Seasons.destroy();
```

`trigger` and `demo` run moving effects even for visitors who prefer reduced motion. Scheduled runs do not.

Schedule logic tests: `node test.js`

## Your own effect

```js
Seasons.register('dot', {
  label: 'Red dot', when: { dates: [['06-01', '06-01']] },
  create: (env) => {
    let x = 0;
    return {
      update: (dt) => { x = (x + 100 * dt) % env.width(); },
      draw: (g) => { g.fillStyle = 'red'; g.fillRect(x, 20, 10, 10); }
    };
  }
});
```

Register before `init`, or after it if `allow` is `'all'` or already names the effect.

## Limits

- `red-theme` recolours buttons and links. It cannot know your whole design, so use `theme` or `selectors` for more.
- Decorations follow at most 80 elements. Content inside iframes or shadow DOM is not decorated.
- Snow on letters uses font metrics, so it can sit slightly off with unusual fonts.
- A strict CSP needs `styleNonce`, and may also require allowing inline style attributes.
