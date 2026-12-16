# Security model

## What is protected

The Tolgee API key, **at rest** in the browser. It is stored as `AES-256-GCM(key derived from passphrase)`:

```
passphrase ──PBKDF2-SHA256, 600 000 rounds, random 16-byte salt──► AES-256 key (non extractable) ──AES-GCM, random 12-byte IV──► ciphertext
```

- Stored in `localStorage` under `<storagePrefix>-vault`: JSON `{ v, apiUrl, iterations, salt, iv, data }`. `iterations` is stored so it can be raised later.
- The passphrase is never stored. The decrypted key exists in memory (and inside the Tolgee SDK) until the page is reloaded.
- The **Tolgee URL is bound to the ciphertext** as AES-GCM additional data. Editing it in `localStorage` makes decryption fail instead of sending the key to another server.
- `save` decrypts what it just wrote: a vault that cannot be opened is worse than none.
- Only `https` URLs are accepted (`http` on `localhost` for development): the key travels in a header on every request.

## What is NOT protected

A script running in the page **while the editor is unlocked** can use the key. The vault defeats someone reading disk, backups, or `localStorage`
(including a script injected before the unlock that merely dumps storage); it cannot defeat live code execution. Hence the advice, repeated in the modal:
**use a key limited to this project and to translations**, and revoke it if in doubt.

## Password managers

The unlock/setup forms are real `<form>`s shaped as logins (username = Tolgee URL, `autocomplete="username"`; passphrase = `new-password`
on creation, `current-password` on unlock). The API key field carries `autocomplete="off"`, `data-1p-ignore`, `data-lpignore`, `data-bwignore`,
`data-form-type="other"`, so managers do not offer to store the API key as the password of the URL.

## Rules for contributors

- Never render external text with `innerHTML`: use `textContent` / `.value` (the modal does).
- Never log credentials, never write the decrypted key to any storage.
- Never add a network call before the unlock.
- Secrets are dropped from the DOM on every re-render (forms are rebuilt); only the (non secret) URL is kept across failed attempts.
