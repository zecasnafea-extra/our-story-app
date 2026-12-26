# Setup after this update

1. **Lock the database.** Firebase console > Authentication > Users: copy both "User UID" values.
   Paste them into `firestore.rules`, then copy the whole file into
   Firestore Database > Rules and press Publish.
2. **Stop new sign-ups.** Authentication > Settings > User actions: turn off "Enable create (sign-up)".
3. **Lock notifications.** Vercel > your project > Settings > Environment Variables:
   add `ALLOWED_UIDS` = `uid1,uid2`, then redeploy.
4. **Hide the code.** GitHub > repository Settings > Change visibility > Private.
   Vercel keeps deploying from a private repository.

## The Play tab (Duo Arcade)

1. Firebase console > Build > Realtime Database > Create database. Start in **locked mode**.
2. Copy the database URL from the top of the Data tab into `RTDB_URL` in `src/components/Pages/PlayTab.jsx`.
3. Put both user IDs into `database.rules.json`, then paste that file into Realtime Database > Rules and publish.
4. To check: in a private window open `<database URL>/rooms/ourstory/lobby.json`. It must say "Permission denied".

The arcade only works inside the app, after signing in.
