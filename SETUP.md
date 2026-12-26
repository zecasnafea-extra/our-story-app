# Setup after this update

1. **Lock the database.** Firebase console > Authentication > Users: copy both "User UID" values.
   Paste them into `firestore.rules`, then copy the whole file into
   Firestore Database > Rules and press Publish.
2. **Stop new sign-ups.** Authentication > Settings > User actions: turn off "Enable create (sign-up)".
3. **Lock notifications.** Vercel > your project > Settings > Environment Variables:
   add `ALLOWED_UIDS` = `uid1,uid2`, then redeploy.
4. **Hide the code.** GitHub > repository Settings > Change visibility > Private.
   Vercel keeps deploying from a private repository.
