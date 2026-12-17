# GearShelf

The camera bag is gone and the shoot starts in an hour. Who has it, and when is it coming back? GearShelf keeps those answers in one place for a small studio.

![GearShelf inventory](docs/inventory.png)

## Try it locally

Use Node.js 24 and npm. From a terminal run

```sh
git clone https://github.com/SachuJames/GearShelf.git
cd GearShelf
npm ci
npm run dev
```

Open [127.0.0.1:4100](http://127.0.0.1:4100). The first launch downloads a MongoDB binary, which can take a few minutes. The local server stores data in `.data/` and adds eight sample items to an empty shelf. Stop it with Ctrl+C.

To use an existing MongoDB instance, set `MONGODB_URI` in your shell before starting. GearShelf uses the `gearshelf.items` collection and skips the sample data. Set `PORT` to change the HTTP port. For a production build, run `npm run build` followed by `npm start`.

## A quick walkthrough

1. Select **Add gear** and give each physical item its own tag. Two cameras can have the same name. Their tags must differ.
2. Select **Check out**, enter a borrower and choose a due date. Search by name, tag, category or borrower. Filter counts update as you type.
3. Check **Overdue** for late items. An item due today stays under **On loan** until midnight in India.
4. Select **Return** when the item comes back. The clock icon shows the current loan and the last 20 returns.

<img src="docs/mobile.png" width="310" alt="Mobile checkout form">

## How a loan works

React renders the inventory and handles search locally. Express validates writes, and the MongoDB driver updates one document per asset. The tag is the document ID. The server and browser share the date and category rules in `shared.js`.

| Request | What it does |
| --- | --- |
| GET /api/items | Lists the shelf, newest first |
| POST /api/items | Adds a name, category and unique tag |
| POST /api/items/:tag/checkout | Sets a borrower and due date if the item is available |
| POST /api/items/:tag/return | Matches the loan ID, records the return and clears the active loan |

The loan ID matters when two tabs are open. If someone returns a camera and lends it out again, an old tab still holds the previous loan ID. MongoDB rejects that stale return with a failed match. Express sends a 409 and asks the operator to refresh.

## Tests

```sh
npm test
npx playwright install chromium
npm run browser
```

The API suite uses Supertest and a temporary MongoDB instance. It covers duplicate tags, invalid input, simultaneous checkouts, stale returns and the overdue boundary. The browser test creates an item, checks it out, reloads the page, searches for the borrower and returns the item on a mobile viewport. Both suites use separate databases from the demo.

## Scope

This is a single-desk tool with no accounts or access control. Keep it on localhost. Refresh to pick up changes made in another tab. There is no edit or delete workflow, and the whole inventory loads in one request.

## Development tools

Codex assisted with the React interface, MongoDB operations and automated tests. Code0 was installed in a separate VS Code profile. Workspace trust was pending, so no Code0-assisted development activities are claimed.
