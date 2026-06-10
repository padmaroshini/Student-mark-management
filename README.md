# Student Mark Management

Quick local app to manage student marks, compute totals/ranks and persist to an Excel file.

Requirements
- Node.js 16+

Install & run

```bash
cd "f:/Student mark management"
npm install
npm start
```

Open http://localhost:3000 in a browser (mobile-friendly layout). Use the + button to add students. Click "Download Excel" to get the current sheet.

Data persistence
- The server reads/writes `data.xlsx` in the project root. Changes (add/edit/delete) update the file.
