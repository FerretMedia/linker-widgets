# Linker widgets

Widgets anyone can put on their [Linker](https://linker.cool) page, made by the
people who use it. Open a pull request with yours. Once it is merged, it shows
up in Linker's widget gallery, with your name on it.

You need no account or key with us to make one, and you don't host the widget:
Linker does.

## Make one

1. Fork this repo and copy a folder in [`widgets/`](widgets) that looks like
   what you want:
   - [`goal`](widgets/goal): text, a number and a colour
   - [`my-setup`](widgets/my-setup): a list
   - [`bluesky-stats`](widgets/bluesky-stats): live numbers
2. Rename it. The name is lowercase, like `my-widget`, and stays the same for good.
3. Change the files (below).
4. Run `npm install` once, then `npm run check`. It says what is wrong, and where.
5. Open a pull request with a screenshot.

To see it while you work, make a widget in Linker (**Widgets → New widget**) and
import `widget.json`, `widget.html` and `widget.css` there. That works on the
free plan.

## What is in a folder

| File | |
| --- | --- |
| `widget.json` | Its name, and the fields people fill in |
| `widget.html` | Its markup, with `{{field}}` where a value goes |
| `widget.css` | Its look |
| `gallery.json` | Your name as `author`, and `liveData` if it has any |
| `pictures/` | Its own pictures, if any: PNG, JPEG, WebP or GIF, up to 768 KB each |

`npm run guide` prints everything a widget can do. It is written so you can hand
it to an AI too.

Two things to know first:

- **A widget runs no JavaScript.** It has no forms and loads nothing from other
  sites either. That keeps every page fast and safe.
- **Give fields `"filledBy": "owner"`.** The owner is the person who adds your
  widget to their page. Without it, a field is yours to fill in, which here only
  live data can do.

## Live data

For numbers that change by themselves, put an address in `gallery.json`:

```json
{
	"author": "Your name",
	"liveData": "https://stats.example.com/player?name={username}"
}
```

- `{username}` is a field the owner fills in. Linker sends only the fields you
  name, and tells the owner which server gets them. An optional field left empty
  is sent empty; a required one is always there.
- The server answers with JSON that has your other fields by name, like
  `{ "wins": 12 }`. The names have to match.
- Linker's own server asks, about every 10 minutes per page. A visitor's browser
  never does.
- It answers within 2 seconds, with at most 32 KB. If it is down, the page keeps
  the last answer for up to a week.

**You host that server.** Keep your API keys on it, and never in this repo. If a
public API already answers with the right names, you need no server at all: see
[`bluesky-stats`](widgets/bluesky-stats).

## What we look at

We read every pull request before it is merged. We say no to widgets that
pretend to be someone else, ask for things they don't need, or only advertise.

A merged widget is in the gallery within about 15 minutes. To change it, open
another pull request. Pages that have it get the new version by themselves,
unless you removed or changed a field: then each owner accepts it first.

Removing a folder takes the widget out of the gallery. Pages that already have it
keep it.

## License

[MIT](LICENSE). By opening a pull request you share your widget under it.
