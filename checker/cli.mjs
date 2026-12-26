#!/usr/bin/env node

// src/cli.ts
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

// ../shared/src/models/custom-css.ts
import { generate, lexer, List, parse, walk } from "css-tree";

// ../shared/src/models/address.ts
var MAX_EMAIL_LENGTH = 254;
var EMAIL = /^[^\s\p{C}@?&#%,;:/\\<>"()[\]]+@[^\s\p{C}@?&#%,;:/\\<>"()[\]]+\.[^\s\p{C}@?&#%,;:/\\<>"()[\].]+$/u;
var PHONE = /^\+?\d{5,15}$/;
function isEmailAddress(text3) {
  return text3.length <= MAX_EMAIL_LENGTH && EMAIL.test(text3);
}
function phoneNumber(text3) {
  const number = text3.replace(/^(\s*\+[\d\s]*)\(0\)/, "$1").replace(/[\s().\-/‐-–]/g, "");
  return PHONE.test(number) ? number : null;
}
function after(scheme, address) {
  const trimmed = address.trim();
  if (trimmed.slice(0, scheme.length).toLowerCase() !== scheme) return null;
  try {
    return decodeURIComponent(trimmed.slice(scheme.length).split("?")[0]).trim();
  } catch {
    return null;
  }
}
function parseLinkAddress(stored) {
  const email = after("mailto:", stored);
  if (email !== null) {
    return isEmailAddress(email) ? { kind: "email", href: `mailto:${email}` } : null;
  }
  const phone = after("tel:", stored);
  if (phone !== null) {
    const number = phoneNumber(phone);
    return number ? { kind: "phone", href: `tel:${number}` } : null;
  }
  return isWebUrl(stored) ? { kind: "web", href: stored } : null;
}
function typedAddress(typed) {
  const text3 = typed.trim();
  const address = parseLinkAddress(text3);
  if (address) return address.href;
  if (isEmailAddress(text3)) return `mailto:${text3}`;
  const number = phoneNumber(text3);
  return number ? `tel:${number}` : text3;
}
function bareAddress(address) {
  return address.replace(/^(?:mailto|tel):/i, "");
}
function isWebUrl(url) {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

// ../shared/src/models/social.ts
function site({ origin, path, at, ...social }) {
  return {
    ...social,
    url: (handle) => `${origin}/${path ? `${path}/` : ""}${at ? "@" : ""}${handle}`,
    handle(input) {
      if (!input.includes("/")) return stripAt(input);
      const url = pastedUrl(input);
      if (!url || !social.hosts.includes(bareHost(url.hostname))) return null;
      const segments = url.pathname.split("/").filter(Boolean);
      if (path && segments.shift()?.toLowerCase() !== path) return null;
      const first = segments[0];
      if (!first) return null;
      if (segments.length > 1) return null;
      if (social.reserved.includes(first.toLowerCase())) return null;
      return stripAt(first);
    }
  };
}
function pastedUrl(input) {
  try {
    return new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
}
var MASTODON_SERVERS = [
  "mastodon.social",
  "mastodon.online",
  "mastodon.world",
  "mastodon.art",
  "mastodon.nl",
  "mastodon.green",
  "mastodon.uno",
  "mastodon.gamedev.place",
  "mstdn.social",
  "mstdn.jp",
  "mas.to",
  "masto.ai",
  "masto.nu",
  "hachyderm.io",
  "fosstodon.org",
  "infosec.exchange",
  "techhub.social",
  "universeodon.com",
  "indieweb.social",
  "social.vivaldi.net",
  "chaos.social",
  "troet.cafe",
  "piaille.fr",
  "pawoo.net",
  "toot.community"
];
var DOMAIN = /(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z][A-Za-z0-9-]*[A-Za-z0-9]/;
var SOCIAL_PLATFORMS = [
  "youtube",
  "tiktok",
  "instagram",
  "twitch",
  "x",
  "threads",
  "bluesky",
  "facebook",
  "snapchat",
  "pinterest",
  "email",
  "phone",
  "whatsapp",
  "telegram",
  "discord",
  "linkedin",
  "mastodon",
  "github",
  "kick",
  "spotify",
  "soundcloud",
  "patreon",
  "kofi",
  "substack",
  "onlyfans"
];
var SOCIALS = {
  youtube: site({
    id: "youtube",
    label: "YouTube",
    prefix: "youtube.com/@",
    placeholder: "mychannel",
    origin: "https://www.youtube.com",
    hosts: ["youtube.com", "m.youtube.com", "youtu.be"],
    at: true,
    pattern: /^[A-Za-z0-9._-]+$/,
    minLength: 3,
    maxLength: 30,
    reserved: ["c", "user", "channel", "watch", "shorts", "playlist", "results", "feed", "live"]
  }),
  tiktok: site({
    id: "tiktok",
    label: "TikTok",
    prefix: "tiktok.com/@",
    placeholder: "myaccount",
    origin: "https://www.tiktok.com",
    hosts: ["tiktok.com", "vm.tiktok.com"],
    at: true,
    pattern: /^[A-Za-z0-9._]+$/,
    minLength: 2,
    maxLength: 24,
    reserved: ["video", "tag", "discover", "foryou", "following", "live", "search"]
  }),
  instagram: site({
    id: "instagram",
    label: "Instagram",
    prefix: "instagram.com/",
    placeholder: "myaccount",
    origin: "https://www.instagram.com",
    hosts: ["instagram.com", "instagr.am"],
    at: false,
    pattern: /^[A-Za-z0-9._]+$/,
    minLength: 1,
    maxLength: 30,
    reserved: ["p", "reel", "reels", "explore", "stories", "tv", "accounts", "direct"]
  }),
  twitch: site({
    id: "twitch",
    label: "Twitch",
    prefix: "twitch.tv/",
    placeholder: "mychannel",
    origin: "https://www.twitch.tv",
    hosts: ["twitch.tv", "m.twitch.tv"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 4,
    maxLength: 25,
    reserved: ["videos", "directory", "settings", "downloads", "store", "p", "team"]
  }),
  x: site({
    id: "x",
    label: "X",
    prefix: "x.com/",
    placeholder: "myaccount",
    origin: "https://x.com",
    // twitter.com still resolves and is still what most people paste.
    hosts: ["x.com", "twitter.com", "mobile.twitter.com"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 1,
    maxLength: 15,
    reserved: ["i", "home", "search", "hashtag", "explore", "notifications", "messages", "status"]
  }),
  github: site({
    id: "github",
    label: "GitHub",
    prefix: "github.com/",
    placeholder: "myaccount",
    origin: "https://github.com",
    hosts: ["github.com"],
    at: false,
    // GitHub allows hyphens inside a name but not at either end.
    pattern: /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/,
    minLength: 1,
    maxLength: 39,
    reserved: ["orgs", "features", "topics", "sponsors", "settings", "marketplace", "search"]
  }),
  kick: site({
    id: "kick",
    label: "Kick",
    prefix: "kick.com/",
    placeholder: "mychannel",
    origin: "https://kick.com",
    hosts: ["kick.com"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 3,
    maxLength: 25,
    reserved: ["categories", "browse", "following", "search", "dashboard"]
  }),
  threads: site({
    id: "threads",
    label: "Threads",
    prefix: "threads.com/@",
    placeholder: "myaccount",
    origin: "https://www.threads.com",
    hosts: ["threads.com", "threads.net"],
    at: true,
    // A Threads account is an Instagram account, so the same rules.
    pattern: /^[A-Za-z0-9._]+$/,
    minLength: 1,
    maxLength: 30,
    reserved: ["search", "activity", "settings", "t"]
  }),
  facebook: site({
    id: "facebook",
    label: "Facebook",
    prefix: "facebook.com/",
    placeholder: "mypage",
    origin: "https://www.facebook.com",
    hosts: ["facebook.com", "m.facebook.com", "fb.com"],
    at: false,
    pattern: /^[A-Za-z0-9.]+$/,
    minLength: 5,
    maxLength: 50,
    reserved: ["groups", "events", "watch", "marketplace", "gaming", "pages", "share", "reel"]
  }),
  snapchat: site({
    id: "snapchat",
    label: "Snapchat",
    prefix: "snapchat.com/add/",
    placeholder: "myaccount",
    origin: "https://www.snapchat.com",
    path: "add",
    hosts: ["snapchat.com"],
    at: false,
    pattern: /^[A-Za-z][A-Za-z0-9._-]*$/,
    minLength: 3,
    maxLength: 15,
    reserved: []
  }),
  pinterest: site({
    id: "pinterest",
    label: "Pinterest",
    prefix: "pinterest.com/",
    placeholder: "myaccount",
    origin: "https://www.pinterest.com",
    hosts: ["pinterest.com", "pin.it"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 3,
    maxLength: 30,
    reserved: ["pin", "search", "ideas", "today", "settings", "business"]
  }),
  linkedin: site({
    id: "linkedin",
    label: "LinkedIn",
    prefix: "linkedin.com/in/",
    placeholder: "myname",
    origin: "https://www.linkedin.com",
    path: "in",
    hosts: ["linkedin.com"],
    at: false,
    pattern: /^[A-Za-z0-9-]+$/,
    minLength: 3,
    maxLength: 100,
    reserved: []
  }),
  discord: site({
    id: "discord",
    label: "Discord",
    prefix: "discord.gg/",
    placeholder: "invite",
    origin: "https://discord.gg",
    hosts: ["discord.gg", "discord.com"],
    at: false,
    // An invite code, or a server's vanity invite.
    pattern: /^[A-Za-z0-9-]+$/,
    minLength: 2,
    maxLength: 32,
    reserved: []
  }),
  spotify: site({
    id: "spotify",
    label: "Spotify",
    prefix: "open.spotify.com/artist/",
    placeholder: "artist id",
    origin: "https://open.spotify.com",
    path: "artist",
    hosts: ["open.spotify.com", "spotify.com"],
    at: false,
    // Spotify has no handles: an artist is a 22-character id.
    pattern: /^[A-Za-z0-9]+$/,
    minLength: 22,
    maxLength: 22,
    reserved: []
  }),
  soundcloud: site({
    id: "soundcloud",
    label: "SoundCloud",
    prefix: "soundcloud.com/",
    placeholder: "myaccount",
    origin: "https://soundcloud.com",
    hosts: ["soundcloud.com", "m.soundcloud.com", "on.soundcloud.com"],
    at: false,
    pattern: /^[A-Za-z0-9_-]+$/,
    minLength: 3,
    maxLength: 25,
    reserved: ["discover", "search", "stream", "upload", "you", "charts", "pages", "messages"]
  }),
  patreon: site({
    id: "patreon",
    label: "Patreon",
    prefix: "patreon.com/",
    placeholder: "myname",
    origin: "https://www.patreon.com",
    hosts: ["patreon.com"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 1,
    maxLength: 64,
    reserved: ["c", "posts", "home", "search", "login", "signup", "settings", "messages", "explore"]
  }),
  kofi: site({
    id: "kofi",
    label: "Ko-fi",
    prefix: "ko-fi.com/",
    placeholder: "myname",
    origin: "https://ko-fi.com",
    hosts: ["ko-fi.com"],
    at: false,
    pattern: /^[A-Za-z0-9_]+$/,
    minLength: 3,
    maxLength: 30,
    reserved: ["home", "explore", "manage", "shop", "post", "s", "account", "settings"]
  }),
  substack: site({
    id: "substack",
    label: "Substack",
    prefix: "substack.com/@",
    placeholder: "myname",
    origin: "https://substack.com",
    hosts: ["substack.com"],
    at: true,
    pattern: /^[A-Za-z0-9_-]+$/,
    minLength: 1,
    maxLength: 50,
    reserved: ["home", "inbox", "search", "settings", "discover", "profile"]
  }),
  onlyfans: site({
    id: "onlyfans",
    label: "OnlyFans",
    prefix: "onlyfans.com/",
    placeholder: "myname",
    origin: "https://onlyfans.com",
    hosts: ["onlyfans.com"],
    at: false,
    pattern: /^[A-Za-z0-9._-]+$/,
    minLength: 1,
    maxLength: 50,
    reserved: [
      "my",
      "posts",
      "search",
      "notifications",
      "messages",
      "help",
      "terms",
      "privacy",
      "about"
    ]
  }),
  bluesky: site({
    id: "bluesky",
    label: "Bluesky",
    prefix: "bsky.app/profile/",
    placeholder: "name.bsky.social",
    origin: "https://bsky.app",
    path: "profile",
    hosts: ["bsky.app"],
    at: false,
    // A handle is a domain name: one of Bluesky's, or the account's own.
    pattern: new RegExp(`^${DOMAIN.source}$`),
    minLength: 4,
    maxLength: 253,
    reserved: []
  }),
  mastodon: {
    id: "mastodon",
    label: "Mastodon",
    prefix: "",
    placeholder: "@name@mastodon.social",
    hosts: MASTODON_SERVERS,
    // The server is part of the handle, and where the profile is.
    pattern: new RegExp(`^[A-Za-z0-9_](?:[A-Za-z0-9_.-]*[A-Za-z0-9_])?@${DOMAIN.source}$`),
    minLength: 6,
    maxLength: 253,
    reserved: [],
    url(handle) {
      const [name, server] = handle.split("@");
      return `https://${server}/@${name}`;
    },
    handle(input) {
      if (!input.includes("/")) return stripAt(input);
      const url = pastedUrl(input);
      const [first, ...rest] = url?.pathname.split("/").filter(Boolean) ?? [];
      if (!url || !first?.startsWith("@") || rest.length) return null;
      const network = detectPlatform(url.href);
      if (network && network !== "mastodon") return null;
      const name = stripAt(first);
      return name.includes("@") ? name : `${name}@${bareHost(url.hostname)}`;
    }
  },
  whatsapp: {
    id: "whatsapp",
    label: "WhatsApp",
    prefix: "",
    placeholder: "+32 470 12 34 56",
    hosts: ["wa.me", "whatsapp.com"],
    // With the country code, and without the plus or zeros dialled before it.
    pattern: /^[1-9]\d+$/,
    minLength: 7,
    maxLength: 15,
    reserved: [],
    inputmode: "tel",
    unverifiable: true,
    url: (handle) => `https://wa.me/${handle}`,
    handle(input) {
      const pasted = input.match(
        /^(?:https?:\/\/)?(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=)([^/?&#]+)/i
      );
      const number = phoneNumber(pasted?.[1] ?? input);
      if (number) return number.replace(/^(?:\+|00)/, "");
      return input.includes("/") ? null : input;
    }
  },
  telegram: site({
    id: "telegram",
    label: "Telegram",
    prefix: "t.me/",
    placeholder: "myname",
    origin: "https://t.me",
    hosts: ["t.me", "telegram.me", "telegram.dog"],
    at: false,
    pattern: /^[A-Za-z][A-Za-z0-9_]*$/,
    minLength: 4,
    maxLength: 32,
    reserved: ["joinchat", "addstickers", "addlist", "share", "proxy", "socks", "boost", "invoice"],
    unverifiable: true
  }),
  email: {
    id: "email",
    label: "Email",
    prefix: "",
    placeholder: "you@example.com",
    hosts: [],
    pattern: EMAIL,
    minLength: 1,
    maxLength: MAX_EMAIL_LENGTH,
    reserved: [],
    inputmode: "email",
    unverifiable: true,
    url: (handle) => `mailto:${handle}`,
    handle: (input) => bareAddress(typedAddress(input))
  },
  phone: {
    id: "phone",
    label: "Phone",
    prefix: "",
    placeholder: "+32 470 12 34 56",
    hosts: [],
    pattern: PHONE,
    minLength: 1,
    maxLength: 16,
    reserved: [],
    inputmode: "tel",
    unverifiable: true,
    url: (handle) => `tel:${handle}`,
    handle: (input) => bareAddress(typedAddress(input))
  }
};
function isSocialPlatform(value) {
  return typeof value === "string" && Object.hasOwn(SOCIALS, value);
}
function bareHost(host) {
  return host.toLowerCase().replace(/^www\./, "");
}
function detectPlatform(url) {
  const address = parseLinkAddress(url);
  if (!address) return null;
  if (address.kind !== "web") return address.kind;
  const host = bareHost(new URL(url).hostname);
  for (const id of SOCIAL_PLATFORMS) {
    if (SOCIALS[id].hosts.some((known) => host === known || host.endsWith(`.${known}`))) return id;
  }
  return null;
}
function isPlatformUrl(platform, url) {
  const detected = detectPlatform(url);
  if (detected !== null) return detected === platform;
  const handle = parseSocialHandle(platform, url);
  return handle !== null && validateSocialHandle(platform, handle) === null;
}
function parseSocialHandle(platform, input) {
  const trimmed = input.trim();
  return trimmed ? SOCIALS[platform].handle(trimmed) : null;
}
function stripAt(value) {
  return value.startsWith("@") ? value.slice(1) : value;
}
var SOCIAL_WORDS = {
  empty: (label) => `Enter your ${label} handle.`,
  short: (label, min) => `${label} handles are at least ${min} characters.`,
  long: (label, max) => `${label} handles are at most ${max} characters.`,
  invalid: (label) => `That isn't a valid ${label} handle.`,
  reserved: (address, label) => `${address} is a ${label} page, not an account.`,
  shape: {
    bluesky: "Enter the whole handle, like name.bsky.social.",
    mastodon: "Enter the handle with its server, like @name@mastodon.social.",
    whatsapp: "Enter the number with its country code, like +32 470 12 34 56.",
    email: "Enter one email address, like you@example.com.",
    phone: "Enter a phone number, like +32 470 12 34 56."
  }
};
function validateSocialHandle(platform, handle, words = SOCIAL_WORDS) {
  const { label, prefix, minLength, maxLength, pattern, reserved } = SOCIALS[platform];
  const shape2 = words.shape[platform];
  if (!handle) return shape2 ?? words.empty(label);
  if (handle.length < minLength) return shape2 ?? words.short(label, minLength);
  if (handle.length > maxLength) return shape2 ?? words.long(label, maxLength);
  if (!pattern.test(handle)) return shape2 ?? words.invalid(label);
  if (reserved.includes(handle.toLowerCase())) return words.reserved(`${prefix}${handle}`, label);
  return null;
}

// ../shared/src/models/link.ts
var GROUP_DISPLAYS = ["grid", "carousel"];
var CARD_SHAPES = ["square", "portrait", "landscape"];
var MAX_LINK_NAME_LENGTH = 64;
var LINK_WORDS = {
  noName: "Name is required.",
  nameTooLong: (max) => `Names can be at most ${max} characters.`,
  noUrl: "URL is required.",
  notAddress: "Enter a full URL, e.g. https://example.com, an email address or a phone number."
};
function parseIcon(value) {
  return value === true;
}
function parsePlatform(value) {
  return isSocialPlatform(value) ? value : null;
}
var LINKER_ID = /^[\w-]{1,64}$/;
function parseWidgetPlacement(value) {
  if (!value || typeof value !== "object") return null;
  const r = value;
  if (typeof r.id !== "string" || !LINKER_ID.test(r.id)) return null;
  if (typeof r.page !== "string" || !LINKER_ID.test(r.page)) return null;
  const fields = r.fields && typeof r.fields === "object" && !Array.isArray(r.fields) ? r.fields : {};
  if (JSON.stringify(fields).length > MAX_WIDGET_FIELDS_BYTES) return null;
  return { id: r.id, page: r.page, fields };
}
var MAX_WIDGET_FIELDS_BYTES = 16 * 1024;
function isLink(link2) {
  return link2.kind === "link";
}
function countLinks(items) {
  return items.filter(isLink).length;
}
function parseDisplay(value) {
  return GROUP_DISPLAYS.includes(value) ? value : null;
}
function parseCards(value) {
  return CARD_SHAPES.includes(value) ? value : null;
}
var EARLIEST_TIME = Date.UTC(2e3, 0, 1);
var LATEST_TIME = Date.UTC(1e4, 0, 1);
function youtubeVideoId(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^(www|m|music)\./, "");
  let id = null;
  if (host === "youtu.be") {
    id = parsed.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, first, second] = parsed.pathname.split("/");
    if (first === "watch") id = parsed.searchParams.get("v");
    else if (first === "shorts" || first === "live" || first === "embed") id = second ?? null;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
function videoThumbnail(url) {
  const id = youtubeVideoId(url);
  if (!id) return null;
  return { url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, width: 480, height: 360 };
}
var ADULT_HOSTS = [
  // Subscriptions
  "onlyfans.com",
  "fansly.com",
  "fanvue.com",
  "loyalfans.com",
  "loverfans.com",
  "justfor.fans",
  "fancentro.com",
  "admireme.vip",
  "mym.fans",
  "slushy.com",
  // Clips, and paid chat
  "manyvids.com",
  "clips4sale.com",
  "iwantclips.com",
  "apclips.com",
  "modelhub.com",
  "sextpanther.com",
  "niteflirt.com",
  // Cams
  "chaturbate.com",
  "stripchat.com",
  "bongacams.com",
  "camsoda.com",
  "myfreecams.com",
  "cam4.com",
  "livejasmin.com",
  "streamate.com",
  "flirt4free.com",
  "imlive.com",
  // Tubes and galleries
  "pornhub.com",
  "youporn.com",
  "redtube.com",
  "tube8.com",
  "xvideos.com",
  "xnxx.com",
  "xhamster.com",
  "spankbang.com",
  "eporner.com",
  "redgifs.com",
  "erome.com",
  // Audio
  "tryquinn.com"
];
function isAdultSite(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return false;
  }
  return ADULT_HOSTS.some((known) => host === known || host.endsWith(`.${known}`));
}

// ../shared/src/models/schedule.ts
var MAX_STREAM_MINUTES = 24 * 60;
var DAY_MS = 24 * 60 * 60 * 1e3;
var STREAM_SHOWS = ["countdown", "schedule"];
function parseStreamShow(value) {
  return STREAM_SHOWS.includes(value) ? value : null;
}

// ../shared/src/models/events.ts
var EVENT_STATUSES = ["soldOut", "cancelled"];
var EVENTS_LOOKS = ["list", "row"];
function isEventsLook(value) {
  return EVENTS_LOOKS.includes(value);
}
var MAX_EVENTS = 50;
var MAX_EVENT_TEXT = 80;
var MAX_TICKET_URL = 2048;
var SHOW_PROBLEMS = {
  date: "Each show needs a date.",
  end: "A show\u2019s last day can\u2019t be before its first.",
  time: "A show\u2019s time is a time of day, like 20:00.",
  name: "Each show needs a name or a venue.",
  length: `A show\u2019s name, venue and city can be at most ${MAX_EVENT_TEXT} characters each.`,
  url: "Ticket links must be web addresses, starting with https://.",
  adult: "Ticket links can\u2019t go to a site for adults."
};
var DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
function isEventDate(value) {
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 2e3 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function isEventTime(value) {
  return TIME.test(value);
}
function checkShow(show) {
  const { date, endDate, time, title, venue, city, url, status } = show;
  if (!isEventDate(date)) return "date";
  if (endDate !== void 0 && (!isEventDate(endDate) || endDate < date)) return "end";
  if (time !== void 0 && !isEventTime(time)) return "time";
  if (!title && !venue) return "name";
  if ([title, venue ?? "", city ?? ""].some((text3) => text3.length > MAX_EVENT_TEXT))
    return "length";
  if (url !== void 0 && (url.length > MAX_TICKET_URL || !isWebUrl(url))) return "url";
  if (url !== void 0 && isAdultSite(url)) return "adult";
  const lastDay = endDate === date ? void 0 : endDate;
  return withoutEmpty({ date, endDate: lastDay, time, title, venue, city, url, status });
}
function normalizeShow(show) {
  const text3 = (value) => value?.trim() || void 0;
  return withoutEmpty({
    date: show.date.trim(),
    endDate: text3(show.endDate),
    time: text3(show.time),
    title: show.title.trim(),
    venue: text3(show.venue),
    city: text3(show.city),
    url: text3(show.url),
    status: show.status
  });
}
function withoutEmpty(fields) {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== void 0));
}
function parseStatus(value) {
  return EVENT_STATUSES.includes(value) ? value : void 0;
}
function readEventRecords(value) {
  if (!Array.isArray(value)) return [];
  const text3 = (field) => typeof field === "string" ? field : void 0;
  return value.slice(0, MAX_EVENTS + 1).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const r = entry;
    return [
      withoutEmpty({
        date: text3(r.date) ?? "",
        endDate: text3(r.endDate),
        time: text3(r.time),
        title: text3(r.title) ?? "",
        venue: text3(r.venue),
        city: text3(r.city),
        url: text3(r.url),
        status: parseStatus(r.status)
      })
    ];
  });
}
function parseEvents(value) {
  return readEventRecords(value).slice(0, MAX_EVENTS).map(checkShow).filter((show) => typeof show !== "string");
}
function compareShows(a, b) {
  return a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");
}

// ../shared/src/models/form.ts
var FORM_ASKS = ["email", "contact"];
function isFormAsks(value) {
  return FORM_ASKS.includes(value);
}
var MAX_FORM_TEXT = 240;
var MAX_FORM_BUTTON = 32;
function parseFormSettings(value) {
  if (!value || typeof value !== "object") return null;
  const r = value;
  if (!isFormAsks(r.asks)) return null;
  const text3 = (field) => typeof field === "string" ? field.trim() : "";
  return { asks: r.asks, text: text3(r.text), button: text3(r.button) };
}
function validateFormSettings({ text: text3, button }) {
  if (text3.length > MAX_FORM_TEXT) {
    return `The text under a form\u2019s title can be at most ${MAX_FORM_TEXT} characters.`;
  }
  return button.length > MAX_FORM_BUTTON ? `A form\u2019s button can be at most ${MAX_FORM_BUTTON} characters.` : null;
}

// ../shared/src/models/player.ts
var PLAYER_PROVIDERS = ["youtube", "vimeo", "spotify", "soundcloud", "apple"];
var WIDE = { ratio: "16 / 9" };
var TALL = { ratio: "9 / 16" };
var inPath = (pattern) => (url) => pattern.exec(url.pathname)?.[1] ?? null;
var youtubePlaylist = (url) => {
  if (url.pathname !== "/playlist" && url.pathname !== "/embed/videoseries") return null;
  const list = url.searchParams.get("list") ?? "";
  return /^[\w-]{10,64}$/.test(list) ? list : null;
};
var youtubeVideo = (url) => youtubeVideoId(url.href);
var youtubeEmbed = (id) => `/embed/${id}?autoplay=1&playsinline=1&rel=0`;
function vimeoVideo(url) {
  const path = /^\/(?:(?:video|channels\/[\w-]+|groups\/[\w-]+\/videos)\/)?(\d{1,12})(?:\/([\da-f]{6,20}))?\/?$/.exec(
    url.pathname
  );
  if (!path) return null;
  const hash2 = path[2] ?? url.searchParams.get("h");
  return hash2 && /^[\da-f]{6,20}$/.test(hash2) ? `${path[1]}/${hash2}` : path[1];
}
var spotify = (kind) => ({
  kind,
  id: inPath(
    new RegExp(`^/(?:intl-[a-z-]{2,8}/)?(?:embed/)?(?:user/[^/]+/)?${kind}/([A-Za-z\\d]{22})/?$`)
  ),
  embed: (id) => `/embed/${kind}/${id}`,
  // The smaller of its two layouts, which still lists an album's tracks.
  box: { height: 152 }
});
var SOUNDCLOUD_PAGES = new Set(
  "albums comments followers following likes popular-tracks reposts sets spotlight toptracks tracks".split(
    " "
  )
);
var SOUNDCLOUD_SITE = new Set(
  "charts discover jobs messages pages people search settings stations stream tags terms-of-use upload you".split(
    " "
  )
);
var soundcloudEmbed = (path) => `/player/?url=${encodeURIComponent(`https://soundcloud.com/${path}`)}&auto_play=true`;
function soundcloudTrack(url) {
  const path = /^\/([\w-]+)\/([\w-]+)(\/s-\w+)?\/?$/.exec(url.pathname);
  if (!path || SOUNDCLOUD_SITE.has(path[1]) || SOUNDCLOUD_PAGES.has(path[2])) return null;
  return `${path[1]}/${path[2]}${path[3] ?? ""}`;
}
function soundcloudSet(url) {
  const path = /^\/([\w-]+)(\/sets\/[\w-]+(?:\/s-\w+)?)\/?$/.exec(url.pathname);
  return path && !SOUNDCLOUD_SITE.has(path[1]) ? path[1] + path[2] : null;
}
function appleMusic(kind) {
  const id = kind === "playlist" ? "pl\\.[\\w.-]{2,64}" : "\\d{1,20}";
  const pattern = new RegExp(`^/([a-z]{2})/${kind}/(?:[^/]+/)?(${id})/?$`);
  return (url) => {
    const path = pattern.exec(url.pathname);
    return path && `${path[1]}/${kind}/${path[2]}`;
  };
}
function appleAlbumSong(url) {
  const album = appleMusic("album")(url);
  const song = url.searchParams.get("i") ?? "";
  return album && /^\d{1,20}$/.test(song) ? `${album}?i=${song}` : null;
}
var PROVIDERS = {
  youtube: {
    name: "YouTube",
    icon: "youtube",
    hosts: ["youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"],
    // YouTube's own player, without the cookies it sets everywhere else.
    origin: "https://www.youtube-nocookie.com",
    plays: [
      {
        kind: "playlist",
        id: youtubePlaylist,
        embed: (id) => `/embed/videoseries?list=${id}&autoplay=1&playsinline=1`,
        box: WIDE
      },
      {
        kind: "short",
        id: (url) => url.pathname.startsWith("/shorts/") ? youtubeVideo(url) : null,
        embed: youtubeEmbed,
        box: TALL
      },
      { kind: "video", id: youtubeVideo, embed: youtubeEmbed, box: WIDE }
    ]
  },
  vimeo: {
    name: "Vimeo",
    icon: null,
    hosts: ["vimeo.com", "player.vimeo.com"],
    origin: "https://player.vimeo.com",
    plays: [
      {
        kind: "video",
        id: vimeoVideo,
        embed: (id) => {
          const [video, hash2] = id.split("/");
          return `/video/${video}?autoplay=1&dnt=1&transparent=0${hash2 ? `&h=${hash2}` : ""}`;
        },
        box: WIDE
      }
    ]
  },
  spotify: {
    name: "Spotify",
    icon: "spotify",
    hosts: ["open.spotify.com"],
    origin: "https://open.spotify.com",
    plays: [
      spotify("track"),
      spotify("album"),
      spotify("playlist"),
      spotify("episode"),
      spotify("show")
    ]
  },
  soundcloud: {
    name: "SoundCloud",
    icon: "soundcloud",
    hosts: ["soundcloud.com"],
    origin: "https://w.soundcloud.com",
    plays: [
      {
        kind: "playlist",
        id: soundcloudSet,
        embed: soundcloudEmbed,
        box: { height: 300 }
      },
      { kind: "track", id: soundcloudTrack, embed: soundcloudEmbed, box: { height: 166 } }
    ]
  },
  apple: {
    name: "Apple Music",
    icon: null,
    hosts: ["music.apple.com", "embed.music.apple.com"],
    origin: "https://embed.music.apple.com",
    plays: [
      { kind: "track", id: appleAlbumSong, embed: (id) => `/${id}`, box: { height: 175 } },
      { kind: "track", id: appleMusic("song"), embed: (id) => `/${id}`, box: { height: 175 } },
      { kind: "album", id: appleMusic("album"), embed: (id) => `/${id}`, box: { height: 450 } },
      {
        kind: "playlist",
        id: appleMusic("playlist"),
        embed: (id) => `/${id}`,
        box: { height: 450 }
      }
    ]
  }
};
function parsePlayer(address) {
  const trimmed = address.trim();
  if (!isWebUrl(trimmed)) return null;
  const url = new URL(trimmed);
  const host = url.hostname.replace(/^(www|m)\./, "");
  for (const provider of PLAYER_PROVIDERS) {
    const { name, icon, hosts, origin, plays } = PROVIDERS[provider];
    if (!hosts.includes(host)) continue;
    for (const { kind, id: idIn, embed, box } of plays) {
      const id = idIn(url);
      if (id === null) continue;
      const poster = kind === "playlist" ? null : videoThumbnail(url.href);
      return { provider, name, icon, kind, origin, embed: origin + embed(id), box, poster };
    }
  }
  return null;
}

// ../shared/src/models/icon-paths.ts
var SHAPE_PATHS = {
  heart: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  star: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
  sparkle: "M12 0C12.6 6.6 17.4 11.4 24 12 17.4 12.6 12.6 17.4 12 24 11.4 17.4 6.6 12.6 0 12 6.6 11.4 11.4 6.6 12 0Z",
  circle: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z",
  bolt: "M7 2v11h3v9l7-12h-4l4-8z",
  note: "M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z",
  moon: "M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z",
  smile: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20zM8.5 8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 18c-2.6 0-4.8-1.6-5.7-4h11.4c-.9 2.4-3.1 4-5.7 4z",
  plus: "M10 2h4v8h8v4h-8v8h-4v-8H2v-4h8z",
  drop: "M12 2c-4 5.5-7 9.3-7 13a7 7 0 0 0 14 0c0-3.7-3-7.5-7-13z",
  cloud: "M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"
};

// ../shared/src/models/media.ts
var MEDIA_SPECS = {
  // Bluesky's own size: the cover header draws it as wide as a phone.
  avatar: {
    maxEdge: 1e3,
    aspect: 1,
    maxBytes: 512 * 1024,
    maxSourceBytes: 24 * 1024 * 1024,
    label: "Profile picture"
  },
  // Bluesky's own banner shape and size.
  banner: {
    maxEdge: 1500,
    aspect: 3,
    maxBytes: 768 * 1024,
    maxSourceBytes: 48 * 1024 * 1024,
    label: "Header picture"
  },
  // 2560 is a full-width retina-ish backdrop on the widest common laptop, and
  // 16:9 is the crop that reaches the sides of one without magnifying it.
  background: {
    maxEdge: 2560,
    aspect: 16 / 9,
    maxBytes: 2 * 1024 * 1024,
    maxSourceBytes: 48 * 1024 * 1024,
    label: "Background image"
  },
  // A phone is taller than it is wide by about the same ratio, the other way up.
  "background-mobile": {
    maxEdge: 1600,
    aspect: 9 / 16,
    maxBytes: 1024 * 1024,
    maxSourceBytes: 48 * 1024 * 1024,
    label: "Background image (mobile)"
  },
  // A background video's first frame, shown until it plays and instead of it
  // for a visitor who asked for less motion. Stored with the clip, by us,
  // whichever host the page is on; see `apps/app`'s `models/video`.
  "background-poster": {
    maxEdge: 1280,
    aspect: 0,
    maxBytes: 384 * 1024,
    maxSourceBytes: 384 * 1024,
    label: "Video still"
  },
  // The shape of a video, since a video's thumbnail is what most of these
  // are, and drawn no wider than a button: 960 covers one on a 3x phone.
  link: {
    maxEdge: 960,
    aspect: 16 / 9,
    maxBytes: 384 * 1024,
    maxSourceBytes: 24 * 1024 * 1024,
    label: "Link image"
  },
  // One of the creator's own images: a logo, a scattered background, a texture. Kept in
  // its own shape, transparency and all, and drawn small, so 1200 is plenty.
  asset: {
    maxEdge: 1200,
    aspect: 0,
    maxBytes: 768 * 1024,
    maxSourceBytes: 24 * 1024 * 1024,
    label: "Image"
  }
};

// ../shared/src/models/tier.ts
var TIERS = ["free", "pro", "max", "ultra"];
var FREE_LINKS = 9;
var FREE_DAILY_CLICKS = 1e3;
var WIDGET_GRACE_DAYS = 30;
var PLAN_MATRIX = {
  capabilities: {
    vanityName: {
      name: "Your own @name",
      description: "A short address for the page, linker.cool/@name.",
      group: "page",
      plans: { free: true, pro: true, max: true, ultra: true }
    },
    displayName: {
      name: "Your own display name",
      description: "The name at the top of the page, set in Linker.",
      group: "page",
      plans: { free: true, pro: true, max: true, ultra: true }
    },
    ownProfile: {
      name: "Your own description, picture and banner",
      description: "The description, picture and banner at the top of the page, set in Linker.",
      group: "page",
      plans: { free: true, pro: true, max: true, ultra: true }
    },
    look: {
      name: "Header layouts and paid backgrounds",
      description: "Pick how the page\u2019s header is laid out; use a video, a shader of your own or your own images strewn about as the background, and every background\u2019s settings.",
      group: "page",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Kept in your records; the page is drawn with the default layout and no paid background until a paid plan is back."
    },
    ownImages: {
      name: "Your own images",
      description: "Upload images of your own (My images) to use on the page.",
      group: "page",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Kept in your records, and left off the page until a paid plan is back."
    },
    groups: {
      name: "Grids and carousels",
      description: "Show links as tiles on a grid, or as cards visitors swipe through.",
      group: "page",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Kept in your records, drawn as plain rows until a paid plan is back; no new one can be added."
    },
    reroute: {
      name: "Send visitors straight to a link",
      description: "While it is on, anyone who opens the page goes straight to one address.",
      group: "page",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "The page stops sending visitors on and draws itself instead."
    },
    showWidgets: {
      name: "Widgets on your page",
      description: "Show widgets businesses make for the page, like a rating or a menu.",
      group: "page",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Kept in your list and drawn again once a paid plan is back; no new one can be added."
    },
    linkImages: {
      name: "Pictures on your links",
      description: "Upload a picture for any link. A video link shows its own thumbnail on every plan.",
      group: "links",
      plans: { free: false, pro: true, max: true, ultra: true }
    },
    latestVideo: {
      name: "Your newest video, always",
      description: "A YouTube link that always points at the channel\u2019s newest upload.",
      group: "links",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "A link already following keeps following; no other can be switched on."
    },
    blueskyLinks: {
      name: "Your own Bluesky links",
      description: "Pick by hand which links the Bluesky profile shows, instead of it following the page.",
      group: "links",
      plans: { free: false, pro: true, max: true, ultra: true }
    },
    streamSchedule: {
      name: "The week\u2019s stream schedule",
      description: "A stream block that shows the week ahead. A countdown to the next stream is free.",
      group: "live",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Stream blocks are kept; a schedule is drawn as a countdown."
    },
    liveChannels: {
      name: "Live by itself",
      description: "Linker watches a Twitch, YouTube or Kick channel and shows the page live by itself. Going live by hand is free.",
      group: "live",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "The channels are no longer watched until a paid plan is back."
    },
    editStreams: {
      name: "Change your streams from Linker",
      description: "A YouTube stream\u2019s title, description, privacy, start time and thumbnail, and the title a Twitch or Kick channel streams under.",
      group: "live",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "The permission stays with the site until you take it back, but nothing more is saved."
    },
    autoPost: {
      name: "Post videos for you",
      description: "Schedule a planner item\u2019s finished video on your YouTube channel; YouTube puts it out at the time you pick.",
      group: "planner",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Videos already scheduled still go out, and can be moved or cancelled; no new one can be scheduled."
    },
    notifyFollowers: {
      name: "Notify your visitors",
      description: "Visitors follow the page (the bell) and hear when you go live.",
      group: "live",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "The bell goes and nothing is sent, but the followers are kept for when a paid plan is back."
    },
    trackedLinkDetails: {
      name: "Who opened your tracked links",
      description: "Visitors, where they came from, their country and device, for every tracked link. Clicks per day are free.",
      group: "numbers",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Still counted, and shown again once a paid plan is back."
    },
    accountGrowth: {
      name: "Account growth",
      description: "How each connected social account\u2019s followers and views grow, on Posts.",
      group: "numbers",
      plans: { free: false, pro: true, max: true, ultra: true }
    },
    collabsListing: {
      name: "Listed in Collabs",
      description: "Brands and creators find the page in the Collabs directory.",
      group: "collabs",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Taken out of the directory at once; the listing is kept, so a plan is all it takes to come back."
    },
    profileLink: {
      name: "Share your Collabs profile by a link",
      description: "A link to your Collabs profile and campaigns, for someone outside Linker.",
      group: "collabs",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "The link shows only your name and picture."
    },
    showcase: {
      name: "Campaigns on your Collabs profile",
      description: "Show sponsor reports as campaigns on your Collabs profile.",
      group: "collabs",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Kept switched on, but not shown until a paid plan is back."
    },
    unbrandedReports: {
      name: "Sponsor reports without Linker\u2019s mark",
      description: "Sponsor reports and their PDFs leave out \u201CMade with Linker\u201D.",
      group: "collabs",
      plans: { free: false, pro: true, max: true, ultra: true }
    },
    clientTemplates: {
      name: "Your own client templates",
      description: "Save your own emails and workflows, and send client pages without \u201CMade with Linker\u201D. The built-in templates are every plan\u2019s.",
      group: "clients",
      plans: { free: false, pro: false, max: true, ultra: true }
    },
    widgetGallery: {
      name: "Widgets in the public gallery",
      description: "Ask for your widgets to be in the gallery, where any paid page can add them.",
      group: "widgets",
      plans: { free: false, pro: false, max: true, ultra: true }
    },
    apiKeys: {
      name: "API keys",
      description: "Keys for Linker\u2019s API, for your own system to publish widgets and keep their values up to date. Revoking one is free.",
      group: "widgets",
      plans: { free: false, pro: true, max: true, ultra: true }
    },
    connector: {
      name: "Your page from AI apps",
      description: "Read and change the page from Claude, ChatGPT and other AI apps.",
      group: "ai",
      plans: { free: false, pro: true, max: true, ultra: true },
      whenPlanEnds: "Stops at once: every call checks the plan."
    },
    connectorNumbers: {
      name: "Numbers and clients in AI apps",
      description: "AI apps also read your numbers, posts, tracked links and the Inbox\u2019s messages, and keep your clients.",
      group: "ai",
      plans: { free: false, pro: false, max: true, ultra: true },
      whenPlanEnds: "Stops at once: every call checks the plan."
    },
    ownDomain: {
      name: "Your own domain",
      description: "Point a domain you own at your page\u2019s account on Linker\u2019s server, as its handle and its address.",
      group: "page",
      plans: { free: false, pro: false, max: true, ultra: true },
      whenPlanEnds: "A domain already attached keeps working; no other can be attached."
    }
  },
  limits: {
    links: {
      name: "Links on the page",
      description: "How many links the page holds. Section titles don\u2019t count.",
      group: "links",
      plans: { free: FREE_LINKS, pro: null, max: null, ultra: null },
      whenPlanEnds: "Every link is kept; no new one can be added until the page is back under."
    },
    dailyLinkClicks: {
      name: "Clicks shown per link a day",
      description: "The clicks one link may get in a day and still show in its numbers. Every click is counted either way.",
      group: "numbers",
      plans: { free: FREE_DAILY_CLICKS, pro: null, max: null, ultra: null }
    },
    activeTrackedLinks: {
      name: "Tracked links switched on",
      description: "How many linker.cool/go links are on at once. Switched-off ones are kept, with their numbers.",
      group: "numbers",
      plans: { free: 1, pro: null, max: null, ultra: null },
      whenPlanEnds: "Links left switched on keep working; no other can be switched on until back under."
    },
    posts: {
      name: "Posts with their results",
      description: "How many of the newest posts show on Posts and can go in a sponsor report.",
      group: "numbers",
      plans: { free: 3, pro: null, max: null, ultra: null },
      whenPlanEnds: "A report keeps the posts it holds, and shows the ones the plan shows."
    },
    streamBlocks: {
      name: "Stream blocks on the page",
      description: "How many stream blocks the page holds.",
      group: "live",
      plans: { free: 1, pro: null, max: null, ultra: null },
      whenPlanEnds: "Every block is kept."
    },
    clients: {
      name: "Clients",
      description: "How many clients you work with at once: with a job offered, under way or wrapping up. Possible clients are free.",
      group: "clients",
      plans: { free: 1, pro: 3, max: null, ultra: null },
      whenPlanEnds: "Every client and job is kept, with its steps and client page; no job of another client moves on to an offer or the work until back under."
    },
    publishedWidgets: {
      name: "Widgets published",
      description: "How many widgets you publish for other pages at once. Building and trying one is free.",
      group: "widgets",
      plans: { free: 0, pro: 1, max: 10, ultra: null },
      whenPlanEnds: `They keep showing on other pages for ${WIDGET_GRACE_DAYS} days, then stop; nothing is deleted, and paying again shows them again.`
    },
    widgetPages: {
      name: "Pages per widget",
      description: "How many pages one of your widgets may be offered to.",
      group: "widgets",
      plans: { free: 0, pro: 25, max: null, ultra: null }
    },
    seats: {
      name: "People",
      description: "How many people may work in the organization, its owner included.",
      group: "team",
      plans: { free: 1, pro: 1, max: 10, ultra: 20 }
    }
  }
};
function allows(tier, id) {
  return PLAN_MATRIX.capabilities[id].plans[tier];
}
function limitOf(tier, id) {
  return PLAN_MATRIX.limits[id].plans[tier];
}
function underLimit(tier, id, count) {
  const limit = limitOf(tier, id);
  return limit === null || count < limit;
}
function freeLimit(id) {
  const limit = limitOf("free", id);
  if (limit === null) throw new Error(`The free plan has no ${id} limit.`);
  return limit;
}
function firstPlanWith(id) {
  if (id in PLAN_MATRIX.capabilities) {
    return TIERS.find((tier) => allows(tier, id)) ?? null;
  }
  const free = limitOf("free", id);
  return TIERS.find((tier) => limitOf(tier, id) !== free) ?? null;
}
var PLAN_NAMES = {
  free: {
    name: "Free",
    description: "A Linker page of your own, with your name, picture and bio.",
    selfServe: true
  },
  pro: {
    name: "Pro",
    description: "Unlimited links and every number, with the tools to grow your page.",
    selfServe: true
  },
  max: {
    name: "Max",
    description: "For creators who make a living from it, brands and agencies: your own domain, every client, and a bigger team.",
    selfServe: true
  },
  ultra: {
    name: "Ultra",
    description: "For large agencies and companies: a team of up to 20, set up with us.",
    selfServe: false
  }
};
var TIER_DEFINITIONS = Object.fromEntries(
  TIERS.map((id) => [
    id,
    {
      id,
      ...PLAN_NAMES[id],
      seats: seatsOf(id),
      clients: limitOf(id, "clients"),
      widgets: limitOf(id, "publishedWidgets"),
      widgetPages: limitOf(id, "widgetPages")
    }
  ])
);
function seatsOf(tier) {
  const seats = limitOf(tier, "seats");
  if (seats === null) throw new Error("Every plan has a number of seats.");
  return seats;
}
var FREE_LINK_LIMIT = freeLimit("links");
function linkLimit(tier) {
  return limitOf(tier, "links");
}
function canAddLink(tier, links) {
  return underLimit(tier, "links", links);
}
var LINK_LIMIT_PROMPT = `A free page holds up to ${FREE_LINK_LIMIT} links. A paid Linker plan removes the limit.`;
var FREE_DAILY_LINK_CLICK_LIMIT = freeLimit("dailyLinkClicks");
function canAddGroup(tier) {
  return allows(tier, "groups");
}
var GROUP_PROMPT = "Grids and carousels are part of a paid Linker plan.";
function canAddStreamBlock(tier, show, blocks) {
  return (show === "countdown" || allows(tier, "streamSchedule")) && underLimit(tier, "streamBlocks", blocks);
}
var STREAM_BLOCK_PROMPT = "A free page shows one countdown. The week\u2019s schedule, and more blocks, are part of a paid Linker plan.";
var FEATURE_ROWS = {
  links: "links",
  clicks: "dailyLinkClicks",
  blueskyLinks: "blueskyLinks",
  pictures: "linkImages",
  groups: "groups",
  latestVideo: "latestVideo",
  live: "liveChannels",
  trackedLinks: "activeTrackedLinks",
  trackedLinkDetails: "trackedLinkDetails",
  ai: "connector",
  reroute: "reroute",
  clients: "clients",
  clientTemplates: "clientTemplates",
  widgets: "showWidgets",
  domain: "ownDomain"
};
var PAID_FEATURES = Object.entries(FEATURE_ROWS).map(([id, row]) => {
  const first = firstPlanWith(row);
  if (first === null || first === "free") {
    throw new Error(`${id} is listed as paid but its row says otherwise.`);
  }
  return first === "pro" ? { id } : { id, from: first };
});

// ../shared/src/models/scene.ts
var SCENE_PRESETS = [
  "noise",
  "aurora",
  "scatter",
  "liquid",
  "waves",
  "stars",
  "glitch",
  "dither",
  "signal",
  "sort",
  "mosh",
  "video",
  "shader"
];
var GLITCH_KNOBS = [
  { name: "mute", label: "Muted", value: 62 },
  { name: "saturation", label: "Colour", value: 100 }
];
var PRESETS = {
  noise: {
    label: "Noise",
    hint: "Soft blobs of light in the dark, drifting slowly.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Blob size",
    knobs: [
      { name: "light", label: "Light", value: 50 },
      { name: "softness", label: "Softness", value: 70 },
      { name: "swirl", label: "Swirl", value: 15 },
      { name: "rim", label: "Rim glow", value: 40 }
    ],
    paid: false
  },
  aurora: {
    label: "Aurora",
    hint: "Soft colour that drifts and swirls.",
    engine: "css",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Glow size",
    knobs: [],
    paid: false
  },
  scatter: {
    label: "Scatter",
    hint: "Stars, shapes or your own images, strewn at random.",
    engine: "css",
    controls: ["colors", "speed", "scale", "items", "motion"],
    scaleLabel: "Size",
    knobs: [
      { name: "amount", label: "Amount", value: 45 },
      { name: "variety", label: "Size variety", value: 50 },
      { name: "tilt", label: "Tilt", value: 30 },
      { name: "depth", label: "Depth", value: 50 }
    ],
    paid: false
  },
  liquid: {
    label: "Liquid",
    hint: "Marbled colour that flows like ink.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Detail",
    knobs: [],
    paid: false
  },
  waves: {
    label: "Waves",
    hint: "Rolling bands of colour.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Wave size",
    knobs: [],
    paid: false
  },
  stars: {
    label: "Stars",
    hint: "Flying through a field of stars.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Density",
    knobs: [],
    paid: false
  },
  glitch: {
    label: "Glitch",
    hint: "A map of coloured cells, like the inside of a file, rewriting itself.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Pixel size",
    knobs: GLITCH_KNOBS,
    paid: false
  },
  dither: {
    label: "Dither",
    hint: "Slow light in four flat colours, shaded with dots.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Pixel size",
    knobs: GLITCH_KNOBS,
    paid: false
  },
  signal: {
    label: "Signal",
    hint: "Ink down a bad cable: the colours split and the rows slip.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Detail",
    knobs: GLITCH_KNOBS,
    paid: false
  },
  sort: {
    label: "Pixel sort",
    hint: "Streaks of light hanging from rolling lines.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Pixel size",
    knobs: GLITCH_KNOBS,
    paid: false
  },
  mosh: {
    label: "Mosh",
    hint: "A picture that comes apart in blocks, like a broken video.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Pixel size",
    knobs: GLITCH_KNOBS,
    paid: false
  },
  video: {
    label: "Video",
    hint: "A short clip, muted and looping.",
    engine: "video",
    controls: [],
    scaleLabel: "",
    knobs: [],
    paid: true
  },
  shader: {
    label: "Code",
    hint: "Your own shader, or one you paste in.",
    engine: "shader",
    controls: ["colors", "speed", "scale"],
    scaleLabel: "Scale",
    knobs: [],
    paid: true
  }
};
var PATTERN_SHAPES = Object.keys(SHAPE_PATHS);
var PATTERN_ICONS = [...PATTERN_SHAPES, ...SOCIAL_PLATFORMS];
var MAX_SHADER_BYTES = 16 * 1024;
function isPaidPreset(preset) {
  return PRESETS[preset].paid;
}
var FREE_KNOBS = new Set(
  SCENE_PRESETS.filter((preset) => !isPaidPreset(preset)).flatMap(
    (preset) => PRESETS[preset].knobs.map((entry) => entry.name)
  )
);

// ../shared/src/models/theme.ts
var BUTTON_STYLE_OPTIONS = ["solid", "outline", "ghost"];
var BUTTON_HOVER_OPTIONS = [
  "none",
  "lift",
  "grow",
  "press",
  "slide",
  "tilt",
  "glow",
  "ring",
  "fill",
  "shine"
];
var LAYOUT_OPTIONS = ["stack", "grid", "compact"];
var ICON_ROW_SIDES = ["left", "right"];
var HEADER_LAYOUTS = ["classic", "banner", "hero", "cover", "side"];
var TEXT_ALIGNS = ["center", "left"];
var WIDE_LAYOUTS = ["columns", "single"];
var HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/;
function parseHexColor(value) {
  return pickColor(value, "") || null;
}
function normalizeHexColor(input) {
  const value = input.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  return value;
}
function isHexColor(value) {
  return typeof value === "string" && HEX_COLOR_PATTERN.test(value);
}
function pickColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const normalized = normalizeHexColor(value);
  return isHexColor(normalized) ? normalized : fallback;
}

// ../shared/src/models/page-anatomy.ts
var CSS_CONTRACT_VERSION = 2;
var STYLESHEET_TARGET = `cool.linker.page#v${CSS_CONTRACT_VERSION}`;
var PAGE_ROOT_ATTRIBUTE = "data-linker-page";
var WIDGET_ROOT_ATTRIBUTE = "data-widget-root";
var PAGE_LAYERS = [
  "linker.guard",
  "linker.base",
  "linker.look",
  "linker.widget",
  "linker.user"
];
var LAYER_ORDER = `@layer ${PAGE_LAYERS.join(", ")};`;
var PAGE_PARTS = [
  "page",
  "backdrop",
  "scene",
  "scrim",
  "content",
  "banner",
  "avatar",
  "identity",
  "name",
  "description",
  "links",
  "section",
  "section-title",
  "link",
  "icon",
  "thumb",
  "caption",
  "socials",
  "social",
  "grid",
  "tiles",
  "tile",
  "carousel",
  "card",
  "logo",
  "widget",
  "stream",
  "stream-title",
  "stream-name",
  "stream-links",
  "countdown",
  "countdown-unit",
  "countdown-value",
  "countdown-label",
  "stream-due",
  "watch",
  "schedule",
  "schedule-item",
  "schedule-when",
  "schedule-name",
  "schedule-zone",
  "live",
  "notify",
  "events",
  "events-title",
  "event-list",
  "event",
  "event-date",
  "event-day",
  "event-month",
  "event-name",
  "event-details",
  "event-tickets",
  "event-status",
  "events-credit",
  "events-empty",
  "form",
  "form-title",
  "form-text",
  "form-fields",
  "form-field",
  "form-label",
  "form-input",
  "form-consent",
  "form-button",
  "form-error",
  "form-thanks",
  "text",
  "text-title",
  "text-body",
  "faq",
  "faq-title",
  "faq-item",
  "faq-question",
  "faq-answer",
  "player",
  "player-stage",
  "player-poster",
  "player-play",
  "player-label",
  "player-frame",
  "player-title",
  "imdb",
  "imdb-head",
  "imdb-link",
  "imdb-poster",
  "imdb-body",
  "imdb-name",
  "imdb-credits",
  "imdb-facts",
  "imdb-badge",
  "imdb-rating",
  "imdb-years",
  "imdb-titles",
  "imdb-title",
  "imdb-title-poster",
  "imdb-title-name",
  "imdb-title-years",
  "empty"
];
function isPagePart(value) {
  return PAGE_PARTS.includes(value);
}
var PAGE_STATE_ATTRIBUTES = {
  "data-style": BUTTON_STYLE_OPTIONS,
  "data-hover": BUTTON_HOVER_OPTIONS,
  "data-layout": LAYOUT_OPTIONS,
  "data-text-backdrop": ["true", "false"],
  "data-scene": ["none", ...SCENE_PRESETS],
  "data-header": HEADER_LAYOUTS,
  /** Where the icon row is pinned: a side, or `flow` for its place among the buttons. */
  "data-icons": ["flow", ...ICON_ROW_SIDES],
  /** Where the header's text and the section titles sit: `center`, or `left` ("Text on the left"). */
  "data-align": TEXT_ALIGNS,
  /**
   * How a screen at least 60rem wide draws the page: `columns`, the header
   * across the top and the blocks in two columns under it, or `single`, the
   * phone's one column. Decided per page (`wideLayout`), not just by the theme.
   */
  "data-wide": WIDE_LAYOUTS
};

// ../shared/src/models/stylesheet.ts
var MAX_STYLESHEET_BYTES = 32 * 1024;
function stylesheetBytes(css) {
  return new TextEncoder().encode(css).length;
}
function isStylesheetTooLarge(css) {
  return stylesheetBytes(css) > MAX_STYLESHEET_BYTES;
}
var CSS_ISSUE_CODES = {
  "too-large": "The stylesheet is over the size limit, so none of it is used.",
  "syntax-error": "This could not be read as CSS, so it was left out.",
  "blocked-at-rule": "This at-rule is not allowed on a page.",
  "blocked-url": "A page cannot load anything from elsewhere, so url() is not allowed.",
  "blocked-function": "This function is not allowed on a page.",
  "blocked-property": "This property is not allowed on a page.",
  "unknown-property": "This is not a CSS property browsers know.",
  "invalid-value": "This value does not fit the property.",
  "nested-keyframes": "@keyframes has to be at the top level of the stylesheet.",
  "too-many-rules": "The stylesheet has more rules than a page allows; the rest were left out.",
  "too-deep": "Rules are nested deeper than a page allows."
};
var EMPTY_SANITIZED = { css: "", issues: [], parts: [] };

// ../shared/src/models/custom-css.ts
var MAX_RULES = 1e3;
var MAX_DEPTH = 8;
var KEYFRAMES_PREFIX = "linker-user-";
var ALLOWED_FUNCTIONS = /* @__PURE__ */ new Set([
  // Variables and maths
  "var",
  "env",
  "calc",
  "min",
  "max",
  "clamp",
  "round",
  "mod",
  "rem",
  "abs",
  "sign",
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "atan2",
  "pow",
  "sqrt",
  "hypot",
  "log",
  "exp",
  // Colour
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "color",
  "color-mix",
  "light-dark",
  // Gradients
  "linear-gradient",
  "radial-gradient",
  "conic-gradient",
  "repeating-linear-gradient",
  "repeating-radial-gradient",
  "repeating-conic-gradient",
  // Transforms
  "translate",
  "translatex",
  "translatey",
  "translatez",
  "translate3d",
  "scale",
  "scalex",
  "scaley",
  "scalez",
  "scale3d",
  "rotate",
  "rotatex",
  "rotatey",
  "rotatez",
  "rotate3d",
  "skew",
  "skewx",
  "skewy",
  "matrix",
  "matrix3d",
  "perspective",
  // Filters
  "blur",
  "brightness",
  "contrast",
  "drop-shadow",
  "grayscale",
  "hue-rotate",
  "invert",
  "opacity",
  "saturate",
  "sepia",
  // Timing
  "cubic-bezier",
  "steps",
  "linear",
  // Shapes, for clip-path and offset-path
  "inset",
  "circle",
  "ellipse",
  "polygon",
  "rect",
  "xywh",
  "path",
  "ray",
  // Layout
  "fit-content",
  "minmax",
  "repeat",
  "anchor",
  "anchor-size",
  // Scroll-driven animation
  "scroll",
  "view",
  // Generated content. `attr()` can only read the page's own attributes,
  // which are all public, and can't produce a URL.
  "attr",
  "counter",
  "counters"
]);
var BLOCKED_PROPERTIES = /* @__PURE__ */ new Set(["behavior", "-moz-binding"]);
var GROUP_AT_RULES = /* @__PURE__ */ new Set(["media", "supports", "container", "starting-style"]);
var ROOT_TYPE_SELECTORS = /* @__PURE__ */ new Set(["html", "body"]);
function report(context, code, node, detail) {
  const start = node?.loc?.start;
  context.issues.push({
    code,
    message: detail ? `${detail}: ${CSS_ISSUE_CODES[code]}` : CSS_ISSUE_CODES[code],
    line: start?.line ?? 1,
    column: start?.column ?? 1
  });
}
function unprefixed(name) {
  return name.toLowerCase().replace(/^-(webkit|moz|ms|o)-/, "");
}
function forbiddenIn(context, node) {
  let found = null;
  walk(node, (child) => {
    if (found) return;
    if (child.type === "Url") {
      const admitted = context.resolveUrl?.(child.value) ?? null;
      if (admitted) child.value = admitted;
      else found = { code: "blocked-url", node: child };
    } else if (child.type === "Raw") found = { code: "syntax-error", node: child };
    else if (child.type === "Function" && !ALLOWED_FUNCTIONS.has(unprefixed(child.name))) {
      found = { code: "blocked-function", node: child, name: `${child.name}()` };
    }
  });
  return found;
}
function fetchesIn(node) {
  let found = null;
  walk(node, (child) => {
    if (!found && (child.type === "Url" || child.type === "Raw")) found = child;
  });
  return found;
}
function checkDeclaration(context, node) {
  if (node.type !== "Declaration") return false;
  const property = node.property;
  if (BLOCKED_PROPERTIES.has(property.toLowerCase())) {
    report(context, "blocked-property", node, property);
    return false;
  }
  if (node.value.type === "Raw") {
    if (node.value.value.trim() === "" || property.startsWith("--")) {
      report(context, "invalid-value", node, property);
    }
    return false;
  }
  const forbidden = forbiddenIn(context, node.value);
  if (forbidden) {
    report(context, forbidden.code, forbidden.node, forbidden.name);
    return false;
  }
  if (property.startsWith("--")) return true;
  const match = lexer.matchProperty(property, node.value);
  if (!match.error) return true;
  const message = match.error.message;
  if (message.includes("var()")) return true;
  report(
    context,
    message.startsWith("Unknown property") ? "unknown-property" : "invalid-value",
    node,
    property
  );
  return false;
}
function compounds(selector) {
  const out = [{ combinator: null, parts: [] }];
  for (const node of selector) {
    if (node.type === "Combinator") out.push({ combinator: node, parts: [] });
    else out[out.length - 1].parts.push(node);
  }
  return out;
}
function isRootAlias(node) {
  return node.type === "TypeSelector" && ROOT_TYPE_SELECTORS.has(node.name.toLowerCase()) || node.type === "PseudoClassSelector" && node.name.toLowerCase() === "root";
}
function rescopeSelector(selector) {
  if (selector.type !== "Selector") return;
  const groups = compounds(selector.children.toArray());
  let last = -1;
  while (last + 1 < groups.length && groups[last + 1].parts.some(isRootAlias)) last += 1;
  if (last < 0) return;
  const scope = { type: "PseudoClassSelector", name: "scope", children: null };
  const rest = groups[last].parts.filter((node) => !isRootAlias(node));
  const nodes = [scope, ...rest];
  for (const group2 of groups.slice(last + 1)) {
    if (group2.combinator) nodes.push(group2.combinator);
    nodes.push(...group2.parts);
  }
  selector.children = new List().fromArray(nodes);
}
function selectsRoot(selector) {
  if (selector.type !== "Selector") return false;
  const groups = compounds(selector.children.toArray());
  return groups[groups.length - 1].parts.some(
    (node) => node.type === "PseudoClassSelector" && node.name.toLowerCase() === "scope"
  );
}
function collectParts(context, prelude, block) {
  const setsProperty = block.some(
    (node) => node.type === "Declaration" && !node.property.startsWith("--")
  );
  walk(prelude, (node) => {
    if (node.type === "AttributeSelector" && node.name.name === "data-part" && node.value) {
      const value = node.value.type === "String" ? node.value.value : node.value.name;
      if (isPagePart(value)) context.parts.add(value);
    }
    if (setsProperty && selectsRoot(node)) context.parts.add("page");
  });
}
var KEYFRAMES_NAME = /^-?[A-Za-z_][\w-]*$/;
function keyframesName(node) {
  if (node.type !== "Atrule" || !node.prelude || node.prelude.type !== "AtrulePrelude") {
    return null;
  }
  const first = node.prelude.children.first;
  const name = first?.type === "Identifier" ? first.name : first?.type === "String" ? first.value : null;
  return name !== null && KEYFRAMES_NAME.test(name) ? name : null;
}
function filterChildren(context, children, place, depth) {
  const kept = [];
  for (const node of children.toArray()) {
    switch (node.type) {
      case "Declaration":
        if (place !== "top" && checkDeclaration(context, node)) kept.push(node);
        break;
      case "Rule": {
        if (node.prelude.type !== "SelectorList") break;
        if (depth >= MAX_DEPTH) {
          report(context, "too-deep", node);
          break;
        }
        if (place === "keyframes") {
          node.block.children = new List().fromArray(
            node.block.children.toArray().filter((child) => checkDeclaration(context, child))
          );
          if (!node.block.children.isEmpty) kept.push(node);
          break;
        }
        context.rules += 1;
        if (context.rules > MAX_RULES) {
          if (context.rules === MAX_RULES + 1) report(context, "too-many-rules", node);
          break;
        }
        node.prelude.children.forEach(rescopeSelector);
        node.block.children = new List().fromArray(
          filterChildren(context, node.block.children, "rule", depth + 1)
        );
        if (node.block.children.isEmpty) break;
        collectParts(context, node.prelude, node.block.children);
        kept.push(node);
        break;
      }
      case "Atrule": {
        const name = node.name.toLowerCase();
        if (name === "keyframes") {
          if (place !== "top" || depth > 0) {
            report(context, "nested-keyframes", node);
            break;
          }
          const original = keyframesName(node);
          if (!original || !node.block) {
            report(context, "syntax-error", node, "@keyframes");
            break;
          }
          const renamed = `${context.keyframesPrefix}${original}`;
          context.keyframes.set(original, renamed);
          node.prelude = {
            type: "AtrulePrelude",
            children: new List().fromArray([{ type: "Identifier", name: renamed }])
          };
          node.block.children = new List().fromArray(
            filterChildren(context, node.block.children, "keyframes", depth + 1)
          );
          context.hoisted.push(node);
          break;
        }
        if (!GROUP_AT_RULES.has(name) || place === "keyframes") {
          report(context, "blocked-at-rule", node, `@${node.name}`);
          break;
        }
        if (depth >= MAX_DEPTH) {
          report(context, "too-deep", node);
          break;
        }
        const fetch2 = node.prelude && fetchesIn(node.prelude);
        if (fetch2) {
          report(context, fetch2.type === "Url" ? "blocked-url" : "syntax-error", fetch2);
          break;
        }
        if (!node.block) break;
        node.block.children = new List().fromArray(
          filterChildren(context, node.block.children, place, depth + 1)
        );
        if (!node.block.children.isEmpty) kept.push(node);
        break;
      }
      // Comments go: the output is ours, not a copy of the input. Anything css-tree
      // couldn't parse was reported as it parsed, and is never kept.
      default:
        break;
    }
  }
  return kept;
}
function renameAnimations(context, nodes) {
  if (context.keyframes.size === 0) return;
  for (const root of nodes) {
    walk(root, {
      visit: "Declaration",
      enter(node) {
        const property = node.property.toLowerCase();
        if (property !== "animation" && property !== "animation-name") return;
        walk(node.value, {
          visit: "Identifier",
          enter(id) {
            const renamed = context.keyframes.get(id.name);
            if (renamed) id.name = renamed;
          }
        });
      }
    });
  }
}
function sanitizeStylesheet(source, {
  layer = "linker.user",
  resolveUrl,
  scope = `[${PAGE_ROOT_ATTRIBUTE}]`,
  keyframesPrefix = KEYFRAMES_PREFIX
} = {}) {
  if (isStylesheetTooLarge(source)) {
    return {
      ...EMPTY_SANITIZED,
      issues: [
        {
          code: "too-large",
          message: `${CSS_ISSUE_CODES["too-large"]} The limit is ${MAX_STYLESHEET_BYTES / 1024} KB.`,
          line: 1,
          column: 1
        }
      ]
    };
  }
  const context = {
    issues: [],
    rules: 0,
    keyframes: /* @__PURE__ */ new Map(),
    hoisted: [],
    parts: /* @__PURE__ */ new Set(),
    resolveUrl: resolveUrl ?? null,
    keyframesPrefix
  };
  const ast = parse(source, {
    positions: true,
    parseCustomProperty: true,
    onParseError(error) {
      const at = error;
      context.issues.push({
        code: "syntax-error",
        message: `${error.message}: ${CSS_ISSUE_CODES["syntax-error"]}`,
        line: at.line ?? 1,
        column: at.column ?? 1
      });
    }
  });
  if (ast.type !== "StyleSheet") return EMPTY_SANITIZED;
  const rules = filterChildren(context, ast.children, "top", 0);
  renameAnimations(context, rules);
  const issues = context.issues.sort((a, b) => a.line - b.line || a.column - b.column);
  const parts = [...context.parts];
  if (rules.length === 0 && context.hoisted.length === 0) return { css: "", issues, parts };
  const keyframes = context.hoisted.map((node) => generate(node)).join("");
  const scoped = rules.length ? `@scope (${scope}){${rules.map((node) => generate(node)).join("")}}` : "";
  return { css: `${LAYER_ORDER}@layer ${layer}{${keyframes}${scoped}}`, issues, parts };
}

// src/fields.ts
var FIELD_TYPES = [
  "text",
  "longtext",
  "number",
  "rating",
  "image",
  "link",
  "date",
  "colour",
  "choice",
  "list"
];
var COLUMN_TYPES = [
  "text",
  "longtext",
  "number",
  "rating",
  "image",
  "link",
  "date"
];
var FILLERS = ["maker", "owner"];
var LIMITS = {
  manifestBytes: 16 * 1024,
  fields: 15,
  columns: 8,
  listRows: 20,
  options: 12,
  assets: 12,
  name: 48,
  label: 48,
  help: 160,
  text: 120,
  longtext: 600,
  url: 2048
};
var FIELD_NAME = /^[a-z][a-zA-Z0-9]{0,31}$/;
var TOKEN = /^[a-z0-9][a-z0-9-]{0,31}$/;
var HEX_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
function parseManifest(source, isOwnMedia) {
  const issues = [];
  const fail = (path, message) => issues.push({ path, message });
  if (new TextEncoder().encode(source).length > LIMITS.manifestBytes) {
    fail("", `widget.json is over ${LIMITS.manifestBytes / 1024} KB.`);
    return { manifest: null, issues };
  }
  let raw;
  try {
    raw = JSON.parse(source);
  } catch (err) {
    fail("", `widget.json isn\u2019t valid JSON: ${err.message}`);
    return { manifest: null, issues };
  }
  if (!isObject(raw)) {
    fail("", "widget.json must be an object with a name and fields.");
    return { manifest: null, issues };
  }
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) fail("name", "The widget needs a name.");
  else if (name.length > LIMITS.name) fail("name", `A name is at most ${LIMITS.name} characters.`);
  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  const fields = {};
  const rawFields = raw.fields === void 0 ? {} : raw.fields;
  if (!isObject(rawFields)) fail("fields", "\u201Cfields\u201D must be an object, by field name.");
  else {
    const entries = Object.entries(rawFields);
    if (entries.length > LIMITS.fields) {
      fail("fields", `A widget has at most ${LIMITS.fields} fields.`);
    }
    for (const [key, value] of entries.slice(0, LIMITS.fields)) {
      const field = parseField(key, value, fail);
      if (field) fields[key] = field;
    }
  }
  const assets = {};
  if (raw.assets !== void 0) {
    if (!isObject(raw.assets)) fail("assets", "\u201Cassets\u201D must be an object, by picture name.");
    else {
      const entries = Object.entries(raw.assets);
      if (entries.length > LIMITS.assets) fail("assets", `At most ${LIMITS.assets} pictures.`);
      for (const [key, url] of entries.slice(0, LIMITS.assets)) {
        if (!TOKEN.test(key)) {
          fail(`assets.${key}`, "A picture\u2019s name is lowercase letters, digits and dashes.");
        } else if (typeof url !== "string" || !isOwnMedia(url)) {
          fail(`assets.${key}`, "Pictures must be uploaded to Linker in the builder.");
        } else assets[key] = url;
      }
    }
  }
  if (issues.length) return { manifest: null, issues };
  return { manifest: { name, description, fields, assets }, issues };
}
function parseField(key, value, fail) {
  const path = `fields.${key}`;
  if (!FIELD_NAME.test(key)) {
    fail(path, "A field\u2019s name starts with a lowercase letter and has only letters and digits.");
    return null;
  }
  if (!isObject(value)) {
    fail(path, "A field is an object with a type.");
    return null;
  }
  const type = value.type;
  if (!FIELD_TYPES.includes(type)) {
    fail(`${path}.type`, `\u201Ctype\u201D is one of ${FIELD_TYPES.join(", ")}.`);
    return null;
  }
  const filledBy = value.filledBy ?? "maker";
  if (!FILLERS.includes(filledBy)) {
    fail(`${path}.filledBy`, "\u201CfilledBy\u201D is \u201Cmaker\u201D or \u201Cowner\u201D.");
    return null;
  }
  if (type === "image" && filledBy === "owner") {
    fail(`${path}.filledBy`, "Only the maker fills in pictures.");
    return null;
  }
  const field = {
    type,
    label: labelOf(value.label, key, path, fail),
    help: typeof value.help === "string" ? value.help.trim().slice(0, LIMITS.help) : "",
    required: value.required === true,
    filledBy
  };
  if (!shape(field, value, path, fail)) return null;
  return field;
}
function shape(field, value, path, fail) {
  switch (field.type) {
    case "rating": {
      const max = value.max ?? 5;
      if (typeof max !== "number" || !Number.isInteger(max) || max < 1 || max > 100) {
        fail(`${path}.max`, "A rating\u2019s \u201Cmax\u201D is a whole number from 1 to 100.");
        return false;
      }
      field.max = max;
      return true;
    }
    case "number": {
      for (const end of ["min", "max"]) {
        if (value[end] === void 0) continue;
        if (typeof value[end] !== "number" || !Number.isFinite(value[end])) {
          fail(`${path}.${end}`, `\u201C${end}\u201D is a number.`);
          return false;
        }
        field[end] = value[end];
      }
      return true;
    }
    case "colour": {
      if (value.default === void 0) return true;
      if (typeof value.default !== "string" || !HEX_COLOUR.test(value.default)) {
        fail(`${path}.default`, "A colour\u2019s default is a hex colour, like #e4572e.");
        return false;
      }
      field.default = value.default;
      return true;
    }
    case "choice": {
      const options = value.options;
      if (!Array.isArray(options) || options.length < 2 || options.length > LIMITS.options || !options.every((option) => typeof option === "string" && TOKEN.test(option)) || new Set(options).size !== options.length) {
        fail(
          `${path}.options`,
          `A choice has 2 to ${LIMITS.options} different options, each lowercase letters, digits and dashes.`
        );
        return false;
      }
      field.options = options;
      if (value.default !== void 0) {
        if (!options.includes(value.default)) {
          fail(`${path}.default`, "A choice\u2019s default is one of its options.");
          return false;
        }
        field.default = value.default;
      }
      return true;
    }
    case "list": {
      const raw = value.columns;
      if (!isObject(raw) || Object.keys(raw).length === 0) {
        fail(`${path}.columns`, "A list needs \u201Ccolumns\u201D: the fields each row has.");
        return false;
      }
      const entries = Object.entries(raw);
      if (entries.length > LIMITS.columns) {
        fail(`${path}.columns`, `A list has at most ${LIMITS.columns} columns.`);
        return false;
      }
      const columns = {};
      for (const [key, column] of entries) {
        const at = `${path}.columns.${key}`;
        if (!FIELD_NAME.test(key)) {
          fail(
            at,
            "A column\u2019s name starts with a lowercase letter and has only letters and digits."
          );
          return false;
        }
        if (!isObject(column) || !COLUMN_TYPES.includes(column.type)) {
          fail(`${at}.type`, `A column\u2019s type is one of ${COLUMN_TYPES.join(", ")}.`);
          return false;
        }
        const parsed = {
          type: column.type,
          label: labelOf(column.label, key, at, fail),
          required: column.required === true
        };
        if (!shape(parsed, column, at, fail)) return false;
        columns[key] = parsed;
      }
      field.columns = columns;
      const maxRows = value.maxRows ?? LIMITS.listRows;
      if (typeof maxRows !== "number" || !Number.isInteger(maxRows) || maxRows < 1 || maxRows > LIMITS.listRows) {
        fail(`${path}.maxRows`, `\u201CmaxRows\u201D is a whole number from 1 to ${LIMITS.listRows}.`);
        return false;
      }
      field.maxRows = maxRows;
      return true;
    }
    default:
      return true;
  }
}
function labelOf(value, key, path, fail) {
  if (value === void 0) return key;
  if (typeof value !== "string" || !value.trim()) {
    fail(`${path}.label`, "A label is some text.");
    return key;
  }
  return value.trim().slice(0, LIMITS.label);
}
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/template.ts
import { Parser } from "htmlparser2";
var HTML_LIMITS = { bytes: 20 * 1024, elements: 400, depth: 32 };
var HTML_ELEMENTS = {
  div: [],
  span: [],
  p: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  strong: [],
  em: [],
  b: [],
  i: [],
  u: [],
  s: [],
  small: [],
  mark: [],
  sub: [],
  sup: [],
  abbr: [],
  code: [],
  kbd: [],
  pre: [],
  del: [],
  ins: [],
  q: [],
  cite: [],
  br: [],
  hr: [],
  ul: [],
  ol: ["start", "reversed"],
  li: [],
  dl: [],
  dt: [],
  dd: [],
  figure: [],
  figcaption: [],
  blockquote: [],
  section: [],
  article: [],
  header: [],
  footer: [],
  aside: [],
  details: ["open"],
  summary: [],
  time: ["datetime"],
  a: ["href"],
  img: ["src", "alt", "width", "height"]
};
var GLOBAL_ATTRIBUTES = ["class", "title", "aria-label", "aria-hidden", "lang", "dir", "style"];
var SVG_ELEMENTS = {
  svg: "svg",
  g: "g",
  path: "path",
  circle: "circle",
  ellipse: "ellipse",
  rect: "rect",
  line: "line",
  polyline: "polyline",
  polygon: "polygon",
  text: "text",
  tspan: "tspan",
  defs: "defs",
  lineargradient: "linearGradient",
  radialgradient: "radialGradient",
  stop: "stop",
  clippath: "clipPath",
  mask: "mask",
  title: "title",
  desc: "desc"
};
var SVG_ID_ELEMENTS = /* @__PURE__ */ new Set(["lineargradient", "radialgradient", "clippath", "mask"]);
var SVG_ATTRIBUTES = Object.fromEntries(
  [
    "viewBox",
    "width",
    "height",
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "fx",
    "fy",
    "d",
    "points",
    "pathLength",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-miterlimit",
    "opacity",
    "fill-opacity",
    "stroke-opacity",
    "fill-rule",
    "clip-rule",
    "clip-path",
    "mask",
    "transform",
    "offset",
    "stop-color",
    "stop-opacity",
    "gradientUnits",
    "gradientTransform",
    "spreadMethod",
    "preserveAspectRatio",
    "text-anchor",
    "dominant-baseline",
    "font-size",
    "font-weight",
    "letter-spacing",
    "dx",
    "dy",
    "role",
    "focusable",
    "id"
  ].map((name) => [name.toLowerCase(), name])
);
var SVG_REF_ATTRIBUTES = /* @__PURE__ */ new Set(["fill", "stroke", "clip-path", "mask"]);
var PLAIN_VALUE = /^[\w\s.,:%#+\-/]*$/;
var SVG_TRANSFORM = /^(?:(?:translate|scale|rotate|skewX|skewY|matrix)\([\d\s.,+-]*\)\s*)+$/;
var SVG_TRANSFORM_ATTRIBUTES = /* @__PURE__ */ new Set(["transform", "gradienttransform"]);
var TEXT_TYPES = /* @__PURE__ */ new Set(["text", "longtext", "number", "rating", "date", "choice"]);
var STYLE_SLOT_TYPES = /* @__PURE__ */ new Set(["number", "rating", "colour"]);
var SLOT_TAG = /\{\{\s*([^{}]*?)\s*\}\}/g;
var STYLE_DECLARATION = /^(--[a-z][a-z0-9-]{0,31})\s*:\s*(\{\{\s*[a-zA-Z][a-zA-Z0-9]*\s*\}\}|-?\d+(?:\.\d+)?(?:%|px|rem|em|deg|s|ms)?|#[0-9a-fA-F]{3,8})$/;
function compileTemplate(html, fields, assets) {
  const issues = [];
  if (new TextEncoder().encode(html).length > HTML_LIMITS.bytes) {
    issues.push({ line: 1, message: `widget.html is over ${HTML_LIMITS.bytes / 1024} KB.` });
    return { nodes: [], ids: [], issues };
  }
  const lineStarts = [0];
  for (let i = 0; i < html.length; i++) if (html[i] === "\n") lineStarts.push(i + 1);
  let parser;
  const lineAt = (index) => {
    let line = 1;
    while (line < lineStarts.length && lineStarts[line] <= index) line++;
    return line;
  };
  const here = () => lineAt(parser.startIndex);
  const fail = (message, line = here()) => {
    issues.push({ line, message });
  };
  const root = { kind: "root", tag: "", children: [], svg: false, line: 1 };
  const stack = [root];
  const top = () => stack[stack.length - 1];
  const target = (frame) => frame.other ?? frame.children;
  const append = (node) => {
    const frame = top();
    if (frame.kind !== "dropped") target(frame).push(node);
  };
  const inDropped = () => stack.some((frame) => frame.kind === "dropped");
  const currentList = () => [...stack].reverse().find((frame) => frame.kind === "each")?.list;
  const ids = /* @__PURE__ */ new Set();
  const refs = [];
  let elements = 0;
  const resolve = (name) => {
    const list = currentList();
    const column = list ? fields[list]?.columns?.[name] : void 0;
    if (column) return { name, scope: "row", type: column.type };
    const field = fields[name];
    if (field) return { name, scope: "root", type: field.type };
    fail(
      FIELD_NAME.test(name) ? `{{${name}}} names no field. Add it to widget.json, or check the spelling.` : `{{${name}}} isn\u2019t a slot. A slot is a field\u2019s name, like {{score}}.`
    );
    return null;
  };
  const onText = (text3) => {
    if (inDropped()) return;
    let last = 0;
    for (const match of text3.matchAll(SLOT_TAG)) {
      if (match.index > last) append({ k: "text", text: text3.slice(last, match.index) });
      last = match.index + match[0].length;
      tag(match[1]);
    }
    const rest = text3.slice(last);
    if (rest.includes("{{") || rest.includes("}}")) {
      fail("A {{ or }} here isn\u2019t a whole slot. Write slots as {{name}}.");
    }
    if (rest) append({ k: "text", text: rest });
  };
  const tag = (inner) => {
    const [word, name, extra] = inner.split(/\s+/);
    if (word === "#if" || word === "#each") {
      const opened = `{{${inner}}}`;
      const frame = {
        kind: word === "#if" ? "if" : "each",
        tag: word,
        children: [],
        svg: top().svg,
        line: here(),
        opened
      };
      if (!name || extra) fail(`Write {{${word} name}}, with one field\u2019s name.`);
      else {
        const slot = resolve(name);
        if (slot && word === "#each" && (slot.type !== "list" || slot.scope !== "root")) {
          fail(`{{#each ${name}}} needs a list field; ${name} is ${slot.type}.`);
        } else if (slot && word === "#each" && currentList()) {
          fail("A list can\u2019t be drawn inside another list.");
        } else {
          frame.slot = slot;
          if (slot && word === "#each") frame.list = name;
        }
      }
      stack.push(frame);
      return;
    }
    if (word === "else") {
      const frame = top();
      if (frame.kind !== "if" || frame.other) return fail("{{else}} belongs inside {{#if}}.");
      frame.other = [];
      return;
    }
    if (word === "/if" || word === "/each") {
      const frame = top();
      const kind = word === "/if" ? "if" : "each";
      if (frame.kind !== kind) {
        return fail(
          frame.kind === "el" ? `{{${word}}} comes before </${frame.tag}>: close blocks inside the element they opened in.` : `{{${word}}} has no {{#${kind}}} to close.`
        );
      }
      stack.pop();
      const slot = frame.slot;
      if (!slot) return;
      append(
        kind === "if" ? { k: "if", slot, then: frame.children, else: frame.other ?? [] } : { k: "each", slot, children: frame.children }
      );
      return;
    }
    if (inner.startsWith("asset:")) {
      return fail('A picture ({{asset:\u2026}}) goes in an <img src="\u2026">, not in text.');
    }
    if (!name && FIELD_NAME.test(word ?? "")) {
      const slot = resolve(word);
      if (!slot) return;
      if (!TEXT_TYPES.has(slot.type)) {
        return fail(
          slot.type === "link" ? `{{${word}}} is a link: put it in <a href="{{${word}}}">.` : slot.type === "image" ? `{{${word}}} is a picture: put it in <img src="{{${word}}}" alt="\u2026">.` : slot.type === "colour" ? `{{${word}}} is a colour: use it in CSS as var(--${word}).` : `{{${word}}} is a list: draw it with {{#each ${word}}}.`
        );
      }
      append({ k: "slot", slot });
      return;
    }
    fail(`{{${inner}}} isn\u2019t something a widget understands.`);
  };
  parser = new Parser(
    {
      onopentag(rawName, attribs) {
        const line = here();
        const name = rawName.toLowerCase();
        const parent = top();
        const svg = parent.svg || name === "svg";
        if (inDropped()) {
          stack.push({ kind: "dropped", tag: name, children: [], svg, line });
          return;
        }
        const refused = refusal(name, svg);
        if (refused) {
          fail(refused, line);
          stack.push({ kind: "dropped", tag: name, children: [], svg, line });
          return;
        }
        elements += 1;
        if (elements === HTML_LIMITS.elements + 1) {
          fail(`A widget has at most ${HTML_LIMITS.elements} elements.`, line);
        }
        if (stack.length > HTML_LIMITS.depth) {
          fail(`Elements nest at most ${HTML_LIMITS.depth} deep.`, line);
        }
        const tag2 = svg ? SVG_ELEMENTS[name] : name;
        const attrs = readAttributes(name, svg, attribs, line);
        const element = { k: "el", tag: tag2, attrs, children: [] };
        append(element);
        stack.push({ kind: "el", tag: name, children: element.children, svg, line });
      },
      ontext: onText,
      onclosetag(rawName) {
        const name = rawName.toLowerCase();
        while (top().kind === "if" || top().kind === "each") {
          const frame = stack.pop();
          fail(`${frame.opened} isn\u2019t closed before </${name}>.`, frame.line);
        }
        if (stack.length > 1 && top().tag === name) stack.pop();
      },
      onprocessinginstruction(name) {
        if (name.toLowerCase().startsWith("!doctype"))
          fail("A widget is a piece of a page: leave out <!doctype>.");
      }
    },
    { lowerCaseAttributeNames: false, decodeEntities: true, recognizeSelfClosing: true }
  );
  function readAttributes(element, svg, attribs, line) {
    const attrs = [];
    const allowed2 = svg ? null : /* @__PURE__ */ new Set([...GLOBAL_ATTRIBUTES, ...HTML_ELEMENTS[element] ?? []]);
    for (const [rawName, value] of Object.entries(attribs)) {
      const lower = rawName.toLowerCase();
      if (lower.startsWith("on")) {
        fail(
          `${rawName}="\u2026" runs code, and widgets can\u2019t run code. Use CSS (:hover, :focus) or <details>.`,
          line
        );
        continue;
      }
      if (svg && (lower === "xmlns" || lower.startsWith("xmlns:"))) continue;
      const known = svg ? SVG_ATTRIBUTES[lower] ?? (GLOBAL_ATTRIBUTES.includes(lower) ? lower : null) : allowed2.has(lower) ? lower : null;
      if (!known) {
        fail(
          lower === "href" || lower === "xlink:href" ? "Only a link (<a>) has an href, and SVG can\u2019t point at anything outside itself." : `<${element}> can\u2019t have \u201C${rawName}\u201D.`,
          line
        );
        continue;
      }
      const attr = readAttribute(element, svg, known, value, line);
      if (attr) attrs.push(attr);
    }
    if (element === "img" && !attrs.some((attr) => attr.name === "alt")) {
      fail('Every <img> needs alt="\u2026", saying what it shows (alt="" for decoration).', line);
    }
    if (element === "img" && !attrs.some((attr) => attr.name === "src")) {
      fail('An <img> needs src="{{asset:name}}" or an image field.', line);
    }
    return attrs;
  }
  function readAttribute(element, svg, name, value, line) {
    const parts = splitParts(value);
    if (!parts) {
      fail(`${name}="${value}": a {{ or }} that isn\u2019t a whole slot.`, line);
      return null;
    }
    const slots = parts.filter((part) => !("text" in part));
    const only = parts.length === 1 ? parts[0] : null;
    if (name === "href") {
      if (only && "slot" in only) {
        const slot = resolve(only.slot.name);
        if (!slot) return null;
        if (slot.type !== "link") {
          fail(`href="{{${slot.name}}}" needs a link field; ${slot.name} is ${slot.type}.`, line);
          return null;
        }
        return { name, kind: "href", parts: [{ slot }] };
      }
      if (slots.length) {
        fail(
          'An href is one link field on its own, like href="{{website}}", or a fixed address.',
          line
        );
        return null;
      }
      const url = value.trim();
      if (!isWebUrl(url)) {
        fail(`href="${value}": a link goes to a web address starting with https://.`, line);
        return null;
      }
      if (isAdultSite(url)) {
        fail("Widgets can\u2019t link to sites for adults.", line);
        return null;
      }
      return { name, kind: "href", parts: [{ text: url }] };
    }
    if (name === "src") {
      if (only && "asset" in only) {
        if (!assets[only.asset]) {
          fail(
            `{{asset:${only.asset}}}: there\u2019s no picture called \u201C${only.asset}\u201D. Upload it in Pictures.`,
            line
          );
          return null;
        }
        return { name, kind: "src", parts: [only] };
      }
      if (only && "slot" in only) {
        const slot = resolve(only.slot.name);
        if (!slot) return null;
        if (slot.type !== "image") {
          fail(`src="{{${slot.name}}}" needs an image field; ${slot.name} is ${slot.type}.`, line);
          return null;
        }
        return { name, kind: "src", parts: [{ slot }] };
      }
      fail(
        'A picture comes from Linker: src="{{asset:name}}" for one you uploaded, or an image field. Nothing loads from other sites.',
        line
      );
      return null;
    }
    if (name === "style") {
      const declarations = value.split(";").map((declaration) => declaration.trim()).filter(Boolean);
      const out = [];
      for (const declaration of declarations) {
        const match = STYLE_DECLARATION.exec(declaration);
        if (!match) {
          fail(
            `style="${value}": a style attribute only sets variables, like style="--score: {{score}}". Everything else goes in widget.css.`,
            line
          );
          return null;
        }
        const [, property, raw] = match;
        const slotMatch = /^\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}$/.exec(raw);
        out.push({ text: `${out.length ? ";" : ""}${property}:` });
        if (slotMatch) {
          const slot = resolve(slotMatch[1]);
          if (!slot) return null;
          if (!STYLE_SLOT_TYPES.has(slot.type)) {
            fail(
              `style variables take numbers, ratings and colours; ${slot.name} is ${slot.type}.`,
              line
            );
            return null;
          }
          out.push({ slot });
        } else out.push({ text: raw });
      }
      return { name, kind: "style", parts: out };
    }
    if (name === "class") {
      for (const part of parts) {
        if ("asset" in part) {
          fail("A picture can\u2019t be a class.", line);
          return null;
        }
        if ("text" in part && !/^[\w\s-]*$/.test(part.text)) {
          fail(`class="${value}": class names are letters, digits, dashes and underscores.`, line);
          return null;
        }
      }
      const out = [];
      for (const part of parts) {
        if ("slot" in part) {
          const slot = resolve(part.slot.name);
          if (!slot) return null;
          if (slot.type !== "choice") {
            fail(`Only a choice field can be a class; ${slot.name} is ${slot.type}.`, line);
            return null;
          }
          out.push({ slot });
        } else out.push(part);
      }
      return { name, kind: "class", parts: out };
    }
    if (name === "alt" || name === "title" || name === "aria-label") {
      const out = [];
      for (const part of parts) {
        if ("asset" in part) {
          fail(`A picture can\u2019t go in ${name}.`, line);
          return null;
        }
        if ("slot" in part) {
          const slot = resolve(part.slot.name);
          if (!slot) return null;
          if (!TEXT_TYPES.has(slot.type)) {
            fail(`${name} takes text; ${slot.name} is ${slot.type}.`, line);
            return null;
          }
          out.push({ slot });
        } else out.push(part);
      }
      return { name, kind: "text", parts: out };
    }
    if (name === "datetime") {
      if (only && "slot" in only) {
        const slot = resolve(only.slot.name);
        if (!slot) return null;
        if (slot.type !== "date") {
          fail(`datetime takes a date field; ${slot.name} is ${slot.type}.`, line);
          return null;
        }
        return { name, kind: "datetime", parts: [{ slot }] };
      }
    }
    if (slots.length) {
      fail(`${name}="${value}" can\u2019t hold a slot.`, line);
      return null;
    }
    const transform = svg && SVG_TRANSFORM_ATTRIBUTES.has(name.toLowerCase()) && SVG_TRANSFORM.test(value.trim());
    if (value.length > 2e3 || !transform && !PLAIN_VALUE.test(value.replace(/url\(#[\w-]+\)/g, ""))) {
      fail(`${name}="${value}" has characters a widget doesn\u2019t allow there.`, line);
      return null;
    }
    if (svg && name === "id") {
      if (!SVG_ID_ELEMENTS.has(element) || !TOKEN.test(value)) {
        fail(
          "Only an SVG gradient, clipPath or mask has an id, in lowercase letters, digits and dashes. Style with classes.",
          line
        );
        return null;
      }
      ids.add(value);
      return { name, kind: "id", parts: [{ text: value }] };
    }
    if (/url\(/i.test(value)) {
      const target2 = /^url\(#([\w-]+)\)$/.exec(value.trim());
      if (!svg || !SVG_REF_ATTRIBUTES.has(name.toLowerCase()) || !target2) {
        fail(
          `${name}="${value}": url() may only point at the widget\u2019s own gradient, like url(#glow).`,
          line
        );
        return null;
      }
      refs.push({ id: target2[1], line });
      return { name, kind: "ref", parts: [{ text: target2[1] }] };
    }
    return { name, kind: "literal", parts: [{ text: value }] };
  }
  parser.write(html);
  parser.end();
  for (const frame of stack.slice(1).reverse()) {
    if (frame.kind === "if" || frame.kind === "each") {
      fail(`${frame.opened} is never closed.`, frame.line);
    }
  }
  for (const ref of refs) {
    if (!ids.has(ref.id))
      issues.push({ line: ref.line, message: `url(#${ref.id}) points at no id.` });
  }
  issues.sort((a, b) => a.line - b.line);
  return { nodes: root.children, ids: [...ids], issues };
}
function refusal(name, svg) {
  if (svg) {
    if (SVG_ELEMENTS[name]) return null;
    if (name === "script") return "<script> runs code, and widgets can\u2019t run code.";
    if (name === "foreignobject") return "<foreignObject> isn\u2019t allowed in a widget\u2019s SVG.";
    if (name === "use" || name === "image")
      return `<${name}> loads something else into the SVG, which widgets can\u2019t.`;
    if (name.startsWith("animate") || name === "set")
      return `<${name}>: animate SVG with CSS instead.`;
    return `<${name}> isn\u2019t allowed in a widget\u2019s SVG.`;
  }
  if (HTML_ELEMENTS[name] || name === "svg") return null;
  switch (name) {
    case "script":
    case "noscript":
      return "<script> runs code, and widgets can\u2019t run code.";
    case "style":
    case "link":
      return `<${name}>: styles go in widget.css.`;
    case "form":
    case "input":
    case "button":
    case "select":
    case "textarea":
    case "option":
    case "label":
    case "fieldset":
      return `<${name}>: widgets can\u2019t collect information, so forms and inputs aren\u2019t allowed. A link (<a>) can go to your own form.`;
    case "iframe":
    case "frame":
    case "frameset":
    case "object":
    case "embed":
    case "portal":
      return `<${name}> would load another page inside yours, which widgets can\u2019t.`;
    case "video":
    case "audio":
    case "source":
    case "track":
    case "picture":
    case "canvas":
      return `<${name}> isn\u2019t allowed in a widget yet: use <img> and CSS.`;
    case "h1":
      return "<h1> is the page\u2019s own name. Use <h2> to <h6>.";
    case "meta":
    case "base":
    case "head":
    case "html":
    case "body":
    case "title":
      return `<${name}>: a widget is a piece of a page, not a whole document.`;
    case "template":
    case "slot":
    case "dialog":
      return `<${name}> isn\u2019t allowed in a widget.`;
    default:
      return `<${name}> isn\u2019t allowed in a widget.`;
  }
}
function splitParts(value) {
  const parts = [];
  let last = 0;
  for (const match of value.matchAll(SLOT_TAG)) {
    if (match.index > last) parts.push({ text: value.slice(last, match.index) });
    last = match.index + match[0].length;
    const inner = match[1].trim();
    if (inner.startsWith("asset:")) {
      const asset = inner.slice("asset:".length).trim();
      if (!TOKEN.test(asset)) return null;
      parts.push({ asset });
    } else if (FIELD_NAME.test(inner)) {
      parts.push({ slot: { name: inner, scope: "root", type: "text" } });
    } else return null;
  }
  const rest = value.slice(last);
  if (rest.includes("{{") || rest.includes("}}")) return null;
  if (rest) parts.push({ text: rest });
  return parts;
}

// src/check.ts
function checkWidget(source, { id, isOwnMedia }) {
  const issues = [];
  const parsed = parseManifest(source.manifest, isOwnMedia);
  for (const issue of parsed.issues) {
    issues.push({
      file: "widget.json",
      line: lineOfKey(source.manifest, issue.path),
      message: issue.path ? `${issue.path}: ${issue.message}` : issue.message
    });
  }
  const manifest = parsed.manifest ?? {
    name: "",
    description: "",
    fields: {},
    assets: {}
  };
  const template = compileTemplate(source.html, manifest.fields, manifest.assets);
  if (parsed.manifest) {
    for (const issue of template.issues) issues.push({ file: "widget.html", ...issue });
  }
  const root = rootSelector(id);
  const sanitized = sanitizeStylesheet(source.css, {
    layer: "linker.widget",
    scope: root,
    keyframesPrefix: `linker-w${hash(id)}-`,
    // `url(asset:logo)` is one of the widget's own pictures; nothing else is.
    resolveUrl: (url) => {
      const asset = /^asset:([a-z0-9-]+)$/.exec(url.trim());
      const address = asset ? manifest.assets[asset[1]] : void 0;
      return address && isOwnMedia(address) ? address : null;
    }
  });
  for (const issue of sanitized.issues) {
    issues.push({ file: "widget.css", line: issue.line, message: issue.message });
  }
  if (issues.length || !parsed.manifest) return { widget: null, issues };
  return {
    widget: { manifest, nodes: template.nodes, css: sanitized.css, root: id },
    issues
  };
}
function rootSelector(id) {
  return `[${WIDGET_ROOT_ATTRIBUTE}="${id.replace(/[^\w-]/g, "")}"]`;
}
function lineOfKey(json2, path) {
  const key = path.split(".").filter(Boolean).at(-1);
  if (!key) return 1;
  const at = json2.indexOf(`"${key}"`);
  return at < 0 ? 1 : json2.slice(0, at).split("\n").length;
}
function hash(id) {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = (h << 5) + h + id.charCodeAt(i) >>> 0;
  return h.toString(36);
}

// ../shared/src/models/public-host.ts
function isPublicHostname(hostname) {
  const host = hostname.toLowerCase();
  return !(host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("["));
}

// src/feed.ts
var FEED_FRESH_MS = 10 * 6e4;
var FEED_MAX_BYTES = 32 * 1024;
var SLOT = /\{([^{}]*)\}/g;
function validateHookUrl(url) {
  let parsed;
  try {
    const named = url.replaceAll("{page}", "page");
    parsed = new URL(named.replace(SLOT, "a"));
    if (parsed.origin !== new URL(named.replace(SLOT, "b")).origin) {
      return "Put the {\u2026} parts after the server\u2019s name, not in it.";
    }
  } catch {
    return "Enter a full address, starting with https://.";
  }
  if (parsed.protocol !== "https:") return "The address must start with https://.";
  if (parsed.username || parsed.password)
    return "Leave the user name and password out of the address.";
  if (!isPublicHostname(parsed.hostname)) {
    return "Use a public web address, not an IP address or a local name.";
  }
  if (url.length > 512) return "At most 512 characters.";
  return null;
}
function feedFields(template) {
  const names = [...template.matchAll(SLOT)].map(([, name]) => name);
  return [...new Set(names)].filter((name) => name !== "page");
}
function validateFeedUrl(template, fields) {
  const problem = validateHookUrl(template);
  if (problem) return problem;
  for (const name of feedFields(template)) {
    const field = Object.hasOwn(fields, name) ? fields[name] : null;
    if (field?.filledBy !== "owner") {
      return `{${name}} isn\u2019t a field the page\u2019s owner fills in.`;
    }
    if (field.type === "list") return `{${name}} is a list, which can\u2019t go in an address.`;
  }
  return null;
}

// src/community.ts
var COMMUNITY_FOLDER = "widgets";
var COMMUNITY_FILE = "gallery.json";
var MAX_AUTHOR = 48;
var COMMUNITY_NAME = /^[a-z0-9][a-z0-9-]{1,39}$/;
function readCommunityEntry(text3, fields) {
  let raw;
  try {
    raw = JSON.parse(text3 ?? "");
  } catch {
    return { entry: null, issues: ["It has to be there, as JSON, with an \u201Cauthor\u201D."] };
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { entry: null, issues: ["It has to be an object with an \u201Cauthor\u201D."] };
  }
  const issues = [];
  const { author, liveData, ...others } = raw;
  for (const key of Object.keys(others)) {
    issues.push(`\u201C${key}\u201D isn\u2019t known: only \u201Cauthor\u201D and \u201CliveData\u201D are.`);
  }
  const name = typeof author === "string" ? author.trim() : "";
  if (!name || name.length > MAX_AUTHOR) {
    issues.push(`\u201Cauthor\u201D is the name the gallery shows: 1 to ${MAX_AUTHOR} characters.`);
  }
  if (liveData !== void 0) {
    const problem = typeof liveData === "string" ? validateFeedUrl(liveData, fields) : "It is an address.";
    if (problem) issues.push(`\u201CliveData\u201D: ${problem}`);
  } else {
    const unfilled = Object.entries(fields).find(
      ([, field]) => field.filledBy === "maker" && field.required
    );
    if (unfilled) {
      issues.push(
        `Nobody fills in the required field \u201C${unfilled[0]}\u201D: let the page\u2019s owner ("filledBy": "owner"), or set \u201CliveData\u201D.`
      );
    }
  }
  return issues.length ? { entry: null, issues } : { entry: { author: name, liveData: liveData ?? null }, issues };
}

// src/folder.ts
var FOLDER_FILES = {
  manifest: "widget.json",
  html: "widget.html",
  css: "widget.css"
};
var FOLDER_FILE_BYTES = 256 * 1024;
var FOLDER_PICTURE_BYTES = 768 * 1024;
var PICTURE_EXTENSIONS = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif"
};
var PATH = /^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[\w./-]{1,200}$/;
function isFolderPicture(path) {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return PATH.test(path) && extension in PICTURE_EXTENSIONS;
}
function folderPictures(manifestText) {
  const pictures = {};
  const issues = [];
  const assets = assetsOf(manifestText);
  for (const [name, value] of Object.entries(assets)) {
    if (typeof value !== "string" || /^https?:/i.test(value)) continue;
    if (isFolderPicture(value)) pictures[name] = value;
    else {
      issues.push({
        file: "widget.json",
        line: 1,
        message: `assets.${name}: \u201C${value}\u201D isn\u2019t a PNG, JPEG, WebP or GIF in this folder.`
      });
    }
  }
  return { pictures, issues };
}
function withPictureAddresses(manifestText, addresses) {
  if (!Object.keys(addresses).length) return manifestText;
  const manifest = JSON.parse(manifestText);
  manifest.assets = { ...assetsOf(manifestText), ...addresses };
  return `${JSON.stringify(manifest, null, "	")}
`;
}
function pictureType(bytes) {
  const starts = (...signature) => signature.every((byte, at) => bytes[at] === byte);
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if (starts(255, 216, 255)) return "image/jpeg";
  if (starts(71, 73, 70, 56)) return "image/gif";
  const riff = starts(82, 73, 70, 70);
  const webp = [87, 69, 66, 80].every((byte, at) => bytes[8 + at] === byte);
  return riff && webp ? "image/webp" : null;
}
function assetsOf(manifestText) {
  try {
    const manifest = JSON.parse(manifestText);
    const assets = manifest?.assets;
    return assets && typeof assets === "object" && !Array.isArray(assets) ? assets : {};
  } catch {
    return {};
  }
}

// ../shared/src/models/pieces.ts
var MOBILE_BREAKPOINT = "40rem";
var BUTTON = ':is([data-part="link"], [data-part="social"])';
var BUTTON_ACTIVE = `${BUTTON}:is(:hover, :focus-visible, [data-demo])`;
var BASE_CSS = `/* Linker's page: the structure every look starts from. */
:scope {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background-color: var(--linker-bg);
  background-image: var(--linker-bg-image);
  background-size: cover;
  background-position: center;
  color: var(--linker-text);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}

/* A phone gets the crop framed for a phone. */
@media (max-width: ${MOBILE_BREAKPOINT}) {
  :scope {
    background-image: var(--linker-bg-image-mobile);
  }
}

/* The dim that keeps text legible over a photo. */
[data-part="scrim"] {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--linker-bg);
  opacity: var(--linker-bg-dim);
}

[data-part="content"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 2rem 1.5rem;
  text-align: center;
}

[data-part="avatar"] {
  display: block;
  width: 4rem;
  height: 4rem;
  border-radius: 9999px;
  object-fit: cover;
  box-shadow: var(--linker-shadow);
}

/* No picture: the initials, on the button surface. */
[data-part="avatar"]:not(img) {
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--linker-button-text);
  background: var(--linker-button-surface);
  backdrop-filter: var(--linker-blur);
}

[data-part="identity"] {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  max-width: 100%;
}

[data-part="name"] {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

[data-part="description"] {
  margin: 0;
  max-width: 28ch;
  font-size: 0.875rem;
  opacity: 0.85;
  white-space: pre-line;
  text-wrap: pretty;
}

:is([data-part="links"], [data-part="socials"]) {
  display: flex;
  width: 100%;
  max-width: 20rem;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}

[data-part="section"] {
  display: flex;
  justify-content: center;
  margin-top: 0.5rem;
}

[data-part="section"]:first-child {
  margin-top: 0;
}

[data-part="section-title"] {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  overflow-wrap: anywhere;
}

/* The icon row: the same buttons, in a row, cut down to their icon. */
[data-part="socials"] {
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: center;
}

/* Every style has the same border, transparent where it draws none, so
   switching styles never changes a button's size. */
${BUTTON} {
  position: relative;
  display: block;
  border: 2px solid transparent;
  padding: calc(0.625rem - 2px) calc(2.75rem - 2px);
  font-size: 0.875rem;
  font-weight: 500;
  color: inherit;
  text-decoration: none;
  border-radius: var(--linker-radius);
  box-shadow: var(--linker-button-shadow);
  overflow-wrap: anywhere;
  backdrop-filter: var(--linker-blur);
  transition: transform 180ms ease, box-shadow 180ms ease, background-color 180ms ease, border-color 180ms ease, color 180ms ease;
}

${BUTTON_ACTIVE} {
  transform: var(--linker-hover-transform);
  box-shadow: var(--linker-hover-shadow);
}

${BUTTON}:focus-visible {
  outline: 2px solid var(--linker-text);
  outline-offset: 2px;
}

/* Out of the flow, so a long name wraps against the padding, not around it. */
[data-part="icon"] {
  position: absolute;
  top: 50%;
  left: calc(0.875rem - 2px);
  display: flex;
  transform: translateY(-50%);
  opacity: 0.85;
}

/* A link with a picture: the picture fills the top, the label sits under it. */
[data-part="link"]:has(> [data-part="thumb"]) {
  padding: 0;
  overflow: hidden;
}

[data-part="thumb"] {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

[data-part="caption"] {
  position: relative;
  display: block;
  padding: calc(0.625rem - 2px) calc(2.75rem - 2px);
}

[data-part="social"] {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
}

@media (prefers-reduced-motion: reduce) {
  ${BUTTON} {
    transition: none;
  }

  ${BUTTON_ACTIVE} {
    transform: none;
  }
}
`;
var BLOCKS_CSS = `/* Grids and carousels. */
:is([data-part="grid"], [data-part="carousel"]) {
  width: 100%;
  max-width: 20rem;
  margin: 0.5rem 0 0;
}

[data-part="grid"] {
  container-type: inline-size;
}

[data-part="tiles"] {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: calc((100cqi - 1.5rem) / 4);
  grid-auto-flow: row;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

[data-part="tile"] {
  display: flex;
  min-width: 0;
}

[data-part="tile"][data-w="2"] { grid-column: span 2; }
[data-part="tile"][data-w="3"] { grid-column: span 3; }
[data-part="tile"][data-w="4"] { grid-column: span 4; }
[data-part="tile"][data-h="2"] { grid-row: span 2; }
[data-part="tile"][data-h="3"] { grid-row: span 3; }
[data-part="tile"][data-h="4"] { grid-row: span 4; }

/* A tile is a button filling its cells: the icon at the top, the name at the foot. */
[data-part="tile"] > [data-part="link"] {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.375rem;
  width: 100%;
  min-width: 0;
  padding: calc(0.75rem - 2px);
  overflow: hidden;
  text-align: start;
  line-height: 1.25;
}

[data-part="tile"] [data-part="icon"] {
  position: static;
  transform: none;
}

[data-part="tile"] [data-part="caption"],
[data-part="card"] [data-part="caption"] {
  display: -webkit-box;
  max-width: 100%;
  padding: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* One row high and wider than a cell: the icon beside the name. */
[data-part="tile"][data-h="1"]:not([data-w="1"]) > [data-part="link"] {
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
}

/* One cell wide: only the icon, in the middle. The name is still there for a screen reader. */
[data-part="tile"][data-w="1"] > [data-part="link"] {
  justify-content: center;
  align-items: center;
  padding: 0;
}

[data-part="tile"][data-w="1"] [data-part="caption"] {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* A tile with a picture: the picture fills it, the name sits on a shade at the foot. */
[data-part="tile"] [data-part="thumb"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  aspect-ratio: auto;
}

[data-part="tile"] > [data-part="link"]:has(> [data-part="thumb"]) {
  justify-content: flex-end;
}

[data-part="tile"] > [data-part="link"]:has(> [data-part="thumb"]) [data-part="caption"] {
  position: relative;
  display: block;
  align-self: stretch;
  max-width: none;
  padding: 1.25rem calc(0.75rem - 2px) calc(0.625rem - 2px);
  color: #fff;
  background: linear-gradient(transparent, rgb(0 0 0 / 0.65));
}

[data-part="tile"] > [data-part="link"]:has(> [data-part="thumb"]) [data-part="icon"] {
  display: none;
}

/* A carousel: one row of cards, swiped sideways, each stopping at the start. */
[data-part="carousel"] {
  display: flex;
  gap: 0.5rem;
  padding: 0 0 0.25rem;
  list-style: none;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

[data-part="card"] {
  display: flex;
  flex: 0 0 auto;
  width: 9rem;
  scroll-snap-align: start;
}

[data-part="carousel"][data-cards="portrait"] [data-part="card"] { width: 7.5rem; }
[data-part="carousel"][data-cards="landscape"] [data-part="card"] { width: 15rem; }

[data-part="card"] > [data-part="link"] {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0;
  overflow: hidden;
  text-align: start;
}

[data-part="card"] [data-part="thumb"] { aspect-ratio: 1; }
[data-part="carousel"][data-cards="portrait"] [data-part="thumb"] { aspect-ratio: 4 / 5; }
[data-part="carousel"][data-cards="landscape"] [data-part="thumb"] { aspect-ratio: 16 / 9; }

/* No picture: the icon, in a box the picture's shape, so every card lines up. */
[data-part="card"] [data-part="icon"] {
  position: static;
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  transform: none;
}

[data-part="carousel"][data-cards="portrait"] [data-part="icon"] { aspect-ratio: 4 / 5; }
[data-part="carousel"][data-cards="landscape"] [data-part="icon"] { aspect-ratio: 16 / 9; }

/* With a picture, the picture is the card's face, and the icon isn't needed. */
[data-part="card"] > [data-part="link"]:has(> [data-part="thumb"]) [data-part="icon"] {
  display: none;
}

[data-part="card"] [data-part="caption"] {
  padding: calc(0.5rem - 2px) calc(0.75rem - 2px) calc(0.625rem - 2px);
}
`;
var BLOCKS_V2_CSS = `${BLOCKS_CSS}
/* The page's corners, short of a pill. */
:is([data-part="tile"], [data-part="card"]) > [data-part="link"] {
  border-radius: min(var(--linker-radius), 1.5rem);
}
`;
var BUTTON_SOLID_CSS = `/* Solid buttons: filled with the button colour. */
${BUTTON} {
  background: var(--linker-button-surface);
  color: var(--linker-button-text);
}

/* Already full, so a fill hover swaps fill and label instead. */
:scope {
  --linker-fill: var(--linker-button-text);
  --linker-fill-text: var(--linker-button);
}
`;
var BUTTON_OUTLINE_CSS = `/* Outline buttons: a frame and a label in the button colour. */
${BUTTON} {
  border-color: var(--linker-button);
  color: var(--linker-button);
  font-weight: 600;
}
`;
var BUTTON_GHOST_CSS = `/* Ghost buttons: no chrome at rest; the label is page text. */
${BUTTON} {
  color: var(--linker-text);
  font-weight: 600;
}
`;
var SPOTLIGHT_CSS = `/* The spotlight: a link drawn to be seen first. */
[data-part="link"][data-spotlight] {
  font-weight: 700;
}

[data-part="link"][data-spotlight]:not(:has(> [data-part="thumb"])) {
  padding-top: calc(0.9375rem - 2px);
  padding-bottom: calc(0.9375rem - 2px);
}

[data-part="link"][data-spotlight]:not(:focus-visible) {
  outline: 2px solid var(--linker-button);
  outline-offset: 3px;
}
`;
var WIDGETS_CSS = `/* Widgets: a block among the links or a tile in a grid, its own look
   inside its root. */
[data-part="widget"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  max-width: 20rem;
  margin: 0.5rem 0 0;
  text-align: start;
}

/* What a widget's @container queries measure: its own box. Its corners are
   the page's, short of a pill, which would clip a card's content. */
[data-part="widget"] > [data-widget-root] {
  container-type: inline-size;
  --linker-widget-radius: min(var(--linker-radius), 1.5rem);
}

/* A widget as a tile: the tile's whole box and no more. Its height is the
   tile's, so its queries can ask for that too. */
[data-part="tile"] > [data-part="widget"] {
  max-width: none;
  height: 100%;
  margin: 0;
}

[data-part="tile"] > [data-part="widget"] > [data-widget-root] {
  height: 100%;
  container-type: size;
}
`;
var STREAMS_CSS = `/* The stream schedule: a countdown, or the week ahead. */
[data-part="stream"] {
  display: grid;
  gap: 0.625rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  padding: 1rem;
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.5rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-align: center;
}

[data-part="stream-title"] {
  margin: 0;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
}

[data-part="stream-name"] {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

/* Where it goes out: a round icon per site, links to watch there. */
[data-part="stream-links"] {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.375rem;
}

[data-part="stream-links"] > * {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 9999px;
  background: color-mix(in srgb, currentColor 12%, transparent);
  color: inherit;
}

[data-part="stream-links"] > a:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

[data-part="schedule-item"] [data-part="stream-links"] {
  grid-column: 2;
  grid-row: 1 / span 2;
  gap: 0.25rem;
}

[data-part="schedule-item"] [data-part="stream-links"] > * {
  width: 1.625rem;
  height: 1.625rem;
}

[data-part="countdown"] {
  --linker-left: max(0, var(--linker-from) - var(--linker-elapsed));
  --linker-d: calc(var(--linker-left) / 86400 - 0.5);
  --linker-h: calc(var(--linker-left) / 3600 - 0.5 - var(--linker-d) * 24);
  --linker-m: calc(var(--linker-left) / 60 - 0.5 - var(--linker-d) * 1440 - var(--linker-h) * 60);
  --linker-s: calc(var(--linker-left) - var(--linker-d) * 86400 - var(--linker-h) * 3600 - var(--linker-m) * 60);
  position: relative;
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  animation: linker-stream-count 31536000s linear forwards;
}

[data-part="countdown-unit"] {
  display: grid;
  min-width: 3.25rem;
  padding: 0.5rem 0.25rem;
  border-radius: min(var(--linker-radius), 0.75rem);
  background: color-mix(in srgb, currentColor 10%, transparent);
  animation: linker-stream-hide 1ms calc(var(--linker-from) * 1s) forwards;
}

[data-part="countdown-value"] {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

[data-unit="d"] > [data-part="countdown-value"]::after {
  counter-reset: linker-unit var(--linker-d);
  content: counter(linker-unit);
}

[data-unit="h"] > [data-part="countdown-value"]::after {
  counter-reset: linker-unit var(--linker-h);
  content: counter(linker-unit, decimal-leading-zero);
}

[data-unit="m"] > [data-part="countdown-value"]::after {
  counter-reset: linker-unit var(--linker-m);
  content: counter(linker-unit, decimal-leading-zero);
}

[data-unit="s"] > [data-part="countdown-value"]::after {
  counter-reset: linker-unit var(--linker-s);
  content: counter(linker-unit, decimal-leading-zero);
}

[data-part="countdown-label"] {
  font-size: 0.625rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.75;
}

[data-part="stream-due"] {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  visibility: hidden;
  animation: linker-stream-show 1ms calc(var(--linker-from) * 1s) forwards;
}

/* Live now: a red button to the stream, with a beating dot. */
[data-part="watch"] {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.625rem 1rem;
  border-radius: min(var(--linker-radius), 1rem);
  background: #e11d48;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  text-decoration: none;
  overflow-wrap: anywhere;
}

:is([data-part="watch"], [data-part="live"])::before {
  content: "";
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background: currentColor;
  animation: linker-stream-pulse 1.6s ease-in-out infinite;
}

[data-part="watch"]:focus-visible,
[data-part="live"]:focus-visible {
  outline: 2px solid var(--linker-text);
  outline-offset: 2px;
}

[data-part="schedule"] {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  text-align: start;
}

/* The time over the name, and where to watch beside both. */
[data-part="schedule-item"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 0.75rem;
  row-gap: 0.125rem;
  padding: 0.5rem 0.625rem;
  border-radius: min(var(--linker-radius), 0.75rem);
}

[data-part="schedule-item"][data-live] {
  background: color-mix(in srgb, #e11d48 22%, transparent);
}

[data-part="schedule-when"] {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

[data-part="schedule-name"] {
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: break-word;
}

[data-part="schedule-zone"] {
  margin: 0;
  font-size: 0.6875rem;
  opacity: 0.7;
}

/* The badge over the name while the owner is live, and a ring on the picture. */
[data-part="live"] {
  display: inline-flex;
  align-items: center;
  align-self: center;
  gap: 0.375rem;
  padding: 0.1875rem 0.625rem;
  border-radius: 9999px;
  background: #e11d48;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  text-decoration: none;
}

[data-part="content"]:has([data-part="live"]) > [data-part="avatar"] {
  outline: 3px solid #e11d48;
  outline-offset: 3px;
}
`;
var HOVER_FILL_CSS = `/* Fill: the button floods with its colour under the pointer. */
${BUTTON_ACTIVE} {
  border-color: var(--linker-button);
  background: var(--linker-fill, var(--linker-button));
  color: var(--linker-fill-text, var(--linker-button-text));
}
`;
var HOVER_SHINE_CSS = `/* Shine: a band of light sweeps across, one way. */
${BUTTON} {
  overflow: hidden;
}

${BUTTON}::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(105deg, transparent 30%, rgb(255 255 255 / 0.4) 50%, transparent 70%);
  transform: translateX(-110%);
}

${BUTTON_ACTIVE}::after {
  transform: translateX(110%);
  transition: transform 700ms ease;
}

@media (prefers-reduced-motion: reduce) {
  ${BUTTON}::after {
    display: none;
  }
}
`;
var NAME_PANEL_CSS = `/* The name and section titles, dressed as a button at rest. */
:is([data-part="name"], [data-part="section-title"]) {
  border: 2px solid var(--linker-label-border);
  padding: calc(0.25rem - 2px) calc(0.75rem - 2px);
  border-radius: var(--linker-radius);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
}

/* Sized to the name, not the column, so it reads as a label. */
[data-part="name"] {
  align-self: center;
}
`;
var TEXT_PANEL_CSS = `/* The name and description on one panel, each section title on its own,
   dressed as a button at rest. */
:is([data-part="identity"], [data-part="section-title"]) {
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
}

[data-part="identity"] {
  align-items: center;
  padding: calc(0.5rem - 2px) calc(1rem - 2px);
}

[data-part="section-title"] {
  padding: calc(0.25rem - 2px) calc(0.75rem - 2px);
}
`;
var FONT_CSS = `/* The page's own typeface. */
:scope {
  font-family: var(--linker-font);
}
`;
var TEXT_SIZE_CSS = `/* Text size: the base's sizes, scaled. */
[data-part="name"] {
  font-size: calc(1rem * var(--linker-text-scale));
}

[data-part="description"] {
  font-size: calc(0.875rem * var(--linker-text-scale));
}

[data-part="section-title"] {
  font-size: calc(0.8125rem * var(--linker-text-scale));
}

[data-part="link"] {
  font-size: calc(0.875rem * var(--linker-text-scale));
}
`;
var TEXT_BOLD_CSS = `/* Bold: every line of text at its heaviest. */
:scope,
:scope * {
  font-weight: 700;
}
`;
var TEXT_ITALIC_CSS = `/* Italic: every line of text slanted. */
:scope {
  font-style: italic;
}
`;
function socialsSideCss(side) {
  const [align, margin] = side === "left" ? ["flex-start", "0 0 -0.75rem -3.5rem"] : ["flex-end", "0 -3.5rem -0.75rem 0"];
  return `/* The icon row as a column on the ${side} edge of the screen. */
:scope {
  overflow: clip;
}

[data-part="content"]:has(> [data-part="socials"]) {
  padding-${side}: 4rem;
}

[data-part="socials"] {
  position: sticky;
  top: 50%;
  z-index: 1;
  align-self: ${align};
  flex-direction: column;
  flex-wrap: nowrap;
  justify-content: center;
  width: auto;
  height: 0;
  margin: ${margin};
}
`;
}
var AVATAR_CSS = `/* The profile picture's size and shape. */
[data-part="avatar"] {
  width: var(--linker-avatar-size);
  height: var(--linker-avatar-size);
  border-radius: var(--linker-avatar-radius);
}

[data-part="avatar"]:not(img) {
  font-size: calc(var(--linker-avatar-size) * 0.3125);
}
`;
var AVATAR_RING_SOLID_CSS = `/* A ring around the profile picture, a little way out. */
[data-part="avatar"] {
  margin: 0.375rem;
  outline: max(2px, calc(var(--linker-avatar-size) / 24)) solid var(--linker-avatar-ring);
  outline-offset: max(2px, calc(var(--linker-avatar-size) / 24));
}
`;
var AVATAR_RING_GRADIENT_CSS = `/* A ring around the profile picture, from the ring colour into the button colour. */
[data-part="avatar"] {
  --linker-avatar-fill: transparent;
  box-sizing: border-box;
  border: max(2px, calc(var(--linker-avatar-size) / 20)) solid transparent;
  background:
    linear-gradient(var(--linker-avatar-fill), var(--linker-avatar-fill)) padding-box,
    linear-gradient(135deg, var(--linker-avatar-ring), var(--linker-button)) border-box;
}

[data-part="avatar"]:not(img) {
  --linker-avatar-fill: var(--linker-button-surface);
}
`;
var AVATAR_GLOW_CSS = `/* A glow around the profile picture, in the ring colour. */
[data-part="avatar"] {
  box-shadow:
    0 0 0 2px var(--linker-avatar-ring),
    0 0 1.75rem color-mix(in srgb, var(--linker-avatar-ring) 70%, transparent);
}
`;
var BANNER_EDGE = `:scope {
  align-content: start;
}

[data-part="banner"] {
  display: block;
  width: calc(100% + 3rem);
  max-width: none;
  height: auto;
  margin: -2rem -1.5rem 0;
  object-fit: cover;
}`;
var HEADER_BANNER_CSS = `/* A banner across the top, the picture over its lower edge. */
${BANNER_EDGE}

[data-part="banner"] {
  aspect-ratio: 3 / 1;
  max-height: 16rem;
}

[data-part="banner"] + [data-part="avatar"] {
  position: relative;
  margin-top: calc(-0.75rem - var(--linker-avatar-size, 4rem) / 2);
}
`;
var HEADER_HERO_CSS = `/* A tall picture across the top, fading into the page, the name big under it. */
${BANNER_EDGE}

[data-part="banner"] {
  aspect-ratio: 4 / 3;
  max-height: 28rem;
  -webkit-mask-image: linear-gradient(to bottom, #000 50%, transparent);
  mask-image: linear-gradient(to bottom, #000 50%, transparent);
}

[data-part="banner"] + [data-part="avatar"] {
  position: relative;
  margin-top: calc(-0.75rem - var(--linker-avatar-size, 4rem));
}

[data-part="name"] {
  font-size: calc(1.75rem * var(--linker-text-scale, 1));
  letter-spacing: -0.01em;
  line-height: 1.15;
}
`;
var COVER_PICTURE = ':scope[data-header="cover"] [data-part="content"] > img[data-part="avatar"]';
var HEADER_COVER_CSS = `/* The profile picture edge to edge, fading into the page, the name over its foot. */
:scope {
  align-content: start;
  container-type: inline-size;
}

[data-part="content"] {
  --linker-picture-size: 100cqi;
}

${COVER_PICTURE} {
  --linker-picture-fade: linear-gradient(to bottom, #000 52%, rgb(0 0 0 / 0.93) 60%, rgb(0 0 0 / 0.74) 68%, rgb(0 0 0 / 0.5) 76%, rgb(0 0 0 / 0.26) 84%, rgb(0 0 0 / 0.07) 92%, transparent);
  position: absolute;
  top: 0;
  inset-inline: 0;
  width: var(--linker-picture-size);
  max-width: none;
  height: auto;
  aspect-ratio: 1;
  margin: 0 auto;
  border: 0;
  border-radius: 0;
  outline: 0;
  background: none;
  box-shadow: none;
  zoom: 1;
  -webkit-mask-image: var(--linker-picture-fade);
  mask-image: var(--linker-picture-fade);
}

/* Wider than the picture: its sides fade too, or it would end in hard edges,
   and it leaves room under it on a short screen. */
@container (min-width: 36rem) {
  [data-part="content"] {
    --linker-picture-size: min(36rem, 65svh);
  }

  ${COVER_PICTURE} {
    --linker-picture-sides: linear-gradient(to right, transparent, rgb(0 0 0 / 0.16) 4%, rgb(0 0 0 / 0.5) 8%, rgb(0 0 0 / 0.84) 12%, #000 16%, #000 84%, rgb(0 0 0 / 0.84) 88%, rgb(0 0 0 / 0.5) 92%, rgb(0 0 0 / 0.16) 96%, transparent);
    -webkit-mask-image: var(--linker-picture-fade), var(--linker-picture-sides);
    mask-image: var(--linker-picture-fade), var(--linker-picture-sides);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
}

/* Two columns with the text on the left: the picture starts where the name does. */
@container linker-page (min-width: 60rem) {
  :scope[data-header="cover"][data-align="left"] [data-part="content"] > img[data-part="avatar"] {
    margin-inline: calc(50cqi - 27rem) auto;
  }
}

:scope[data-header="cover"] [data-part="content"]:has(> img[data-part="avatar"]) {
  padding-top: calc(var(--linker-picture-size) - 4rem);
}

/* No name or description over the picture's foot: what follows starts under it. */
:scope[data-header="cover"] [data-part="content"]:not(:has(> [data-part="identity"])):has(> img[data-part="avatar"]) {
  padding-top: var(--linker-picture-size);
}

[data-part="identity"] {
  position: relative;
  align-items: center;
}

[data-part="name"] {
  font-size: calc(2rem * var(--linker-text-scale, 1));
  letter-spacing: -0.01em;
  line-height: 1.15;
}
`;
var HEADER_SIDE_CSS = `/* The picture beside the name and description. */
[data-part="content"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, max-content) minmax(0, 1fr);
  justify-items: center;
  column-gap: 1rem;
}

[data-part="content"] > * {
  grid-column: 1 / -1;
}

[data-part="content"] > [data-part="avatar"] {
  grid-column: 2;
  align-self: center;
}

/* No name or description beside it: the picture in the middle. */
[data-part="content"]:not(:has(> [data-part="identity"])) > [data-part="avatar"] {
  grid-column: 1 / -1;
}

[data-part="content"] > [data-part="identity"] {
  grid-column: 3;
  align-self: center;
  align-items: flex-start;
  text-align: start;
}

:scope[data-icons="left"] [data-part="content"] > [data-part="socials"] {
  justify-self: start;
}

:scope[data-icons="right"] [data-part="content"] > [data-part="socials"] {
  justify-self: end;
}
`;
var NAME_FONT_CSS = `/* The name in its own typeface. */
[data-part="name"] {
  font-family: var(--linker-name-font);
}
`;
var NAME_SIZE_CSS = `/* The name at a size of its own. */
[data-part="name"] {
  font-size: calc(var(--linker-name-size) * var(--linker-text-scale, 1));
  line-height: 1.15;
  letter-spacing: -0.01em;
}
`;
var NAME_OUTLINE_CSS = `/* The name in hollow letters. */
[data-part="name"] {
  color: transparent;
  -webkit-text-stroke: max(1px, 0.035em) var(--linker-text);
}
`;
var NAME_SHADOW_CSS = `/* The name with a hard shadow in the button colour. */
[data-part="name"] {
  text-shadow: 0.06em 0.06em 0 var(--linker-button);
}
`;
var NAME_GRADIENT_CSS = `/* The name in a gradient from the text colour into the button colour. */
[data-part="identity"] {
  align-items: center;
}

[data-part="name"] {
  background: linear-gradient(100deg, var(--linker-text) 15%, var(--linker-button) 85%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
`;
var NAME_GLOW_CSS = `/* The name glowing in the button colour. */
[data-part="name"] {
  text-shadow:
    0 0 0.3em color-mix(in srgb, var(--linker-button) 80%, transparent),
    0 0 1em color-mix(in srgb, var(--linker-button) 55%, transparent);
}
`;
var ALIGN_LEFT_CSS = `/* Text on the left of the column. */
[data-part="content"] {
  text-align: start;
}

:scope:not([data-header="side"]) [data-part="content"] > [data-part="avatar"] {
  align-self: center;
  margin-inline-end: calc(min(100%, 20rem) - var(--linker-avatar-size, 4rem));
}

:scope:not([data-header="side"]) [data-part="content"] > [data-part="identity"] {
  align-self: center;
  width: min(100%, 20rem);
  align-items: flex-start;
}

[data-part="section"] {
  justify-content: flex-start;
}

:scope:not([data-icons="left"], [data-icons="right"]) [data-part="socials"] {
  justify-content: flex-start;
}
`;
var ENTRANCE_FADE_CSS = `/* The page fades in as it opens. */
[data-part="content"] {
  transition: opacity 700ms ease-out;
}

@starting-style {
  [data-part="content"] {
    opacity: 0;
  }
}
`;
var ENTRANCE_RISE_CSS = `/* The page rises into place as it opens. */
[data-part="content"] > * {
  transition: opacity 600ms ease-out, translate 700ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

@starting-style {
  [data-part="content"] > * {
    opacity: 0;
    translate: 0 1.25rem;
  }
}
`;
var CASCADE_HEADER = '[data-part="content"] > :not(ul, [data-part="grid"])';
var CASCADE_ITEMS = ':is([data-part="content"] > ul > li, [data-part="tiles"] > li)';
var CASCADE_ALL = `:is(${CASCADE_HEADER}, ${CASCADE_ITEMS})`;
function cascadeDelays(selector, from, step, count) {
  return Array.from(
    { length: count },
    (_, index) => `${selector}:nth-child(${index + 1}) {
  transition-delay: ${from + index * step}ms;
}`
  ).join("\n\n");
}
var ENTRANCE_CASCADE_CSS = `/* The page comes in a piece at a time as it opens. */
${CASCADE_ALL} {
  transition: opacity 500ms ease-out, translate 600ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

${cascadeDelays(CASCADE_HEADER, 0, 90, 4)}

${cascadeDelays(CASCADE_ITEMS, 250, 70, 12)}

@starting-style {
  ${CASCADE_ALL} {
    opacity: 0;
    translate: 0 1rem;
  }
}
`;
var LOGO_CSS = `/* A logo instead of the name. */
[data-part="logo"] {
  display: inline-block;
  vertical-align: top;
  width: auto;
  max-width: 100%;
  height: var(--linker-logo-height);
  object-fit: contain;
}
`;
var WIDE_CSS = `/* Two columns on a wide screen, under the header. */
:scope[data-wide="columns"] {
  container: linker-page / inline-size;
}

@container linker-page (min-width: 60rem) {
  :scope [data-part="content"] {
    display: block;
    box-sizing: border-box;
    width: min(100%, 60rem);
    margin-inline: auto;
    padding: 3.5rem 3rem;
    columns: 2;
    column-gap: 4rem;
    column-fill: balance;
    /* Sized by the page, never by what is in it: a carousel's row of cards
       would otherwise widen the page past the screen. */
    contain: inline-size;
  }

  [data-part="content"] > * {
    box-sizing: border-box;
    width: 100%;
    max-width: none;
    margin: 0 0 0.75rem;
  }

  /* A list of rows may continue in the next column; nothing else is cut in two. */
  [data-part="content"] > :not([data-part="links"]) {
    break-inside: avoid;
  }

  /* The header, across both columns. An icon row straight after the name is part of it. */
  [data-part="content"] > :is([data-part="banner"], [data-part="avatar"], [data-part="identity"], :is([data-part="avatar"], [data-part="identity"]) + [data-part="socials"]) {
    column-span: all;
  }

  [data-part="content"] > :is([data-part="identity"]:not(:has(+ [data-part="socials"])), :is([data-part="avatar"], [data-part="identity"]) + [data-part="socials"]) {
    margin-bottom: 2.25rem;
  }

  /* The picture alone, with no name, description or icon row under it, ends the header. */
  [data-part="content"] > [data-part="avatar"]:not(:has(+ :is([data-part="identity"], [data-part="socials"]))) {
    margin-bottom: 2.25rem;
  }

  [data-part="content"] > [data-part="avatar"] {
    width: var(--linker-avatar-size, 4rem);
    margin-inline: auto;
    zoom: 1.5;
  }

  [data-part="content"] > [data-part="identity"] {
    width: fit-content;
    max-width: min(100%, 40rem);
    margin-inline: auto;
    align-items: center;
    text-align: center;
  }

  [data-part="name"] {
    zoom: 1.5;
  }

  [data-part="description"] {
    max-width: 48ch;
    margin-inline: auto;
    zoom: 1.125;
  }

  /* A banner runs the width of the screen, above the columns. */
  [data-part="content"] > [data-part="banner"] {
    width: 100cqi;
    margin-top: -3.5rem;
    margin-inline: calc(50% - 50cqi);
  }

  /* An icon row pinned to a side is a row under the name: there is room for it. */
  :scope:is([data-icons="left"], [data-icons="right"]) [data-part="content"] > [data-part="socials"] {
    position: static;
    height: auto;
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: center;
    align-self: auto;
  }

  :scope:is([data-icons="left"], [data-icons="right"]) [data-part="content"] > [data-part="socials"]:not(:is([data-part="avatar"], [data-part="identity"]) + *) {
    margin: 0 0 0.75rem;
  }

  /* Text on the left: the header along the left edge of the page. */
  :scope[data-align="left"] [data-part="content"] > [data-part="avatar"] {
    margin-inline: 0 auto;
  }

  :scope[data-align="left"] [data-part="content"] > [data-part="identity"] {
    width: fit-content;
    margin-inline: 0 auto;
    align-items: flex-start;
    text-align: start;
  }

  :scope[data-align="left"] [data-part="description"] {
    margin-inline: 0;
  }

  :scope[data-align="left"] [data-part="content"] > [data-part="socials"] {
    justify-content: flex-start;
  }

  /* The rows: one under another, each a little larger. */
  [data-part="content"] > [data-part="links"] {
    display: block;
    margin: 0;
  }

  [data-part="links"] > li {
    margin: 0 0 0.75rem;
    break-inside: avoid;
    zoom: 1.125;
  }

  [data-part="section"] {
    justify-content: flex-start;
    break-after: avoid;
  }

  [data-part="section"]:not(:first-child) {
    margin-top: 1.25rem;
  }

  /* A mouse can't swipe: a carousel shows its scrollbar to one. */
  @media (hover: hover) {
    [data-part="carousel"] {
      scrollbar-width: thin;
    }
  }
}
`;
var EVENTS_CSS = `/* Upcoming shows: when, what and where, and tickets. */
[data-part="events"] {
  display: grid;
  gap: 0.5rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  padding: 0.75rem;
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.5rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-align: start;
}

[data-part="events-title"] {
  margin: 0.25rem 0 0;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  text-transform: uppercase;
  opacity: 0.8;
}

/* The date tiles, what and where beside them, and tickets at the end: one
   set of columns for every show, so a tile with its year lines up too. */
[data-part="event-list"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.25rem 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

[data-part="event"] {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-columns: subgrid;
  align-items: center;
  padding: 0.375rem;
}

[data-part="event-date"] {
  grid-row: 1 / span 2;
  display: grid;
  place-items: center;
  min-width: 2.75rem;
  padding: 0.25rem 0.375rem;
  border-radius: min(var(--linker-radius), 0.625rem);
  background: color-mix(in srgb, currentColor 10%, transparent);
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

[data-part="event-day"] {
  font-size: 1.125rem;
  font-weight: 700;
  white-space: nowrap;
}

[data-part="event-month"] {
  font-size: 0.625rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  opacity: 0.8;
}

[data-part="event-name"] {
  grid-column: 2;
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: break-word;
}

[data-part="event-details"] {
  grid-column: 2;
  font-size: 0.75rem;
  overflow-wrap: break-word;
  opacity: 0.8;
}

:is([data-part="event-tickets"], [data-part="event-status"]) {
  grid-column: 3;
  grid-row: 1 / span 2;
  justify-self: end;
  white-space: nowrap;
}

[data-part="event-tickets"] {
  padding: 0.375rem 0.75rem;
  border-radius: min(var(--linker-radius), 9999px);
  background: var(--linker-fill, var(--linker-button));
  color: var(--linker-fill-text, var(--linker-button-text));
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: none;
  transition: transform 150ms ease;
}

[data-part="event-tickets"]:is(:hover, :focus-visible) {
  transform: scale(1.05);
}

[data-part="event-tickets"]:focus-visible {
  outline: 2px solid var(--linker-label-text);
  outline-offset: 2px;
}

[data-part="event-status"] {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.75;
}

/* Called off: still listed, so nobody turns up, but faded and struck through. */
[data-part="event"][data-status="cancelled"] > :not([data-part="event-status"]) {
  opacity: 0.5;
}

[data-part="event"][data-status="cancelled"] > [data-part="event-name"] {
  text-decoration: line-through;
}

/* The other look: cards in one row, swiped sideways, each stopping at the start. */
[data-part="events"][data-look="row"] {
  grid-template-columns: minmax(0, 1fr);
}

[data-part="events"][data-look="row"] > [data-part="event-list"] {
  display: flex;
  gap: 0.5rem;
  /* To the box's own edges, so a card cut off there says there is more. */
  margin-inline: -0.75rem;
  padding: 0.125rem 0.75rem 0.25rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-padding-inline: 0.75rem;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

[data-part="events"][data-look="row"] [data-part="event"] {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: flex-start;
  box-sizing: border-box;
  width: 8.5rem;
  padding: 0.625rem;
  border-radius: min(var(--linker-radius), 1rem);
  background: color-mix(in srgb, currentColor 7%, transparent);
  scroll-snap-align: start;
}

[data-part="events"][data-look="row"] :is([data-part="event-name"], [data-part="event-details"]) {
  max-width: 100%;
}

[data-part="events"][data-look="row"] [data-part="event-date"] {
  margin-bottom: 0.5rem;
}

/* At the foot of the card, so every card's lines up. */
[data-part="events"][data-look="row"] :is([data-part="event-tickets"], [data-part="event-status"]) {
  margin-top: auto;
}

[data-part="events"][data-look="row"] :is([data-part="event-name"], [data-part="event-details"]):has(+ :is([data-part="event-tickets"], [data-part="event-status"])) {
  margin-bottom: 0.625rem;
}

/* A mouse can't swipe: it gets the scrollbar. */
@media (hover: hover) {
  [data-part="events"][data-look="row"] > [data-part="event-list"] {
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, currentColor 35%, transparent) transparent;
  }
}

[data-part="events-credit"] {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.125rem 0.75rem;
  margin: 0;
  font-size: 0.6875rem;
  opacity: 0.8;
}

[data-part="events-credit"] a {
  color: inherit;
}

[data-part="events-empty"] {
  margin: 0;
  font-size: 0.875rem;
  text-align: center;
  opacity: 0.75;
}
`;
var EMPTY_CSS = `[data-part="empty"] {
  margin: 0;
  font-size: 0.875rem;
  opacity: 0.75;
}
`;
var TEXT_CSS = `/* A text: a paragraph of the creator's own. */
[data-part="text"] {
  display: grid;
  gap: 0.375rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  text-shadow: 0 0 0.25em var(--linker-bg), 0 0 0.75em var(--linker-bg);
}

[data-part="text-title"] {
  margin: 0;
  font-size: calc(1rem * var(--linker-text-scale, 1));
  font-weight: 600;
  overflow-wrap: anywhere;
}

[data-part="text-body"] {
  margin: 0;
  font-size: calc(0.875rem * var(--linker-text-scale, 1));
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}

${EMPTY_CSS}
:scope[data-text-backdrop="true"] [data-part="text"] {
  padding: calc(0.75rem - 2px) calc(1rem - 2px);
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-shadow: none;
}

/* In two columns the section titles start at the left and the rows are a
   little larger, and so are these words. */
@container linker-page (min-width: 60rem) {
  [data-part="text"] {
    text-align: start;
    zoom: 1.125;
  }
}
`;
var FAQ_CSS = `/* Questions, each with its answer folded behind it. */
[data-part="faq"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
}

[data-part="faq-title"] {
  margin: 0;
  font-size: calc(1rem * var(--linker-text-scale, 1));
  font-weight: 600;
  overflow-wrap: anywhere;
  text-shadow: 0 0 0.25em var(--linker-bg), 0 0 0.75em var(--linker-bg);
}

/* With the text background on, dressed as a section title is. */
:scope[data-text-backdrop="true"] [data-part="faq-title"] {
  justify-self: center;
  padding: calc(0.25rem - 2px) calc(0.75rem - 2px);
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-shadow: none;
}

:scope[data-align="left"] [data-part="faq-title"] {
  justify-self: start;
}

${EMPTY_CSS}
[data-part="faq-item"] {
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-align: start;
  overflow: hidden;
}

:scope[data-style="ghost"] [data-part="faq-item"] {
  border-radius: 0;
  border-width: 0 0 1px;
  border-color: color-mix(in srgb, currentColor 35%, transparent);
}

[data-part="faq-question"] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: calc(0.625rem - 2px) calc(1rem - 2px);
  font-size: calc(0.875rem * var(--linker-text-scale, 1));
  font-weight: 600;
  line-height: 1.4;
  list-style: none;
  cursor: pointer;
  overflow-wrap: anywhere;
}

[data-part="faq-question"]::-webkit-details-marker {
  display: none;
}

/* The chevron: down, and up while the answer shows. */
[data-part="faq-question"]::after {
  content: "";
  flex: none;
  width: 0.4375rem;
  height: 0.4375rem;
  margin-top: -0.25rem;
  border: solid currentColor;
  border-width: 0 2px 2px 0;
  rotate: 45deg;
  transition: rotate 180ms ease, margin 180ms ease;
}

[data-part="faq-item"][open] > [data-part="faq-question"]::after {
  margin-top: 0.25rem;
  rotate: 225deg;
}

[data-part="faq-question"]:is(:hover, :focus-visible) {
  background: color-mix(in srgb, currentColor 8%, transparent);
}

/* The whole question is ringed, like a button; its own ring is cut by the corners. */
[data-part="faq-question"]:focus-visible {
  outline: none;
}

[data-part="faq-item"]:has(> [data-part="faq-question"]:focus-visible) {
  outline: 2px solid var(--linker-text);
  outline-offset: 2px;
}

[data-part="faq-answer"] {
  margin: 0;
  padding: 0.125rem calc(1rem - 2px) 0.75rem;
  font-size: calc(0.875rem * var(--linker-text-scale, 1));
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
  text-wrap: pretty;
  opacity: 0.9;
}

@container linker-page (min-width: 60rem) {
  [data-part="faq"] {
    zoom: 1.125;
  }

  :scope [data-part="faq-title"] {
    justify-self: start;
    text-align: start;
  }
}
`;
var PLAYER_CSS = `/* A player: a video or a song, played where it is. */
[data-part="player"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: 0.375rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
}

${EMPTY_CSS}
[data-part="player-stage"] {
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.5rem;
  width: 100%;
  /* The player's own height, inside the border: a few pixels less and it draws its smaller self. */
  height: calc(var(--linker-player-height) + 4px);
  aspect-ratio: var(--linker-player-ratio, auto);
  box-sizing: border-box;
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  overflow: hidden;
}

/* A bare button has no surface: a tint and a line say where the player is. */
:scope[data-style="ghost"] [data-part="player-stage"] {
  border: 1px solid color-mix(in srgb, currentColor 35%, transparent);
  background: color-mix(in srgb, currentColor 8%, transparent);
}

/* A Short is tall, so narrower. */
[data-part="player"][data-kind="short"] > [data-part="player-stage"] {
  width: min(100%, 15rem);
}

[data-part="player-poster"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

[data-part="player-play"] {
  position: relative;
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 9999px;
  background: color-mix(in srgb, currentColor 16%, transparent);
  transition: transform 180ms ease, background-color 180ms ease;
}

[data-part="player-stage"]:hover > [data-part="player-play"] {
  transform: scale(1.08);
}

[data-part="player-label"] {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  font-weight: 600;
}

/* Over a picture: both on dark glass, the words in the corner. */
[data-part="player-poster"] ~ :is([data-part="player-play"], [data-part="player-label"]) {
  background: rgb(0 0 0 / 0.65);
  color: #fff;
}

[data-part="player-poster"] ~ [data-part="player-label"] {
  position: absolute;
  inset: auto auto 0.5rem 0.5rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.5rem;
}

[data-part="player-frame"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  color-scheme: dark;
}

[data-part="player-title"] {
  font-size: calc(0.875rem * var(--linker-text-scale, 1));
  font-weight: 500;
  overflow-wrap: anywhere;
  text-shadow: 0 0 0.25em var(--linker-bg), 0 0 0.75em var(--linker-bg);
}

:scope[data-align="left"] [data-part="player-title"] {
  justify-self: start;
}

:scope[data-text-backdrop="true"] [data-part="player-title"] {
  padding: calc(0.25rem - 2px) calc(0.75rem - 2px);
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-shadow: none;
}
`;
var IMDB_CSS = `/* A person's films and series, or one of those, on IMDb. */
[data-part="imdb"] {
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.25rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-align: start;
  overflow: hidden;
  transition: transform 180ms ease, box-shadow 180ms ease;
}

/* A bare button has no surface: a tint and a line say where the card is. */
:scope[data-style="ghost"] [data-part="imdb"] {
  border: 1px solid color-mix(in srgb, currentColor 35%, transparent);
  background: color-mix(in srgb, currentColor 8%, transparent);
}

[data-part="imdb"]:is(:hover, :has(:focus-visible)) {
  transform: var(--linker-hover-transform);
  box-shadow: var(--linker-hover-shadow);
}

:is([data-part="imdb-head"], [data-part="imdb-link"]) {
  display: flex;
  color: inherit;
  text-decoration: none;
}

/* A person's title, with the badge at the other end of its row. */
[data-part="imdb-head"] {
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
}

/* The card cuts off what sticks out of it, which a title in its padding doesn't. */
:is([data-part="imdb-head"], [data-part="imdb-link"], [data-part="imdb-title"]):focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}

[data-part="imdb-title"]:focus-visible {
  outline-offset: 2px;
}

/* As tall as the words beside it when they run long. */
[data-part="imdb-poster"] {
  flex: none;
  width: 4rem;
  min-height: 6rem;
  object-fit: cover;
}

[data-part="imdb-body"] {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 0.125rem;
  min-width: 0;
  padding: 0.5rem 0.75rem;
}

[data-part="imdb-name"] {
  min-width: 0;
  font-size: calc(0.9375rem * var(--linker-text-scale, 1));
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

[data-part="imdb-credits"] {
  font-size: calc(0.8125rem * var(--linker-text-scale, 1));
  line-height: 1.4;
  overflow-wrap: anywhere;
  opacity: 0.8;
}

[data-part="imdb-facts"] {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
  margin-top: 0.25rem;
  font-size: 0.8125rem;
}

[data-part="imdb-badge"] {
  flex: none;
  padding: 0.0625rem 0.3125rem;
  border-radius: 0.25rem;
  background: #f5c518;
  color: #000;
  font-size: 0.6875rem;
  font-weight: 800;
}

[data-part="imdb-rating"] {
  font-weight: 600;
}

[data-part="imdb-years"] {
  opacity: 0.8;
}

/* To the card's edges, so the next poster shows there is more. */
[data-part="imdb-titles"] {
  display: flex;
  gap: 0.5rem;
  padding: 0 0.75rem 0.75rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-padding: 0.75rem;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

[data-part="imdb-title"] {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  width: 5.5rem;
  scroll-snap-align: start;
  gap: 0.125rem;
  color: inherit;
  font-size: 0.75rem;
  line-height: 1.3;
  text-decoration: none;
}

/* A tint where there is no poster. */
[data-part="imdb-title-poster"] {
  width: 100%;
  aspect-ratio: 2 / 3;
  margin-bottom: 0.25rem;
  border-radius: min(var(--linker-radius), 0.5rem);
  background: color-mix(in srgb, currentColor 12%, transparent);
  object-fit: cover;
}

[data-part="imdb-title-name"] {
  display: -webkit-box;
  overflow: hidden;
  font-weight: 600;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

[data-part="imdb-title"]:hover [data-part="imdb-title-name"] {
  text-decoration: underline;
}

[data-part="imdb-title-years"] {
  opacity: 0.8;
}

@container linker-page (min-width: 60rem) {
  [data-part="imdb"] {
    zoom: 1.125;
  }

  /* A mouse can't swipe. */
  @media (hover: hover) {
    [data-part="imdb-titles"] {
      scrollbar-width: thin;
    }
  }
}
`;
var FORMS_CSS = `/* A form visitors fill in: sign up, or send a message. */
[data-part="form"] {
  display: grid;
  gap: 0.5rem;
  width: 100%;
  max-width: 20rem;
  box-sizing: border-box;
  margin: 0.5rem 0 0;
  padding: 1rem;
  border: 2px solid var(--linker-label-border);
  border-radius: min(var(--linker-radius), 1.5rem);
  background: var(--linker-label-surface);
  color: var(--linker-label-text);
  box-shadow: var(--linker-button-shadow);
  backdrop-filter: var(--linker-blur);
  text-align: start;
  scroll-margin-top: 1rem;
}

[data-part="form-title"] {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

[data-part="form-text"] {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
  opacity: 0.85;
}

[data-part="form-fields"] {
  display: grid;
  gap: 0.625rem;
  margin: 0;
}

[data-part="form-field"] {
  display: grid;
  gap: 0.25rem;
}

[data-part="form-label"] {
  font-size: 0.75rem;
  font-weight: 600;
}

[data-part="form-input"] {
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid color-mix(in srgb, currentColor 45%, transparent);
  border-radius: min(var(--linker-radius), 0.75rem);
  background: color-mix(in srgb, currentColor 8%, transparent);
  color: inherit;
  font: inherit;
  font-size: 1rem;
  line-height: 1.4;
}

textarea[data-part="form-input"] {
  min-height: 6rem;
  resize: vertical;
}

[data-part="form-input"][aria-invalid="true"] {
  border-color: currentColor;
  border-width: 2px;
}

:is([data-part="form-input"], [data-part="form-button"]):focus-visible {
  outline: 2px solid var(--linker-label-text);
  outline-offset: 2px;
}

[data-part="form-button"] {
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: 0;
  border-radius: min(var(--linker-radius), 9999px);
  background: var(--linker-fill, var(--linker-button));
  color: var(--linker-fill-text, var(--linker-button-text));
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 700;
  overflow-wrap: anywhere;
  cursor: pointer;
  transition: transform 150ms ease;
}

[data-part="form-button"]:is(:hover, :focus-visible) {
  transform: scale(1.02);
}

/* What went wrong: boxed as well as worded, so it isn't said by a colour. */
[data-part="form-error"] {
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid currentColor;
  border-radius: min(var(--linker-radius), 0.75rem);
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
}

[data-part="form-thanks"] {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.45;
}
`;
var NOTIFY_CSS = `/* The bell: follow the page for a notification when its owner goes live. */
[data-part="notify"] {
  position: absolute;
  top: max(0.75rem, env(safe-area-inset-top));
  inset-inline-end: max(0.75rem, env(safe-area-inset-right));
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 9999px;
  background: var(--linker-button);
  color: var(--linker-button-text);
  box-shadow: var(--linker-button-shadow);
  transition: transform 150ms ease;
}

[data-part="notify"]:is(:hover, :focus-visible) {
  transform: scale(1.08);
}

[data-part="notify"]:focus-visible {
  outline: 2px solid var(--linker-text);
  outline-offset: 2px;
}
`;
var LINKER_PIECES = [
  { rkey: "base-v1", name: "Linker page", slot: "base", css: BASE_CSS },
  { rkey: "blocks-v1", name: "Grids and carousels", slot: "base", css: BLOCKS_CSS },
  { rkey: "blocks-v2", name: "Grids and carousels", slot: "base", css: BLOCKS_V2_CSS },
  { rkey: "spotlight-v1", name: "Spotlight", slot: "base", css: SPOTLIGHT_CSS },
  { rkey: "widgets-v1", name: "Widgets", slot: "base", css: WIDGETS_CSS },
  { rkey: "streams-v1", name: "Stream schedule", slot: "base", css: STREAMS_CSS },
  { rkey: "events-v1", name: "Events", slot: "base", css: EVENTS_CSS },
  { rkey: "forms-v1", name: "Forms", slot: "base", css: FORMS_CSS },
  { rkey: "text-v1", name: "Text", slot: "base", css: TEXT_CSS },
  { rkey: "faq-v1", name: "Questions and answers", slot: "base", css: FAQ_CSS },
  { rkey: "player-v1", name: "Player", slot: "base", css: PLAYER_CSS },
  { rkey: "imdb-v1", name: "IMDb card", slot: "base", css: IMDB_CSS },
  { rkey: "notify-v1", name: "Notification bell", slot: "base", css: NOTIFY_CSS },
  { rkey: "button-solid-v1", name: "Solid buttons", slot: "buttons", css: BUTTON_SOLID_CSS },
  { rkey: "button-outline-v1", name: "Outline buttons", slot: "buttons", css: BUTTON_OUTLINE_CSS },
  { rkey: "button-ghost-v1", name: "Ghost buttons", slot: "buttons", css: BUTTON_GHOST_CSS },
  { rkey: "hover-fill-v1", name: "Fill on hover", slot: "hover", css: HOVER_FILL_CSS },
  { rkey: "hover-shine-v1", name: "Shine on hover", slot: "hover", css: HOVER_SHINE_CSS },
  { rkey: "name-panel-v1", name: "Name background", slot: "name", css: NAME_PANEL_CSS },
  { rkey: "name-panel-v2", name: "Text background", slot: "name", css: TEXT_PANEL_CSS },
  { rkey: "font-v1", name: "Page font", slot: "text", css: FONT_CSS },
  { rkey: "text-size-v1", name: "Text size", slot: "text", css: TEXT_SIZE_CSS },
  { rkey: "text-bold-v1", name: "Bold text", slot: "text", css: TEXT_BOLD_CSS },
  { rkey: "text-italic-v1", name: "Italic text", slot: "text", css: TEXT_ITALIC_CSS },
  {
    rkey: "socials-left-v1",
    name: "Icons on the left",
    slot: "socials",
    css: socialsSideCss("left")
  },
  {
    rkey: "socials-right-v1",
    name: "Icons on the right",
    slot: "socials",
    css: socialsSideCss("right")
  },
  { rkey: "avatar-v1", name: "Picture size and shape", slot: "avatar", css: AVATAR_CSS },
  { rkey: "avatar-ring-v1", name: "Ring", slot: "avatar", css: AVATAR_RING_SOLID_CSS },
  {
    rkey: "avatar-gradient-ring-v1",
    name: "Gradient ring",
    slot: "avatar",
    css: AVATAR_RING_GRADIENT_CSS
  },
  { rkey: "avatar-glow-v1", name: "Glow", slot: "avatar", css: AVATAR_GLOW_CSS },
  { rkey: "header-banner-v1", name: "Banner header", slot: "header", css: HEADER_BANNER_CSS },
  { rkey: "header-hero-v1", name: "Hero header", slot: "header", css: HEADER_HERO_CSS },
  { rkey: "header-cover-v1", name: "Cover header", slot: "header", css: HEADER_COVER_CSS },
  { rkey: "header-side-v1", name: "Side-by-side header", slot: "header", css: HEADER_SIDE_CSS },
  { rkey: "name-font-v1", name: "Name font", slot: "name", css: NAME_FONT_CSS },
  { rkey: "name-size-v1", name: "Name size", slot: "name", css: NAME_SIZE_CSS },
  { rkey: "name-outline-v1", name: "Outlined name", slot: "name", css: NAME_OUTLINE_CSS },
  { rkey: "name-shadow-v1", name: "Name with a shadow", slot: "name", css: NAME_SHADOW_CSS },
  { rkey: "name-gradient-v1", name: "Gradient name", slot: "name", css: NAME_GRADIENT_CSS },
  { rkey: "name-glow-v1", name: "Glowing name", slot: "name", css: NAME_GLOW_CSS },
  { rkey: "align-left-v1", name: "Text on the left", slot: "text", css: ALIGN_LEFT_CSS },
  { rkey: "entrance-fade-v1", name: "Fade in", slot: "motion", css: ENTRANCE_FADE_CSS },
  { rkey: "entrance-rise-v1", name: "Rise in", slot: "motion", css: ENTRANCE_RISE_CSS },
  { rkey: "logo-v1", name: "Logo instead of the name", slot: "name", css: LOGO_CSS },
  { rkey: "wide-v1", name: "Two columns on a wide screen", slot: "wide", css: WIDE_CSS },
  {
    rkey: "entrance-cascade-v1",
    name: "One after another",
    slot: "motion",
    css: ENTRANCE_CASCADE_CSS
  }
];
var BLOCKS_PIECE = "blocks-v2";
var SPOTLIGHT_PIECE = "spotlight-v1";
var WIDGETS_PIECE = "widgets-v1";
var STREAMS_PIECE = "streams-v1";
var EVENTS_PIECE = "events-v1";
var FORMS_PIECE = "forms-v1";
var TEXT_PIECE = "text-v1";
var FAQ_PIECE = "faq-v1";
var PLAYER_PIECE = "player-v1";
var IMDB_PIECE = "imdb-v1";
var NOTIFY_PIECE = "notify-v1";
var STREAM_GLOBALS_CSS = ["elapsed", "left", "d", "h", "m", "s"].map((unit) => `@property --linker-${unit}{syntax:"<integer>";inherits:true;initial-value:0}`).join("") + "@layer linker.base{@keyframes linker-stream-count{to{--linker-elapsed:31536000}}@keyframes linker-stream-hide{to{visibility:hidden}}@keyframes linker-stream-show{to{visibility:visible}}@keyframes linker-stream-pulse{50%{opacity:0.35}}}";

// ../shared/src/blocks/kinds.ts
var BLOCK_KINDS = [
  "link",
  "section",
  "group",
  "widget",
  "stream",
  "events",
  "form",
  "text",
  "faq",
  "player",
  "imdb"
];

// ../shared/src/blocks/block.ts
var allowed = () => null;

// ../shared/src/blocks/events.ts
var events = {
  kind: "events",
  layout: "own",
  tile: null,
  refuseGroup: "A list of events can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: ["events", "ownOnly", "look"],
  // Never skipped: one whose shows are all gone or unreadable is still there
  // to fix or delete, and draws nothing on the page.
  read: (r) => ({
    events: parseEvents(r.events),
    ownOnly: r.ownOnly === true,
    look: isEventsLook(r.look) ? r.look : "list"
  }),
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "events",
    // Left out, an edit keeps what is stored: the AI connector renames or
    // hides an entry without knowing what an events block holds.
    ...draft.events ? { events: draft.events.map(normalizeShow).sort(compareShows) } : {},
    ...draft.ownOnly === void 0 ? {} : { ownOnly: draft.ownOnly },
    ...draft.look ? { look: draft.look } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => (draft.events ?? []).every((show) => typeof checkShow(show) !== "string"),
  validate(draft) {
    if (draft.url) return "A list of events has no URL.";
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    const shows = draft.events ?? [];
    if (shows.length > MAX_EVENTS) return `A list holds at most ${MAX_EVENTS} events.`;
    for (const show of shows) {
      const checked = checkShow(show);
      if (typeof checked === "string") return SHOW_PROBLEMS[checked];
    }
    return null;
  },
  write: (draft) => ({
    ...draft.events ? { events: draft.events } : {},
    ...draft.ownOnly === void 0 ? {} : { ownOnly: draft.ownOnly },
    // A list is what a record that doesn't say is.
    ...draft.look ? { look: draft.look === "list" ? void 0 : draft.look } : {}
  }),
  toDraft: (item) => ({
    kind: "events",
    name: item.name,
    url: "",
    events: item.events ?? [],
    ownOnly: item.ownOnly ?? false,
    look: item.look ?? "list"
  }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: EVENTS_PIECE
};

// ../shared/src/blocks/form.ts
var form = {
  kind: "form",
  layout: "own",
  tile: null,
  refuseGroup: "A form can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: ["form"],
  // One that doesn't say what it asks for is skipped.
  read(r) {
    const settings = parseFormSettings(r.form);
    return settings && { form: settings };
  },
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "form",
    ...draft.form ? {
      form: {
        asks: draft.form.asks,
        text: draft.form.text.trim(),
        button: draft.form.button.trim()
      }
    } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => Boolean(draft.form),
  validate(draft) {
    if (!draft.form) return "Say what this form asks for: an email address, or a message.";
    if (draft.url) return "A form has no URL.";
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    return validateFormSettings(draft.form);
  },
  write(draft) {
    if (!draft.form) return {};
    const { asks, text: text3, button } = draft.form;
    return { form: { asks, ...text3 && { text: text3 }, ...button && { button } } };
  },
  toDraft: (item) => ({
    kind: "form",
    name: item.name,
    url: "",
    ...item.form ? { form: item.form } : {}
  }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: FORMS_PIECE
};

// ../shared/src/models/text.ts
var MAX_TEXT_LENGTH = 1e3;
function tidyText(value) {
  return value.replace(/\r\n?/g, "\n").trim();
}
function parseText(value, max = MAX_TEXT_LENGTH) {
  return typeof value === "string" ? tidyText(value).slice(0, max) : "";
}

// ../shared/src/models/faq.ts
var MAX_FAQ = 12;
var MAX_QUESTION = 160;
var MAX_ANSWER = 600;
function tidyFaq(pairs) {
  return pairs.map(({ question, answer }) => ({
    question: question.replace(/\s+/g, " ").trim(),
    answer: tidyText(answer)
  })).filter(({ question, answer }) => question || answer);
}
function isFaqPair({ question, answer }) {
  return Boolean(question && answer) && question.length <= MAX_QUESTION && answer.length <= MAX_ANSWER;
}
function readFaq(value) {
  if (!Array.isArray(value)) return [];
  const text3 = (side) => typeof side === "string" ? side : "";
  return value.slice(0, MAX_FAQ + 1).flatMap((pair) => {
    if (!pair || typeof pair !== "object") return [];
    const { question, answer } = pair;
    return [{ question: text3(question), answer: text3(answer) }];
  });
}
function parseFaq(value) {
  return tidyFaq(readFaq(value).slice(0, MAX_FAQ)).filter(isFaqPair);
}

// ../shared/src/blocks/faq.ts
var faq = {
  kind: "faq",
  layout: "own",
  tile: null,
  refuseGroup: "Questions and answers can\u2019t go inside a grid or carousel. Put them above it instead.",
  fields: ["faq"],
  // Never skipped: an empty one is still there to fill in or delete.
  read: (r) => ({ faq: parseFaq(r.faq) }),
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "faq",
    // Left out, an edit keeps what is stored, as an events block's shows do.
    ...draft.faq ? { faq: tidyFaq(draft.faq) } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => Boolean(draft.faq?.length) && draft.faq.every(isFaqPair),
  validate(draft) {
    if (draft.url) return "Questions and answers have no URL.";
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    const pairs = draft.faq ?? [];
    if (pairs.length > MAX_FAQ) return `A block holds at most ${MAX_FAQ} questions.`;
    return pairs.every(isFaqPair) ? null : `Each question needs an answer, and each answer a question: at most ${MAX_QUESTION} and ${MAX_ANSWER} characters.`;
  },
  write: (draft) => draft.faq ? { faq: draft.faq.length ? draft.faq : void 0 } : {},
  toDraft: (item) => ({ kind: "faq", name: item.name, url: "", faq: item.faq ?? [] }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: FAQ_PIECE
};

// ../shared/src/blocks/group.ts
var group = {
  kind: "group",
  layout: "group",
  tile: null,
  refuseGroup: "A grid or carousel can\u2019t go inside another one.",
  fields: ["display", "cards"],
  // One that doesn't say how to draw itself is skipped, and its entries are
  // then drawn as blocks of their own: nothing is lost, it just isn't a grid.
  read(r) {
    const display = parseDisplay(r.display);
    if (!display) return null;
    return { display, cards: display === "carousel" ? parseCards(r.cards) : null };
  },
  normalize: (draft) => ({
    name: "",
    url: "",
    platform: null,
    kind: "group",
    ...draft.display ? { display: draft.display } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden },
    thumbnail: false,
    spotlight: false
  }),
  filled: (draft) => Boolean(draft.display),
  validate(draft) {
    if (!draft.display) return "Say whether this is a grid or a carousel.";
    return draft.url || draft.name ? "A grid or carousel has no name or URL." : null;
  },
  // Only when it says, so an edit that only hides a grid leaves it a grid.
  write: (draft) => draft.display ? { display: draft.display } : {},
  toDraft: (item) => ({ kind: "group", name: "", url: "", display: item.display }),
  addedElsewhere: null,
  refuseAdd: (tier) => canAddGroup(tier) ? null : GROUP_PROMPT,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: BLOCKS_PIECE
};

// ../shared/src/models/imdb.ts
var MAX_IMDB_TITLES = 12;
var PATH2 = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(title\/tt|name\/nm)(\d{7,10})(?:\/|$)/i;
function parseImdb(address) {
  const trimmed = address.trim();
  if (!isWebUrl(trimmed)) return null;
  const { hostname, pathname } = new URL(trimmed);
  if (!/^(?:(?:www|m)\.)?imdb\.com$/.test(hostname)) return null;
  const path = PATH2.exec(pathname);
  if (!path) return null;
  const [section2, prefix] = path[1].toLowerCase().split("/");
  const id = prefix + path[2];
  return { id, url: `https://www.imdb.com/${section2}/${id}/`, person: prefix === "nm" };
}
function parseImdbTitle(address) {
  const parsed = parseImdb(address);
  return parsed && !parsed.person ? parsed : null;
}
function tidyImdbTitles(addresses) {
  const tidy = addresses.map((address) => parseImdbTitle(address)?.url ?? address.trim());
  return [...new Set(tidy.filter(Boolean))];
}
var asRecord = (value) => value && typeof value === "object" ? value : {};
var text = (field, max) => typeof field === "string" ? field.slice(0, max) : "";
function readImdbDetails(value, resolveImage) {
  const raw = asRecord(value);
  const titles = (Array.isArray(raw.titles) ? raw.titles : []).flatMap((one) => {
    const title = asRecord(one);
    const at = parseImdbTitle(text(title.url, 200));
    const name = text(title.name, 200);
    if (!at || !name) return [];
    return [{ url: at.url, name, years: text(title.years, 20), image: resolveImage(title.image) }];
  });
  const rating = Number.isInteger(raw.rating) ? raw.rating : 0;
  return {
    credits: text(raw.credits, 200),
    years: text(raw.years, 20),
    rating: rating >= 10 && rating <= 100 ? rating : null,
    titles: titles.filter(({ url }, i) => titles.findIndex((title) => title.url === url) === i).slice(0, MAX_IMDB_TITLES)
  };
}

// ../shared/src/blocks/imdb.ts
var imdb = {
  kind: "imdb",
  layout: "own",
  tile: null,
  refuseGroup: "An IMDb card can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: ["url", "image", "imdb"],
  read(r, { resolveImage }) {
    const address = typeof r.url === "string" ? parseImdb(r.url) : null;
    return address && {
      url: address.url,
      image: r.image === void 0 ? null : resolveImage(r.image),
      imdb: readImdbDetails(r.imdb, resolveImage)
    };
  },
  normalize: (draft, name) => ({
    name,
    url: parseImdb(draft.url)?.url ?? draft.url.trim(),
    platform: null,
    kind: "imdb",
    ...draft.titles && parseImdb(draft.url)?.person ? { titles: tidyImdbTitles(draft.titles) } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden },
    ...draft.refresh ? { refresh: true } : {}
  }),
  filled: (draft) => imdb.validate(draft) === null,
  validate(draft) {
    const parsed = parseImdb(draft.url);
    if (!parsed) {
      return "An IMDb card needs the address of a film, a series or a person on imdb.com.";
    }
    if (parsed.person && draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    const titles = draft.titles ?? [];
    if (titles.length > MAX_IMDB_TITLES) {
      return `An IMDb card shows at most ${MAX_IMDB_TITLES} films and series.`;
    }
    return titles.every(parseImdbTitle) ? null : "What an IMDb card shows needs the address of a film or a series on imdb.com.";
  },
  write: (draft) => ({ url: draft.url, ...draft.imdb ? { imdb: draft.imdb } : {} }),
  toDraft: (item) => ({
    kind: "imdb",
    name: item.name,
    url: item.url,
    titles: item.imdb?.titles.map((title) => title.url) ?? []
  }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: IMDB_PIECE
};

// ../shared/src/models/youtube.ts
var CHANNEL_ID = /^UC[\w-]{22}$/;
function isChannelId(value) {
  return typeof value === "string" && CHANNEL_ID.test(value);
}

// ../shared/src/blocks/link.ts
var link = {
  kind: "link",
  layout: "row",
  tile: { min: 1, alwaysBig: false, card: true },
  refuseGroup: null,
  fields: [
    "url",
    "platform",
    "icon",
    "image",
    "thumbnail",
    "spotlight",
    "color",
    "adult",
    "latestFrom",
    "latestShorts",
    "group",
    "w",
    "h"
  ],
  read(r, { group: group2, resolveImage }) {
    if (typeof r.url !== "string") return null;
    return {
      // One that isn't followed is kept as written, for the dashboard to show.
      url: parseLinkAddress(r.url)?.href ?? r.url,
      // An unrecognised platform reads as none, and `resolvePlatform` still gets
      // an icon off the URL, so a record written by an older or newer client
      // renders rather than breaks.
      platform: parsePlatform(r.platform),
      // A link in a group is drawn in the group, so it is never in the icon row.
      icon: group2 ? false : parseIcon(r.icon),
      image: r.image === void 0 ? null : resolveImage(r.image),
      thumbnail: r.thumbnail === true,
      spotlight: r.spotlight === true,
      color: parseHexColor(r.color),
      adult: r.adult === true,
      latestFrom: isChannelId(r.latestFrom) ? r.latestFrom : null,
      latestShorts: r.latestShorts === true
    };
  },
  normalize(draft, name) {
    const url = typedAddress(draft.url);
    const platform = draft.platform ?? null;
    return {
      name,
      url,
      // A platform the URL no longer agrees with is dropped rather than carried:
      // editing a link that was added as YouTube so it points somewhere else must
      // not leave a YouTube icon on it. Both sides normalize, so a hand-rolled
      // request can't smuggle in a mismatched pair either.
      platform: platform !== null && isPlatformUrl(platform, url) ? platform : null,
      ...flags(draft),
      ...draft.group ? { group: draft.group } : {}
    };
  },
  filled: (draft) => Boolean(draft.name) && Boolean(draft.url),
  validate(draft, words = LINK_WORDS) {
    if (!draft.name) return words.noName;
    if (draft.name.length > MAX_LINK_NAME_LENGTH) return words.nameTooLong(MAX_LINK_NAME_LENGTH);
    if (!draft.url) return words.noUrl;
    return parseLinkAddress(draft.url) ? null : words.notAddress;
  },
  write: (draft) => ({
    url: draft.url,
    platform: draft.platform,
    ...draft.thumbnail === void 0 ? {} : { thumbnail: draft.thumbnail },
    ...draft.spotlight === void 0 ? {} : { spotlight: draft.spotlight },
    ...draft.color === void 0 ? {} : { color: draft.color },
    ...draft.adult === void 0 ? {} : { adult: draft.adult },
    ...draft.latestFrom === void 0 ? {} : { latestFrom: draft.latestFrom },
    ...draft.latestShorts === void 0 ? {} : { latestShorts: draft.latestShorts }
  }),
  toDraft: (item) => ({ name: item.name, url: item.url, platform: item.platform }),
  addedElsewhere: null,
  refuseAdd: (tier, _draft, items) => canAddLink(tier, countLinks(items)) ? null : LINK_LIMIT_PROMPT,
  // An edit that turns a title into a link adds a link, and so does one that
  // writes a link afresh because its record has gone; either has to fit.
  refuseEdit: (tier, draft, current, items) => current && isLink(current) ? null : link.refuseAdd(tier, draft, items),
  readsPage: (tier) => linkLimit(tier) !== null,
  piece: null
};
function flags(draft) {
  return {
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden },
    ...draft.thumbnail === void 0 ? {} : { thumbnail: draft.thumbnail },
    ...draft.spotlight === void 0 ? {} : { spotlight: draft.spotlight },
    ...draft.color === void 0 ? {} : { color: draft.color },
    ...draft.adult === void 0 ? {} : { adult: draft.adult },
    ...draft.latest === void 0 ? {} : { latest: draft.latest },
    ...draft.latestShorts === void 0 ? {} : { latestShorts: draft.latestShorts }
  };
}

// ../shared/src/blocks/player.ts
var MAX_ADDRESS = 2048;
var UNKNOWN = "That address can\u2019t be played on a page. These can: YouTube videos, Shorts and playlists; Vimeo videos; Spotify tracks, albums, playlists, episodes and shows; SoundCloud tracks and playlists; Apple Music songs, albums and playlists.";
var player = {
  kind: "player",
  layout: "own",
  tile: null,
  refuseGroup: "A player can\u2019t go inside a grid or carousel. Put it above it instead.",
  // The address as it was pasted: what it plays is read off it whenever it is drawn.
  fields: ["url"],
  // Never skipped: one nothing here can play is still there to fix or delete,
  // and draws nothing on the page.
  read: (r) => ({ url: typeof r.url === "string" ? r.url : "" }),
  normalize: (draft, name) => ({
    name,
    url: draft.url.trim(),
    platform: null,
    kind: "player",
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => parsePlayer(draft.url) !== null,
  validate(draft) {
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    if (!draft.url) return "A player needs the address of a video or a song.";
    return draft.url.length > MAX_ADDRESS || !parsePlayer(draft.url) ? UNKNOWN : null;
  },
  write: (draft) => ({ url: draft.url }),
  toDraft: (item) => ({ kind: "player", name: item.name, url: item.url }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: PLAYER_PIECE
};

// ../shared/src/blocks/section.ts
var section = {
  kind: "section",
  layout: "row",
  tile: null,
  refuseGroup: "A title can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: [],
  read: () => ({}),
  // A title and nothing else: whatever URL or platform came with it is
  // dropped rather than kept somewhere nobody can see it.
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "section",
    ...flags(draft),
    thumbnail: false,
    spotlight: false,
    adult: false
  }),
  filled: (draft) => Boolean(draft.name),
  validate(draft) {
    if (!draft.name) return "A section needs a title.";
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    return draft.url ? "A section has no URL." : null;
  },
  write: () => ({}),
  toDraft: (item) => ({ name: item.name, url: item.url, platform: item.platform, kind: "section" }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: null
};

// ../shared/src/blocks/stream.ts
var stream = {
  kind: "stream",
  layout: "own",
  tile: null,
  refuseGroup: "A countdown or schedule can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: ["show"],
  // One that doesn't say what it shows is skipped.
  read(r) {
    const show = parseStreamShow(r.show);
    return show ? { show } : null;
  },
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "stream",
    ...draft.show ? { show: draft.show } : {},
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => Boolean(draft.show),
  validate(draft) {
    if (!draft.show) return "Say whether this is a countdown or a schedule.";
    if (draft.url) return "A stream block has no URL.";
    return draft.name.length > MAX_LINK_NAME_LENGTH ? `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.` : null;
  },
  write: (draft) => draft.show ? { show: draft.show } : {},
  toDraft: (item) => ({ kind: "stream", name: item.name, url: "", show: item.show ?? "countdown" }),
  addedElsewhere: null,
  refuseAdd: (tier, draft, items) => canAddStreamBlock(tier, draft.show ?? "countdown", items.filter(isStreamBlock).length) ? null : STREAM_BLOCK_PROMPT,
  // Turning a countdown into the week ahead is paid, like adding one; a lapsed
  // page's schedule block can still be hidden or renamed.
  refuseEdit: (tier, draft, current) => draft.show === "schedule" && !canAddStreamBlock(tier, "schedule", 0) && current?.show !== "schedule" ? STREAM_BLOCK_PROMPT : null,
  readsPage: () => true,
  piece: STREAMS_PIECE
};
function isStreamBlock(item) {
  return item.kind === "stream";
}

// ../shared/src/blocks/text.ts
var text2 = {
  kind: "text",
  layout: "own",
  tile: null,
  refuseGroup: "A text can\u2019t go inside a grid or carousel. Put it above it instead.",
  fields: ["text"],
  // Never skipped: an empty one is still there to fill in or delete.
  read: (r) => ({ text: parseText(r.text) }),
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "text",
    // Left out, an edit keeps what is stored, as an events block's shows do.
    ...draft.text === void 0 ? {} : { text: tidyText(draft.text) },
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: (draft) => Boolean(draft.text),
  validate(draft) {
    if (draft.url) return "A text has no URL.";
    if (draft.name.length > MAX_LINK_NAME_LENGTH) {
      return `Titles can be at most ${MAX_LINK_NAME_LENGTH} characters.`;
    }
    return (draft.text?.length ?? 0) > MAX_TEXT_LENGTH ? `A text can be at most ${MAX_TEXT_LENGTH} characters.` : null;
  },
  write: (draft) => draft.text === void 0 ? {} : { text: draft.text || void 0 },
  toDraft: (item) => ({ kind: "text", name: item.name, url: "", text: item.text ?? "" }),
  addedElsewhere: null,
  refuseAdd: allowed,
  refuseEdit: allowed,
  readsPage: () => false,
  piece: TEXT_PIECE
};

// ../shared/src/blocks/widget.ts
var widget = {
  kind: "widget",
  layout: "own",
  // 2 × 2: room for itself and the line under it saying whose it is.
  tile: { min: 2, alwaysBig: true, card: false },
  refuseGroup: "A widget can be a tile in a grid, but not a card in a carousel.",
  fields: ["widget", "group", "w", "h"],
  // Like a group, one that doesn't say which widget is skipped.
  read(r) {
    const widget2 = parseWidgetPlacement(r.widget);
    return widget2 ? { widget: widget2 } : null;
  },
  normalize: (draft, name) => ({
    name,
    url: "",
    platform: null,
    kind: "widget",
    ...draft.hidden === void 0 ? {} : { hidden: draft.hidden }
  }),
  filled: () => true,
  validate: (draft) => draft.url ? "A widget has no URL." : null,
  write: () => ({}),
  toDraft: (item) => ({ kind: "widget", name: item.name, url: "" }),
  addedElsewhere: "A widget is added from its invite.",
  refuseAdd: () => null,
  refuseEdit: () => null,
  readsPage: () => false,
  piece: WIDGETS_PIECE
};

// ../shared/src/blocks/registry.ts
var BLOCKS = {
  link,
  section,
  group,
  widget,
  stream,
  events,
  form,
  text: text2,
  faq,
  player,
  imdb
};

// ../shared/src/models/scene-css.ts
var BACKDROP = '[data-part="backdrop"]';
var SCENE = '[data-part="scene"]';
var STRUCTURE = `${BACKDROP} { position: absolute; inset: 0; z-index: -1; overflow: clip; pointer-events: none; transition: filter 0.6s ease, scale 0.6s ease; }
${SCENE} { position: absolute; inset: 0; display: block; width: 100%; height: 100%; margin: 0; border: 0; object-fit: cover; background: var(--linker-bg); }
`;

// ../shared/src/models/page-css.ts
var SCOPE = `@scope ([${PAGE_ROOT_ATTRIBUTE}])`;
var WIDGET_MAX_HEIGHT = "600px";
var GUARD_CSS = `@layer linker.guard{${SCOPE}{:scope{position:relative!important;contain:layout paint!important}[${WIDGET_ROOT_ATTRIBUTE}]{display:block!important;position:relative!important;inset:auto!important;margin:0!important;transform:none!important;translate:none!important;scale:none!important;rotate:none!important;zoom:1!important;float:none!important;max-width:100%!important;max-height:${WIDGET_MAX_HEIGHT}!important;overflow:clip!important;contain:layout paint!important;isolation:isolate!important}@media (prefers-reduced-motion:reduce){:scope,:scope *,:scope *::before,:scope *::after{animation:none!important;transition:none!important}}}}`;
var FORM_GUARD_CSS = `@layer linker.guard{${SCOPE}{[data-part="form-consent"],[data-part="form-consent"] a{all:initial!important;color:inherit!important;font:inherit!important;font-size:0.75rem!important;line-height:1.45!important;text-align:inherit!important;overflow-wrap:anywhere!important}[data-part="form-consent"]{display:block!important}[data-part="form-consent"] a{text-decoration:underline!important;cursor:pointer!important}[data-part="form-consent"] a:focus-visible{outline:2px solid currentColor!important;outline-offset:2px!important}}}`;
var STRUCTURE2 = [
  // First, so the grids' CSS still comes before the spotlight's, which styles the same links.
  ...BLOCK_KINDS.flatMap((kind) => {
    const rkey = BLOCKS[kind].piece;
    if (!rkey) return [];
    return [
      {
        rkey,
        shown: (links, live) => links.some((link2) => link2.kind === kind) || rkey === STREAMS_PIECE && live
      }
    ];
  }),
  { rkey: SPOTLIGHT_PIECE, shown: (links) => links.some((link2) => link2.spotlight) },
  { rkey: NOTIFY_PIECE, shown: (_links, _live, bell) => bell }
];
var family = (rkey) => rkey.replace(/-v\d+$/, "");
var STRUCTURE_FAMILIES = new Set(STRUCTURE2.map((piece) => family(piece.rkey)));

// src/guide.ts
var WIDGET_GUIDE = `# Writing a Linker widget

A widget is a small card on someone's Linker page (a link-in-bio page). It is
three files: widget.json (its name and fields), widget.html (the markup, with
slots) and widget.css (its look). It is drawn as plain HTML inside the page,
as a block among the links or as a tile in a grid (see "Block or tile").

## widget.json

{
  "name": "Rating badge",
  "description": "One line on what it shows.",
  "fields": {
    "score": { "type": "rating", "max": 10, "label": "Score", "required": true },
    "quote": { "type": "text", "label": "Quote" },
    "review": { "type": "link", "label": "Full review" },
    "accent": { "type": "colour", "label": "Colour", "filledBy": "owner", "default": "#e4572e" }
  }
}

- Field names: a lowercase letter, then letters and digits (camelCase).
- Types: ${FIELD_TYPES.join(", ")}.
  - rating has "max" (default 5); number may have "min" and "max".
  - choice has "options" (2 to ${LIMITS.options}, lowercase-with-dashes) and may have "default".
  - colour may have "default" (a hex colour).
  - list has "columns" (fields without filledBy; types text, longtext, number,
    rating, image, link, date) and "maxRows" (at most ${LIMITS.listRows}).
- "filledBy": "maker" (default) is filled in by the business for each page
  that shows the widget, and the page's owner can't change it. "owner" is
  filled in by the page's owner. Pictures (image) are always the maker's.
  Anything the same on every page is just written into the HTML.
- "required": true means the widget isn't shown until it has a value.
- "assets" names the widget's own pictures: { "logo": "pictures/logo.png" },
  by their path in the widget's folder (PNG, JPEG, WebP or GIF), or uploaded
  in the builder. Use them as {{asset:logo}} and url(asset:logo).
- At most ${LIMITS.fields} fields. Text is at most ${LIMITS.text} characters, longtext ${LIMITS.longtext}.

## widget.html

Plain HTML with slots. No <html>, <head>, <body>, <style> or <script>.

- {{name}} puts a field's value in as text. A date reads like "24 Nov 2026".
- {{#if name}} \u2026 {{else}} \u2026 {{/if}} shows a part only when a field has a value.
- {{#each list}} \u2026 {{/each}} repeats for each row; inside, {{column}} is that row's value.
- <a href="{{link}}"> for a link field, or a fixed https:// address.
- <img src="{{image}}" alt="\u2026"> for an image field, or src="{{asset:logo}}" for
  one of the widget's own pictures. Every <img> needs alt.
- class="card {{choice}}" puts a choice field's option in as a class.
- style="--score: {{score}}" sets CSS variables from number, rating and colour
  fields (and only variables). Use them in CSS: width: calc(var(--score) * 10%).
- Allowed elements: div, span, p, h2 to h6, strong, em, b, i, u, s, small, mark,
  sub, sup, abbr, code, pre, del, ins, q, cite, br, hr, ul, ol, li, dl, dt, dd,
  figure, figcaption, blockquote, section, article, header, footer, aside,
  details, summary, time, a, img, and SVG shapes (svg, g, path, circle, ellipse,
  rect, line, polyline, polygon, text, tspan, defs, linearGradient,
  radialGradient, stop, clipPath, mask). Use <h2> or smaller: <h1> is the page's name.
- Attributes: class, title, aria-label, aria-hidden, lang, dir, style (variables
  only), plus href on a, src/alt/width/height on img, datetime on time, open on
  details, and SVG's own (viewBox, d, fill, \u2026). An SVG gradient may have an id;
  point at it with fill="url(#id)".
- Not allowed, because widgets can't run code, collect information or load
  anything from elsewhere: <script>, on\u2026 attributes, javascript: links, forms,
  inputs and buttons, iframes, <video>, <audio>, <use>, <foreignObject>.
- Each field and column also becomes a CSS variable on the widget: colour,
  number, rating and choice fields as --name.
- At most ${HTML_LIMITS.elements} elements and ${HTML_LIMITS.bytes / 1024} KB.

## widget.css

Any CSS: layout, grid, flex, gradients, shadows, keyframe animations, :hover,
:focus, transitions, @media and @container. It only styles the widget: ":root",
"html" and "body" mean the widget's own box.

- Round the widget's outer box with var(--linker-widget-radius): the page's
  corners, so the widget matches the links around it (square on a square page).
  Inner pieces round no more than that: min(12px, var(--linker-widget-radius)).
- The page's look is there to borrow: var(--linker-text), var(--linker-bg),
  var(--linker-button), var(--linker-button-text), var(--linker-radius) (its
  buttons' corners), and the page's font is inherited. A widget may also
  ignore them and wear its own.
- No url() except the widget's own pictures: url(asset:logo). No @import, no
  @font-face: use the page's font or a system font stack.
- Style with classes. A visitor who asked for less motion gets no animation.
- At most 30 KB.

## Block or tile

A page shows the widget in one of two ways, and it should look right in both:

- As a block among the links: up to 320px wide, as tall as its content, and
  cut off past ${WIDGET_MAX_HEIGHT}.
- As a tile in a grid: a box of a fixed size that the content doesn't change.
  The smallest is 2 \xD7 2, about 156 \xD7 156px; a wide tile is about 320 \xD7 156px,
  and a tall one up to 320 \xD7 330px. Anything past the box is cut off.

The widget's own box is what @container measures. Only a tile has a fixed
height, so @container (max-height: 220px) means a small tile: there, give the
outer element height: 100% and box-sizing: border-box, and keep what fits
(the score and the link; the first few rows of a list).

## Good widgets

- Readable on a phone (320px wide) and on light and dark pages: set your own
  background and text colour together, or borrow both from the page.
- Look right with a field left empty and with a long name.
- Use {{#if}} around anything optional, so an empty field leaves no gap.
`;

// src/media.ts
var WIDGET_MEDIA_PATH = "/media/w/";
function widgetMediaPath(widgetId, file) {
  return `${WIDGET_MEDIA_PATH}${encodeURIComponent(widgetId)}/${encodeURIComponent(file)}`;
}
function isWidgetMedia(url, appUrl) {
  try {
    const parsed = new URL(url);
    return parsed.origin === new URL(appUrl).origin && parsed.pathname.startsWith(WIDGET_MEDIA_PATH) && !parsed.pathname.includes("..") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

// src/starters.ts
var json = (value) => JSON.stringify(value, null, "	");
var BLANK = {
  manifest: json({ name: "My widget", description: "", fields: {} }),
  html: '<div class="card">\n	<h3>Hello</h3>\n</div>\n',
  css: ".card {\n	padding: 20px;\n	border-radius: var(--linker-widget-radius, 16px);\n	background: color-mix(in oklab, currentColor 8%, transparent);\n}\n\nh3 {\n	margin: 0;\n}\n"
};
var STARTERS = [
  {
    id: "rating",
    name: "Rating badge",
    description: "Your score for each page, with a quote and a link to the review.",
    source: {
      manifest: json({
        name: "Rating badge",
        description: "Our score, a quote from the review and a link to read it.",
        fields: {
          score: { type: "rating", max: 10, label: "Score", required: true },
          quote: { type: "text", label: "Quote from the review" },
          review: { type: "link", label: "Full review" },
          accent: {
            type: "colour",
            label: "Colour",
            filledBy: "owner",
            default: "#e4572e",
            help: "Pick one that suits your page."
          }
        }
      }),
      html: `<div class="badge">
	<div class="top">
		<p class="kicker">Rated by us</p>
		<p class="score"><strong>{{score}}</strong><span>/10</span></p>
	</div>
	<div class="bar" style="--value: {{score}}"><span></span></div>
	{{#if quote}}<blockquote>\u201C{{quote}}\u201D</blockquote>{{/if}}
	{{#if review}}<a class="more" href="{{review}}">Read the review</a>{{/if}}
</div>
`,
      css: `.badge {
	--tint: var(--accent, #e4572e);
	padding: 18px 20px;
	border-radius: var(--linker-widget-radius, 20px);
	background: color-mix(in oklab, var(--tint) 14%, transparent);
	border: 1px solid color-mix(in oklab, var(--tint) 45%, transparent);
}

.top {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 12px;
}

.kicker {
	margin: 0;
	font-size: 0.8rem;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	opacity: 0.75;
}

.score {
	margin: 0;
	font-size: 2.4rem;
	line-height: 1;
	animation: pop 0.6s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}

.score span {
	margin-left: 2px;
	font-size: 1rem;
	opacity: 0.6;
}

.bar {
	height: 6px;
	margin: 12px 0;
	border-radius: 99px;
	overflow: hidden;
	background: color-mix(in oklab, var(--tint) 20%, transparent);
}

.bar span {
	display: block;
	height: 100%;
	width: calc(var(--value) * 10%);
	border-radius: inherit;
	background: var(--tint);
	animation: grow 1s ease-out both;
}

blockquote {
	margin: 0 0 12px;
	font-style: italic;
}

.more {
	color: var(--tint);
	font-weight: 600;
	text-decoration: none;
}

.more:hover {
	text-decoration: underline;
}

@keyframes pop {
	from {
		transform: scale(0.6);
		opacity: 0;
	}
}

@keyframes grow {
	from {
		width: 0;
	}
}

/* In a grid the widget is a tile: a box of a fixed size. Fill it, keep what fits. */
@container (max-height: 220px) {
	.badge {
		box-sizing: border-box;
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 12px 16px;
		overflow: hidden;
	}

	.badge > * {
		flex-shrink: 0;
	}

	.score {
		font-size: 1.8rem;
	}

	.bar {
		margin: 8px 0;
	}

	blockquote {
		margin-bottom: 6px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.more {
		font-size: 0.85rem;
		white-space: nowrap;
	}
}

/* A square tile: the score and the link. */
@container (max-height: 220px) and (max-width: 240px) {
	.top {
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}

	.kicker {
		font-size: 0.7rem;
	}

	blockquote {
		display: none;
	}

	.more {
		font-size: 0.8rem;
	}
}
`
    }
  },
  {
    id: "menu",
    name: "Menu",
    description: "Dishes and prices the page\u2019s owner keeps up to date.",
    source: {
      manifest: json({
        name: "Menu",
        description: "A short menu with prices.",
        fields: {
          heading: { type: "text", label: "Heading", filledBy: "owner" },
          dishes: {
            type: "list",
            label: "Dishes",
            filledBy: "owner",
            required: true,
            maxRows: 12,
            columns: {
              name: { type: "text", label: "Dish", required: true },
              note: { type: "text", label: "Description" },
              price: { type: "text", label: "Price" }
            }
          }
        }
      }),
      html: `<div class="menu">
	<h3>{{#if heading}}{{heading}}{{else}}On the menu{{/if}}</h3>
	<ul>
		{{#each dishes}}
		<li>
			<span class="dish">{{name}}{{#if note}}<small>{{note}}</small>{{/if}}</span>
			{{#if price}}<span class="price">{{price}}</span>{{/if}}
		</li>
		{{/each}}
	</ul>
</div>
`,
      css: `.menu {
	padding: 20px;
	border-radius: var(--linker-widget-radius, 16px);
	background: color-mix(in oklab, currentColor 6%, transparent);
}

h3 {
	margin: 0 0 12px;
	font-size: 1.1rem;
}

ul {
	margin: 0;
	padding: 0;
	list-style: none;
	display: grid;
	gap: 10px;
}

li {
	display: flex;
	align-items: baseline;
	gap: 8px;
}

li::after {
	content: '';
	order: 1;
	flex: 1;
	border-bottom: 1px dotted currentColor;
	opacity: 0.4;
}

.dish {
	display: grid;
}

.dish small {
	opacity: 0.7;
}

.price {
	order: 2;
	font-weight: 600;
}

/* In a grid the widget is a tile: a box of a fixed size. Fill it, keep what fits. */
@container (max-height: 220px) {
	.menu {
		box-sizing: border-box;
		height: 100%;
		padding: 14px 16px;
		overflow: hidden;
	}

	h3 {
		margin-bottom: 8px;
		font-size: 0.95rem;
	}

	ul {
		gap: 4px;
		font-size: 0.85rem;
	}

	.dish small,
	li:nth-child(n + 4) {
		display: none;
	}
}
`
    }
  },
  {
    id: "hours",
    name: "Opening hours",
    description: "When the doors are open, with a note for holidays.",
    source: {
      manifest: json({
        name: "Opening hours",
        fields: {
          days: {
            type: "list",
            label: "Days",
            filledBy: "owner",
            required: true,
            maxRows: 7,
            columns: {
              day: { type: "text", label: "Day", required: true },
              hours: { type: "text", label: "Hours", required: true }
            }
          },
          note: { type: "text", label: "Note", filledBy: "owner" }
        }
      }),
      html: `<div class="hours">
	<h3>Opening hours</h3>
	<dl>
		{{#each days}}<dt>{{day}}</dt><dd>{{hours}}</dd>{{/each}}
	</dl>
	{{#if note}}<p class="note">{{note}}</p>{{/if}}
</div>
`,
      css: `.hours {
	padding: 20px;
	border-radius: var(--linker-widget-radius, 16px);
	border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
}

h3 {
	margin: 0 0 10px;
	font-size: 1rem;
}

dl {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 6px 16px;
	margin: 0;
}

dd {
	margin: 0;
	font-variant-numeric: tabular-nums;
}

.note {
	margin: 12px 0 0;
	font-size: 0.9rem;
	opacity: 0.75;
}

/* In a grid the widget is a tile: a box of a fixed size. Fill it, keep what fits. */
@container (max-height: 220px) {
	.hours {
		box-sizing: border-box;
		height: 100%;
		padding: 12px 14px;
		overflow: hidden;
		font-size: 0.75rem;
		line-height: 1.25;
	}

	h3,
	.note {
		display: none;
	}

	dl {
		gap: 2px 10px;
	}
}

/* A wide tile: the days side by side. */
@container (max-height: 220px) and (min-width: 260px) {
	dl {
		grid-template-columns: 1fr auto 1fr auto;
		gap: 3px 12px;
		font-size: 0.8rem;
	}
}
`
    }
  },
  {
    id: "event",
    name: "Event",
    description: "A date, a place and a ticket link, in light or dark.",
    source: {
      manifest: json({
        name: "Event",
        fields: {
          title: { type: "text", label: "Event", filledBy: "owner", required: true },
          date: { type: "date", label: "Date", filledBy: "owner", required: true },
          place: { type: "text", label: "Place", filledBy: "owner" },
          tickets: { type: "link", label: "Tickets", filledBy: "owner" },
          look: {
            type: "choice",
            label: "Look",
            filledBy: "owner",
            options: ["light", "dark"],
            default: "dark"
          }
        }
      }),
      html: `<article class="event {{look}}">
	<time datetime="{{date}}">{{date}}</time>
	<h3>{{title}}</h3>
	{{#if place}}<p>{{place}}</p>{{/if}}
	{{#if tickets}}<a href="{{tickets}}">Get tickets</a>{{/if}}
</article>
`,
      css: `.event {
	padding: 20px;
	border-radius: var(--linker-widget-radius, 18px);
	display: grid;
	gap: 6px;
}

.dark {
	background: #111;
	color: #fafafa;
}

.light {
	background: #fafafa;
	color: #111;
}

time {
	font-size: 0.8rem;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	opacity: 0.7;
}

h3,
p {
	margin: 0;
}

a {
	justify-self: start;
	margin-top: 8px;
	padding: 8px 14px;
	border-radius: var(--linker-radius, 999px);
	background: currentColor;
	text-decoration: none;
	transition: transform 0.2s;
}

.dark a {
	color: #111;
	background: #fafafa;
}

.light a {
	color: #fafafa;
	background: #111;
}

a:hover {
	transform: translateY(-2px);
}

/* In a grid the widget is a tile: a box of a fixed size. Fill it, keep what fits. */
@container (max-height: 220px) {
	.event {
		box-sizing: border-box;
		height: 100%;
		padding: 14px 16px;
		align-content: center;
		gap: 4px;
		overflow: hidden;
	}

	h3 {
		font-size: 1rem;
	}

	p {
		font-size: 0.85rem;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	a {
		margin-top: 4px;
		padding: 6px 12px;
		font-size: 0.85rem;
	}
}

/* A square tile: the date, the title and the tickets. */
@container (max-height: 220px) and (max-width: 240px) {
	p {
		display: none;
	}
}
`
    }
  },
  {
    id: "product",
    name: "Product",
    description: "A product you sponsor on someone\u2019s page: picture, price and a link.",
    source: {
      manifest: json({
        name: "Product",
        fields: {
          product: { type: "text", label: "Product", required: true },
          price: { type: "text", label: "Price" },
          picture: { type: "image", label: "Picture" },
          shop: { type: "link", label: "Shop link", required: true },
          code: { type: "text", label: "Discount code" }
        }
      }),
      html: `<a class="product" href="{{shop}}">
	{{#if picture}}<img src="{{picture}}" alt="{{product}}">{{/if}}
	<div class="info">
		<h3>{{product}}</h3>
		{{#if price}}<p class="price">{{price}}</p>{{/if}}
		{{#if code}}<p class="code">Code <strong>{{code}}</strong></p>{{/if}}
	</div>
</a>
`,
      css: `.product {
	display: flex;
	gap: 14px;
	align-items: center;
	padding: 12px;
	border-radius: var(--linker-widget-radius, 18px);
	color: inherit;
	text-decoration: none;
	background: color-mix(in oklab, currentColor 7%, transparent);
	transition: background 0.2s;
}

.product:hover {
	background: color-mix(in oklab, currentColor 12%, transparent);
}

img {
	width: 72px;
	height: 72px;
	border-radius: min(12px, var(--linker-widget-radius, 12px));
	object-fit: cover;
}

h3,
p {
	margin: 0;
}

.price {
	font-weight: 600;
}

.code {
	margin-top: 4px;
	font-size: 0.85rem;
	opacity: 0.8;
}

/* In a grid the widget is a tile: a box of a fixed size. Fill it, keep what fits. */
@container (max-height: 220px) {
	.product {
		box-sizing: border-box;
		height: 100%;
		padding: 10px;
		overflow: hidden;
	}

	img {
		width: auto;
		height: 100%;
		aspect-ratio: 1;
	}
}

/* A square tile: the picture above, the name and price under it. */
@container (max-height: 220px) and (max-width: 240px) {
	.product {
		flex-direction: column;
		align-items: stretch;
		gap: 8px;
	}

	img {
		flex: 1;
		width: 100%;
		min-height: 0;
		aspect-ratio: auto;
	}

	h3 {
		font-size: 0.9rem;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.code {
		display: none;
	}
}
`
    }
  }
];

// src/cli.ts
var USAGE = [
  "Usage: linker-widget new <folder> [" + STARTERS.map((starter) => starter.id).join(" | ") + "]",
  "       linker-widget check [folder | file.widget.json] [--app https://app.linker.cool]",
  "       linker-widget community [folder]",
  "       linker-widget guide"
];
async function readSource(path, app) {
  if ((await stat(path)).isFile()) {
    const bundle = JSON.parse(await readFile(path, "utf8"));
    const text3 = (value) => typeof value === "string" ? value : "";
    const source2 = {
      manifest: text3(bundle.manifest),
      html: text3(bundle.html),
      css: text3(bundle.css)
    };
    return { source: source2, issues: [] };
  }
  const read = (name) => readFile(join(path, name), "utf8").catch(() => "");
  const manifest = await read(FOLDER_FILES.manifest);
  const { pictures, issues } = folderPictures(manifest);
  const addresses = {};
  for (const [name, file] of Object.entries(pictures)) {
    const bytes = await readFile(join(path, file)).catch(() => null);
    const problem = !bytes ? `there is no ${file} in the folder.` : bytes.byteLength > FOLDER_PICTURE_BYTES ? `${file} is over ${FOLDER_PICTURE_BYTES / 1024} KB.` : !pictureType(bytes) ? `${file} isn\u2019t a PNG, JPEG, WebP or GIF.` : null;
    if (problem)
      issues.push({ file: "widget.json", line: 1, message: `assets.${name}: ${problem}` });
    addresses[name] = new URL(widgetMediaPath("check", `${name}.webp`), app).toString();
  }
  const source = {
    manifest: manifest && withPictureAddresses(manifest, addresses),
    html: await read(FOLDER_FILES.html),
    css: await read(FOLDER_FILES.css)
  };
  return { source, issues };
}
async function writeStarter(folder, id) {
  const starter = STARTERS.find((item) => item.id === id);
  if (!starter) return `There is no starter called \u201C${id}\u201D.`;
  const taken = await stat(join(folder, FOLDER_FILES.manifest)).then(
    () => true,
    () => false
  );
  if (taken) return `${folder} already holds a widget.`;
  await mkdir(folder, { recursive: true });
  for (const [key, name] of Object.entries(FOLDER_FILES)) {
    await writeFile(join(folder, name), starter.source[key]);
  }
  return null;
}
async function communityProblems(folder, name) {
  const app = "https://app.linker.cool";
  const isOwnMedia = (url) => isWidgetMedia(url, app);
  const { source, issues } = await readSource(folder, app);
  const checked = checkWidget(source, { id: "check", isOwnMedia });
  const fields = parseManifest(source.manifest, isOwnMedia).manifest?.fields ?? {};
  const about = await readFile(join(folder, COMMUNITY_FILE), "utf8").catch(() => null);
  return [
    ...COMMUNITY_NAME.test(name) ? [] : ["The folder\u2019s name is 2 to 40 lowercase letters, digits and dashes."],
    ...[...issues, ...checked.issues].map(
      (issue) => `${issue.file}:${issue.line}  ${issue.message}`
    ),
    ...readCommunityEntry(about, fields).issues.map((message) => `${COMMUNITY_FILE}  ${message}`)
  ];
}
async function main(args, print) {
  const [command, ...rest] = args;
  if (command === "guide") {
    print(WIDGET_GUIDE);
    return 0;
  }
  if (command === "new" && rest[0]) {
    const problem = await writeStarter(rest[0], rest[1] ?? STARTERS[0].id);
    print(problem ?? `Wrote ${rest[0]}. Check it with: linker-widget check ${rest[0]}`);
    return problem ? 1 : 0;
  }
  if (command === "community") {
    const root = rest[0] ?? COMMUNITY_FOLDER;
    const names = (await readdir(root)).sort();
    let wrong = 0;
    for (const name of names) {
      const problems = await communityProblems(join(root, name), name);
      print(`${problems.length ? "\u2717" : "\u2713"} ${name}`);
      for (const problem of problems) print(`    ${problem}`);
      wrong += problems.length ? 1 : 0;
    }
    print(
      wrong ? `${wrong} of ${names.length} to fix.` : `${names.length} checked, nothing wrong.`
    );
    return wrong ? 1 : 0;
  }
  if (command !== "check") {
    for (const line of USAGE) print(line);
    return 2;
  }
  const appAt = rest.indexOf("--app");
  const app = appAt >= 0 ? rest[appAt + 1] : "https://app.linker.cool";
  const path = rest.find((arg, index) => !arg.startsWith("--") && rest[index - 1] !== "--app") ?? ".";
  const read = await readSource(path, app);
  const { issues: found } = checkWidget(read.source, {
    id: "check",
    isOwnMedia: (url) => isWidgetMedia(url, app)
  });
  const issues = [...read.issues, ...found];
  for (const issue of issues) print(`${issue.file}:${issue.line}  ${issue.message}`);
  print(issues.length ? `${issues.length} to fix.` : "Nothing wrong. Ready to publish.");
  return issues.length ? 1 : 0;
}

// src/cli-bin.ts
process.exitCode = await main(process.argv.slice(2), (line) => console.log(line));
