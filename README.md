# Smart AI Learning Assistant & Analytics System

## Sharing the system through a Cloudflare Tunnel

The system runs on a local computer. A Cloudflare quick tunnel gives it a temporary public link so that testers can open it on their own devices. This is remote access to a locally hosted system, not a cloud deployment, so the computer must stay on while the link is in use.

```
Tester -> Cloudflare link -> frontend -> backend -> MySQL and Qwen
```

The frontend runs on port 3288 and the backend runs on port 5528. The Qwen model runs through Ollama.

### Before you start

- Install `cloudflared` with the command below, then reopen the terminal. This is only needed once.

  ```bash
  winget install --id Cloudflare.cloudflared
  ```

- Make sure MySQL and Ollama are running.
- Set the computer not to sleep.

### Start

Open three terminals in the main project folder.

**1. Start the backend in Terminal 1**

```bash
cd backend
npm start
```

**2. Start the frontend in Terminal 2**

```bash
cd frontend/ai-learning-assistant
npm run build
npm run preview -- --port 3288
```

`npm run build` is only needed the first time and after changing the frontend code.

**3. Start the tunnel in Terminal 3**

```bash
cloudflared tunnel --url http://localhost:3288
```

Copy the link shown in the terminal that ends with `trycloudflare.com`. A new link is created each time the tunnel is restarted.

**4. Update the password reset link**

In `backend/.env`, set `CLIENT_URL` to the new link, with no `/` at the end. The line should look like this example.

```
CLIENT_URL=https://your-new-link.trycloudflare.com
```

Then restart the backend in Terminal 1 by pressing `Ctrl+C` and running `npm start` again.

**5. Check the link** on other device such as laptop & mobile device using mobile data or WIFI before sharing it.

### Stop

1. Press `Ctrl+C` in Terminal 3 first, then in Terminals 1 and 2.
2. Change `CLIENT_URL` back to `http://localhost:3288`.

### Troubleshooting

| Problem | Fix |
|---|---|
| Port 3288 is already in use, or the preview starts on a different port | Stop the other frontend terminal and run the command again |
| The page opens but login fails with a server error | Check that the backend and MySQL are running |
| Quiz or summary generation fails | Check that Ollama is running |
| Cloudflare error page | Check that Terminals 2 and 3 are running |
| Browser shows a "Dangerous" warning | Restart the tunnel to get a new link, then repeat step 4 |
| PDF does not display inside the page on Android | Tap **Open** to view it |
