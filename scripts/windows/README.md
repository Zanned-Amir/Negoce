# Updating a client PC

For a client PC that already runs Negoce: the launcher, Docker Desktop and the Postgres data are all there.

## 1. On your dev PC: build the package

```bat
powershell -ExecutionPolicy Bypass -File scripts\windows\make-update-package.ps1
```

This builds the backend and the frontend, then creates `release\negoce-update-<date>.zip`, about 1.5 MB.

- The frontend is built with `VITE_API_URL=http://localhost:3000/api` unless `frontend\.env*` exists or you pass `-ApiUrl <url>`.
- To reuse the builds you already have, pass `-SkipBuild`.

## 2. On the client PC: install it

1. Copy the zip to the PC and extract it, for example to the Desktop.
2. Double-click `update-client.bat`. Docker Desktop should be installed. It does not need to be running.

The script does the following:

1. Finds the install: the running `Negoce Launcher.exe`, then the usual folders, then it asks for the folder.
2. Stops the launcher and the node processes on ports 3000 and 4000.
3. Dumps the database to `<install>\update-backups\<date>\database.dump`. If the dump fails, it asks before going on.
4. Backs up the current `backend\dist` and `frontend\build`.
5. Copies the new version. If anything fails, it restores the old one.
6. Runs `npm install` only if `package-lock.json` changed. That step needs internet access.
7. Restarts the launcher and waits for `http://localhost:3000/api/health`.

The script never touches `backend\.env` or the Docker volumes.

On its first start, the backend adds the new database columns and gives every existing invoice a number (`FA 2026/001`, …).

To point the script at a specific install, pass the folder:

```bat
update-client.bat "C:\Users\<user>\Desktop\Negoce Launcher"
```

Options for `update-client.ps1`:

- `-AppDir <folder>`: the install folder.
- `-SkipDbBackup`: skip the database dump.
- `-NoStart`: don't restart the app at the end.

## Alternative: the client PC has the project folder (git clone)

If the client runs the app from a clone of the project (for example `C:\Negoce`), you don't need a zip. The update is one click.

**First time only**, open a terminal and run:

```bat
cd C:\Negoce
git checkout main
git pull
scripts\windows\update-client.bat
```

The first run creates a **"Mettre a jour Negoce"** shortcut on the Desktop.

**After that**, push your changes to `main` on GitHub. On the client PC, double-click **"Mettre a jour Negoce"**. It does all of this by itself:

1. `git pull` from GitHub, on branch `main`. To use another branch, pass `-Branch <name>` to `update-client.ps1`.
   - The lock files that `npm install` modifies are reset first, so the pull never gets blocked.
   - Any other local code change is put aside with `git stash`. They are listed by `git stash list`.
   - If the update script itself changed, it restarts with the new version.
   - If the pull fails (for example, no internet), it asks before continuing with the code already on the PC.
2. It stops the app and backs up the database and the current build.
3. It runs `npm install` and `npm run build` in `backend` and `frontend`.
4. It copies the new build into the packaged `Negoce Launcher.exe` (its `resources` folder), keeping that launcher's `.env`.
5. It restarts the launcher.

To build the local code without pulling, pass `-NoPull` to `update-client.ps1`.

## Rolling back

To go back to the previous version:

1. Copy `update-backups\<date>\backend\dist` and `update-backups\<date>\frontend\build` back over the install. For the packaged app, that is under `resources\`.
2. If needed, restore the database:

```bat
docker compose -f resources\backend\docker-compose.yml cp database.dump database:/tmp/db.dump
docker compose -f resources\backend\docker-compose.yml exec -T database pg_restore -U <DATABASE_USER> -d <DATABASE_NAME> --clean /tmp/db.dump
```
