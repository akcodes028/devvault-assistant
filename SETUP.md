# DevVault Assistant Setup

## 1. Create the Google Sheet tabs

Create these tabs in your Google Sheet:

- Links
- Notes
- Todos
- Prompts
- Snippets
- Commands 

The Apps Script will create headers automatically when a tab is empty.

## 2. Add Apps Script

Open the Google Sheet, then go to `Extensions > Apps Script`.

Paste the code from `apps-script/Code.gs` into Apps Script and save.

## 3. Deploy as a Web App

In Apps Script:

1. Click `Deploy > New deployment`.
2. Choose `Web app`.
3. Set `Execute as` to `Me`.
4. Set `Who has access` to `Anyone`.
5. Click `Deploy`.
6. Copy the Web App URL.

## 4. Connect the frontend

Open `src/config.js` and paste your Web App URL:

```js
window.DevVaultConfig = {
  googleScriptUrl: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
};
```

## 5. Test

Open the app from the local server:

```text
http://127.0.0.1:8080/index.html
```

Add this item:

```text
Type: Todo
Title: Finish portfolio homepage
Content: Build responsive hero section and deploy to Vercel
Tags: portfolio,vercel,frontend
```

It should appear in the `Todos` tab and be searchable with:

```text
portfolio vercel
```
