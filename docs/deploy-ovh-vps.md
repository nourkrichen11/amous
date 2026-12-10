# Deploying Amous on the OVH VPS

Server: `vps-8f949129.vps.ovh.net`. VPS-1: 2 vCores, 4 GB RAM, 40 GB disk, Ubuntu 26.04, Gravelines.
IPv4 `91.134.142.187`, IPv6 `2001:41d0:305:2100::1:82af`.

Setup: Node.js serves the Next.js + Payload app on port 3000. `pm2` keeps it running.
Caddy sits in front on ports 80/443 and gets HTTPS certificates automatically.
Uploaded media is stored on the VPS disk, in `/srv/amous/shared/media` (`MEDIA_DIR`), outside the release folders, so it survives every deployment.
It was restored from Vercel Blob (blocked) with [scripts/restore-media.mjs](../scripts/restore-media.mjs).
For the database, you can keep your current Postgres or install one on the VPS (step 9).

Replace `amous.tn` below with your real domain.

---

## Part A — In the OVH console

### 1. Create an SSH key on your PC (PowerShell)

```powershell
ssh-keygen -t ed25519 -C "amous-vps"
```

Press Enter to accept the default path (`C:\Users\USER\.ssh\id_ed25519`). Then set a passphrase.
Show the public key and copy it:

```powershell
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub
```

### 2. Get access to the server

Choose one of these two options:

- **Option A (recommended, the server is still empty):** On the **Vue d'ensemble** tab, click **Réinstaller mon VPS**.
  Choose **Ubuntu 26.04** and paste your public key into the **Clé SSH** field. Confirm.
  It takes about 5 minutes. You can then log in with the key and no password.
- **Option B:** Use the `ubuntu` username and password from the OVH email
  ("Installation de votre VPS"). If you didn't receive it, use **Actions supplémentaires (⋮)** →
  **Réinitialiser le mot de passe**. You'll add the key in step 5.

### 3. Turn on backups (recommended)

On the **Sauvegarde automatique** tab, order the option (daily backups, a few € per month).
Without it, you have nothing to restore if the disk fails or a command goes wrong.
At the very least, take a manual snapshot from **Actions supplémentaires** before each big change.

### 4. Point your domain to the VPS

Go to your domain's DNS zone. If the domain is at OVH, that's **Web Cloud → Noms de domaine →
amous.tn → Zone DNS**. Otherwise, use your registrar's site.

| Type | Name | Value |
|------|------|-------|
| A    | `@`   | `91.134.142.187` |
| A    | `www` | `91.134.142.187` |
| AAAA | `@`   | `2001:41d0:305:2100::1:82af` |
| AAAA | `www` | `2001:41d0:305:2100::1:82af` |

Delete any old A/AAAA/CNAME records for `@` and `www`, such as ones pointing to Vercel.
Changes take a few minutes to a few hours to propagate.
**Don't do this yet if the site is live on Vercel.** Do it in step 13, once the VPS works.

Optional: **Réseau → IP** → `91.134.142.187` → **⋯ → Modifier le reverse** → `amous.tn`
(this helps if the server ever sends email directly).

---

## Part B — Secure the server

### 5. Connect

```powershell
ssh ubuntu@91.134.142.187
```

If you chose Option B in step 2, copy your key from **your PC** (in a new PowerShell window):

```powershell
type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh ubuntu@91.134.142.187 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

Then log out and back in. It should no longer ask for the server password.

### 6. Update the system and harden SSH (run on the VPS)

```bash
sudo apt update && sudo apt full-upgrade -y
sudo timedatectl set-timezone Africa/Tunis

# Turn off password and root login. Only key login stays allowed.
sudo tee /etc/ssh/sshd_config.d/99-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
sudo systemctl restart ssh
```

⚠️ **Before closing your current session**, open a second PowerShell window and run
`ssh ubuntu@91.134.142.187` to check you can still log in. If it fails, delete the file
above from the first session.

### 7. Firewall, fail2ban, automatic updates

```bash
sudo apt install -y ufw fail2ban unattended-upgrades
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo systemctl enable --now fail2ban
sudo dpkg-reconfigure -plow unattended-upgrades   # answer "Yes"
```

### 8. Add a swap file (the Next.js build needs more than 4 GB of RAM)

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

---

## Part C — Install the software

### 9. Install Node.js, git, Caddy, and Postgres (optional)

```bash
# Node.js 24 LTS
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git build-essential
sudo npm install -g pm2
node -v

# Caddy (HTTPS reverse proxy)
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

**Postgres on the VPS (optional).** Skip this if you keep your current `DATABASE_URI`.

```bash
sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE USER amous WITH PASSWORD 'CHOOSE_A_LONG_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE amous OWNER amous;"
# DATABASE_URI=postgres://amous:CHOOSE_A_LONG_PASSWORD@127.0.0.1:5432/amous
```

Postgres only listens on localhost by default, and ufw blocks port 5432. Leave both as they are.
To copy your current data over, run this from the VPS:

