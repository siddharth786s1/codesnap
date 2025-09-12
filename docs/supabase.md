Supabase CLI — Install & Quick Start

Overview
- The Supabase CLI is used to manage local development, run migrations, and interact with Supabase projects from the terminal.

Install (recommended methods)

1) Linux / macOS using Homebrew (recommended on macOS, Linux w/ Homebrew):

```
brew install supabase/tap/supabase
```

2) npm (not supported in some environments — may fail on certain node versions):

```
npm install -g supabase
```

3) Download pre-built binary (Linux x86_64 example):

```
# Download latest release (replace URL with the current release if needed)
curl -L "https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.tar.gz" -o /tmp/supabase.tar.gz
sudo tar -C /usr/local/bin -xzf /tmp/supabase.tar.gz supabase
supabase --version
```

Quick start (link repo to a Supabase project)

1) Create a Supabase account and project at https://app.supabase.com
2) In your project directory:

```
supabase login
supabase link --project-ref <your-project-ref>
```

3) Run local development with the Supabase docker compose stack:

```
supabase start
```

Migrations

```
supabase db diff
supabase db push
```

Notes
- If `npm install -g supabase` fails on your machine, use the prebuilt binary or Homebrew method.
- Supabase requires an account and the `project-ref` to fully link; you cannot fully automate project creation without API tokens and credentials.
