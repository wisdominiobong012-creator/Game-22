# UNICAL ASPIRES GAME HUB

## Put it online (Render.com example)
1. Create a GitHub repository and upload these files, keeping the `public` folder.
2. In Render choose New > Web Service and select the repository.
3. Build command: `npm install`. Start command: `npm start`.
4. Add the environment variable `ADMIN_PASSWORD` with a long password of your own.
5. Render gives you the public link. Share it with players.

Admin dashboard: your link followed by `/#admin`.

## Important
- Results are saved in `data.json`. Free hosting erases it on restart or redeploy. Use a persistent disk (set `DATA_FILE` to a path on it) or a database before a real competition.
- Run one server instance only.
- Names are not password-protected, so someone could reuse a name on the leaderboard.
- The dictionary is a general English word list, not the official tournament Scrabble list.
