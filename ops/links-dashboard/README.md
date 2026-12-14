# LeetLog Links

One page with every leetlog console: the Test and Prod sites, Supabase, Vercel, Stripe, Google Auth Platform, the agent VM in the Hetzner console, LeetLog Business (Production), LeetLog Technical (Test and Production), LeetLog Code Insights and the Agent VM dashboard in Grafana, Renovate (its Mend dashboard for this repo), GoDaddy (DNS for leetlog.dev), ImprovMX (email forwarding for leetlog.dev), Resend (transactional email for leetlog.dev), and GitHub. Rebuilt from the earlier `bcp-links-dashboard` project.

![LeetLog Links](docs/screenshot.png)

- **Ctrl+K** (or Cmd+K) focuses the search. It filters tiles and links as you type and highlights the match. Esc clears it.
- The copy button on each row copies the URL. It shows on hover and on keyboard focus.
- The button next to the search downloads every link as a bookmarks file (one folder per tile) that any browser can import.

It is a small Flask app served by gunicorn in Docker. CSS, JavaScript and icons are vendored, so the page loads nothing from the internet. The page is dark only. It is ops tooling and is not part of the leetlog app.

[`biome.json`](biome.json) extends the repo's Biome config and turns on HTML interpolation, so Biome can parse the Jinja template.

## Run locally

```sh
docker build -t leetlog-links-dashboard .
docker run --rm -p 127.0.0.1:8080:8080 leetlog-links-dashboard
```

Open http://127.0.0.1:8080. `GET /health` returns `{"status": "healthy"}`; the image's Docker healthcheck uses it.

## Run the tests

```sh
docker build --target test .
```

The `test` stage runs `ruff check`, `ruff format --check` and `pytest`. The build fails if any of them fails.

## Edit links

All links live in [`links.py`](links.py): a list of tiles, each with a title and its links (`name`, `url`, `icon`). Icons are SVG files in [`static/icons/`](static/icons/). Rebuild the image after editing.

New brand icons come from [Simple Icons](https://simpleicons.org) (CC0). Copy the SVG into `static/icons/` and add `fill="#<brand hex>"` to its `<svg>` tag (use `#e6edf3` for black marks). See [`static/icons/README.md`](static/icons/README.md).

## Update dependencies

Dependencies are locked in `uv.lock`. Update them with the uv Docker image (no local uv needed):

```sh
docker run --rm -u "$(id -u):$(id -g)" -e UV_CACHE_DIR=/tmp/uv -v "$PWD:/w" -w /w \
  ghcr.io/astral-sh/uv:0.13.9-python3.13-trixie-slim uv lock --upgrade
```

Then raise the minimum versions in `pyproject.toml` if you want them recorded there, and run the tests. The Python and uv base images are pinned by digest in the `Dockerfile`; update the tag and digest together (`docker buildx imagetools inspect <image>:<tag>` prints the digest).

## Deploy on the agent VM (systemd)

The service runs at **http://<vm-tailscale-ip>:3910**, bound to the VM's Tailscale IP only.

Install or update from a checkout of up-to-date `main` (as a user in the `docker` group with sudo):

```sh
git pull && ops/links-dashboard/deploy/install.sh
```

The script syncs this folder to `/opt/leetlog-links-dashboard`, builds the image `leetlog-links-dashboard:local`, installs and (re)starts the systemd unit `leetlog-links-dashboard`, and waits for `/health`. Rerun it after every change.

The unit runs [`compose.yaml`](compose.yaml) in the foreground and starts on boot after Docker and Tailscale. It waits up to 60 s for the Tailscale IP before it binds. If the container exits, systemd restarts it after 5 s; an unhealthy but running container is not restarted. The unit runs as a throwaway systemd user in the `docker` group rather than root (Docker socket access is still root-equivalent). The container has a read-only root filesystem and no capabilities.

```sh
systemctl status leetlog-links-dashboard           # status
sudo journalctl -u leetlog-links-dashboard -f      # logs
sudo systemctl stop leetlog-links-dashboard        # stop (until the next start or boot)
sudo systemctl start leetlog-links-dashboard       # start
ops/links-dashboard/deploy/install.sh --uninstall  # remove unit, /opt folder (with .env) and image
```

To change the address or port, edit `/opt/leetlog-links-dashboard/.env` (created from [`.env.example`](.env.example) on the first install, kept on updates), then `sudo systemctl restart leetlog-links-dashboard`. Keep `BIND_HOST` a Tailscale or loopback address: the page has no auth.
