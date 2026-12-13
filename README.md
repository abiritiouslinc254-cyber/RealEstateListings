# Katkillers
advancing innovation

## EstateHub

Files: `index.html` (website), `admin.html` + `admin.js` (admin page), `style.css`, `script.js`, `images/`, `json/requests.json` (saved viewing requests), `server.js` (optional saver).

### Run it
Option A, saves requests to `json/requests.json` (needs Node.js):
1. In this folder run `node server.js`
2. Open http://localhost:3000 and http://localhost:3000/admin.html

Option B, VS Code Live Server: right-click `index.html` > Open with Live Server. Requests are kept in that browser, and `admin.html` (open from the same Live Server address) shows them.

Admin password: `admin123`. Change it before going live: `ADMIN_PASSWORD=yourpassword node server.js`
(Windows PowerShell: `$env:ADMIN_PASSWORD="yourpassword"; node server.js`)

Opening the files by double-click shows the site, but the admin page may not see requests in some browsers (Firefox). Use A or B.

### Git
git init && git add . && git commit -m "EstateHub"
