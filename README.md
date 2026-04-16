# wa2site

Turn any WhatsApp Q&A group into a beautiful, searchable website.

## How it works

1. **Extract** — Downloads your WhatsApp encrypted backup from Google Drive, decrypts it, and parses Q&A pairs (expert replies linked to original questions via reply metadata)
2. **Categorize** — AI categorizes each Q&A pair and filters noise (GPT-4o-mini)
3. **Embed** — Generates vector embeddings for hybrid search (semantic + keyword)
4. **Serve** — Next.js website with categories, full-text search, and admin panel

## Features

- **Multiple experts** — supports one or more answerers in the same group
- **Stable message IDs** — uses WhatsApp `key_id` for deduplication across re-runs
- **Text deduplication** — detects duplicate questions even if IDs differ
- **Rejected pair storage** — LLM-rejected pairs are stored as hidden to prevent re-processing
- **Checkpoint/resume** — categorization and embedding checkpoints survive interruptions
- **Hybrid search** — combines pgvector semantic search with PostgreSQL full-text search using RRF
- **Community moderation** — users can report questions; admins can hide/dismiss via `/admin`
- **One-click deploy** — deploy to Vercel with a single command

## Quick Start

### Option A: Interactive Setup Wizard (recommended)

```bash
git clone https://github.com/davinob/wa2site.git
cd wa2site
./setup.sh
```

The wizard walks you through every step: creating accounts, configuring credentials, running the extraction, and deploying.

### Option B: Manual Setup

#### 1. Clone and install

```bash
git clone https://github.com/davinob/wa2site.git
cd wa2site
npm install
pip install -r scripts/requirements.txt
```

#### 2. Create accounts

- **Supabase** — [supabase.com](https://supabase.com) (free tier)
- **Vercel** — [vercel.com](https://vercel.com) (free tier)
- **OpenAI** — [platform.openai.com/api-keys](https://platform.openai.com/api-keys)

#### 3. Configure `.env`

```bash
cp .env.example .env
```

Fill in all values (see [Environment Variables](#environment-variables) below).

#### 4. Set up the database

Go to Supabase Dashboard > SQL Editor and paste the contents of `supabase/migrations/001_schema.sql`. Click "Run".

Then seed categories:

```bash
npm run setup-db
```

#### 5. Enable WhatsApp encrypted backup

On your phone:
1. WhatsApp > Settings > Chats > Chat backup
2. Enable "End-to-end encrypted backup"
3. Choose "64-digit encryption key" (**not** a password)
4. **Save this key** — you need it for `WHATSAPP_ENCRYPTION_KEY`
5. Create a backup

#### 6. Authenticate with Google Drive

```bash
wabdd token your.email@gmail.com
```

This opens a browser for Google OAuth. After signing in, you get a master token.

> **Troubleshooting: `oauth_token` prompt**
>
> If `wabdd` asks you to enter an "oauth_token" code instead of completing auth automatically:
>
> 1. In the browser page that opened (after clicking "I agree"), press **F12** (or **Cmd+Option+I** on Mac) to open Developer Tools
> 2. Go to the **Application** tab (or "Storage" in some browsers)
> 3. In the left sidebar, expand **Cookies** > click **https://accounts.google.com**
> 4. Find the cookie named **`oauth_token`**
> 5. Copy its **Value**
> 6. Paste it in the terminal and press Enter

Set `GOOGLE_MASTER_TOKEN` in `.env` to the token value (or path to the mastertoken file).

#### 7. Run extraction

```bash
python scripts/extract.py
```

This downloads the backup, decrypts it, extracts Q&A pairs, categorizes them with AI, generates embeddings, and uploads to Supabase. Takes 5-15 minutes.

#### 8. Deploy

```bash
npm run dev          # test locally first
vercel link          # link to your Vercel project
vercel --prod        # deploy to production
```

## Configuration

### `wa2site.config.ts`

Central config file for branding and categories:

```typescript
const config: Wa2SiteConfig = {
  site: {
    name: "My Q&A",
    description: "Questions and answers from our WhatsApp group",
    locale: "en",
    experts: [
      {
        name: "Dr. Smith",
        photo: "/images/expert.png",
        bio: "Expert with 15 years of experience.",
      },
      {
        name: "Dr. Jones",
        photo: "/images/expert2.png",
        bio: "Specialist in community health.",
      },
    ],
  },
  extraction: {
    groupName: "My WhatsApp Group",
    expertPhones: ["+1234567890", "+0987654321"],
    categories: ["General", "Health", "Finance", "Legal", "Family", "Technology", "Other"],
  },
};
```

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/public key |
| `SUPABASE_URL` | Yes | Supabase project URL (for server-side) |
| `SUPABASE_SERVICE_KEY` | Yes | Supabase service role key |
| `OPENAI_API_KEY` | Yes | OpenAI API key |
| `EXPERT_PHONES` | Yes | Comma-separated expert phone numbers |
| `WHATSAPP_GROUP_NAME` | Yes | WhatsApp group name (or partial match) |
| `GOOGLE_MASTER_TOKEN` | Yes | Google OAuth master token |
| `WHATSAPP_ENCRYPTION_KEY` | Yes | 64-digit WhatsApp backup encryption key |
| `CATEGORIES` | No | Override categories (comma-separated) |
| `ADMIN_USER` | Yes | Admin panel username |
| `ADMIN_PASSWORD` | Yes | Admin panel password |

## Architecture

```
┌──────────────────────┐
│   WhatsApp App       │
│   (encrypted backup  │
│    to Google Drive)   │
└────────┬─────────────┘
         │ wabdd download + decrypt
         ▼
┌──────────────────────┐
│   msgstore.db        │
│   (SQLite)           │
└────────┬─────────────┘
         │ wtsexporter → JSON
         ▼
┌──────────────────────┐
│   extract.py         │
│   • Parse Q&A pairs  │
│   • Dedup vs DB      │
│   • Categorize (LLM) │
│   • Embed (OpenAI)   │
│   • Upsert to DB     │
└────────┬─────────────┘
         ▼
┌──────────────────────┐     ┌──────────────────────┐
│   Supabase           │◄────│   Next.js on Vercel  │
│   • PostgreSQL       │     │   • Categories page  │
│   • pgvector         │     │   • Question page    │
│   • Full-text search │     │   • Hybrid search    │
│   • RLS policies     │     │   • Admin panel      │
└──────────────────────┘     └──────────────────────┘
```

## Re-running extraction

To import new messages, just run the extraction again:

```bash
python scripts/extract.py
```

The pipeline automatically:
- Skips already-imported messages (by `key_id` and text dedup)
- Stores LLM-rejected pairs as hidden (won't re-process)
- Supports checkpoint/resume if interrupted

## FAQ

**Why can't I use the WhatsApp "Export Chat" `.txt` file?**

The `.txt` export loses the reply/quote metadata that links each answer to its original question. In a group chat with many participants, there's no reliable way to know which message is answering which question without this metadata.

**Why Google Drive and not a local database file?**

Getting the decrypted `msgstore.db` directly from your phone requires a rooted device, which is not practical for most users. The Google Drive encrypted backup method works on any phone without root access.

**How much does it cost to run?**

- Supabase: free tier (500 MB database)
- Vercel: free tier (hobby plan)
- OpenAI: ~$0.50-2.00 for initial extraction of 2000+ Q&A pairs (GPT-4o-mini for categorization + text-embedding-3-small for embeddings)

## License

MIT