```bash
pg_dump "OLD_DATABASE_URI" --no-owner --no-acl -Fc -f /tmp/amous.dump
pg_restore -d "postgres://amous:CHOOSE_A_LONG_PASSWORD@127.0.0.1:5432/amous" --no-owner /tmp/amous.dump
```

---

## Part D — Deploy the app

Deployment is automatic: every `git push` to `main` runs
[.github/workflows/deploy.yml](../.github/workflows/deploy.yml). The workflow sends the code to the VPS
over SSH, then runs [scripts/deploy/remote-deploy.sh](../scripts/deploy/remote-deploy.sh) there
(`npm ci` → `migrate` → `build` → pm2 restart, with a health check and automatic rollback).
The VPS never needs access to GitHub.

Layout on the VPS:

```
/srv/amous/shared/.env       production secrets (created by hand)
/srv/amous/releases/<sha>/   one folder per deployed commit (keeps the last 3)
/srv/amous/current           symlink to the live release
```

### 10. Create an SSH key for GitHub Actions (on the VPS)

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/gh_actions_key -N ""
cat ~/gh_actions_key.pub >> ~/.ssh/authorized_keys
cat ~/gh_actions_key              # → GitHub secret VPS_SSH_KEY (the whole block, BEGIN to END lines included)
ssh-keyscan -t ed25519 91.134.142.187 2>/dev/null   # → GitHub secret VPS_KNOWN_HOSTS
```

On GitHub, open the `amous` repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
|------|-------|
| `VPS_HOST` | `91.134.142.187` |
| `VPS_USER` | `ubuntu` |
| `VPS_SSH_KEY` | contents of `~/gh_actions_key` |
| `VPS_KNOWN_HOSTS` | the `91.134.142.187 ssh-ed25519 AAAA…` line |

Then delete the private key from the VPS, since GitHub now holds it:

```bash
rm ~/gh_actions_key ~/gh_actions_key.pub
```

### 11. Create the folders and the production `.env`

```bash
sudo mkdir -p /srv/amous/shared /srv/amous/releases && sudo chown -R ubuntu:ubuntu /srv/amous
nano /srv/amous/shared/.env
chmod 600 /srv/amous/shared/.env
```

```ini
DATABASE_URI=postgresql://amous:PASSWORD@127.0.0.1:5432/amous
PAYLOAD_SECRET=<generate one: openssl rand -hex 32>
NEXT_PUBLIC_SITE_URL=https://amous.tn
MEDIA_DIR=/srv/amous/shared/media
SMTP_HOST=...
SMTP_PORT=...
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_FROM=...
```

Optional: `SMTP_SECURE=true` for port 465. Never set `ALLOW_SEED` in production (absent = the seed script refuses to run).

If you keep the same database as Vercel, use the **same** `PAYLOAD_SECRET` as on Vercel.
Otherwise, existing admin sessions and tokens break.
`NEXT_PUBLIC_*` values are baked in at build time, so rebuild after changing them.

### 12. First deployment

Make pm2 start on boot (once):

```bash
pm2 startup systemd        # copy-paste and run the sudo command it prints
```

Push to `main` or, on GitHub, go to **Actions → Deploy to VPS → Run workflow**.
Follow the logs in the Actions tab (the first build takes 3 to 6 minutes). Then, on the VPS:

```bash
pm2 status
curl -I http://127.0.0.1:3000   # should return 200 or a redirect
```

### 13. Turn on HTTPS with Caddy

Do step 4 (DNS) now if you haven't. Caddy needs the domain to already point to the VPS
to get a certificate.

```bash
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
amous.tn {
    encode zstd gzip
    request_body {
        max_size 50MB
    }
    reverse_proxy 127.0.0.1:3000
}

www.amous.tn {
    redir https://amous.tn{uri} permanent
}
EOF
sudo systemctl reload caddy
sudo journalctl -u caddy -n 50 --no-pager   # check the certificate was obtained
```

Open `https://amous.tn` and `https://amous.tn/admin`.

---

## Part E — Day to day

### Deploying an update

`git push` to `main`. That's it. Follow progress in the repo's **Actions** tab.
If the new version doesn't answer within about 60 s, the script automatically switches back to
the previous release and the workflow turns red.

Manual rollback to an older release:

```bash
ls -1t /srv/amous/releases/                 # the most recent ones first
ln -sfn /srv/amous/releases/<sha> /srv/amous/current
pm2 delete amous && pm2 start npm --name amous --cwd /srv/amous/releases/<sha> -- run start -- -H localhost -p 3000 && pm2 save
```

### Useful commands

```bash
pm2 logs amous            # app logs
pm2 status
pm2 monit                 # live CPU / RAM
sudo systemctl status caddy
df -h && free -h          # disk / memory
```

### If something goes wrong

- **502 from Caddy:** the app is down. Check `pm2 logs amous`.
- **Build killed ("Killed" / exit 137):** out of memory. Check `free -h` (is swap on?) and stop the app during the build with `pm2 stop amous`.
- **Locked out of SSH:** use the **Console KVM** tab in the OVH console. It gives you a terminal in the browser, without SSH.
- **Certificate not obtained:** DNS isn't pointing to `91.134.142.187` yet, or ports 80/443 are closed (`sudo ufw status`).
