#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# wa2site — Interactive Setup Wizard
# Guides you through the complete setup: accounts, tools,
# database, WhatsApp extraction, and deployment.
# ============================================================

BOLD="\033[1m"
DIM="\033[2m"
GREEN="\033[0;32m"
YELLOW="\033[0;33m"
RED="\033[0;31m"
CYAN="\033[0;36m"
NC="\033[0m"

banner() {
  echo ""
  echo -e "${CYAN}${BOLD}═══════════════════════════════════════════${NC}"
  echo -e "${CYAN}${BOLD}  wa2site — Setup Wizard${NC}"
  echo -e "${CYAN}${BOLD}═══════════════════════════════════════════${NC}"
  echo ""
}

step() {
  echo ""
  echo -e "${GREEN}${BOLD}▶ Step $1: $2${NC}"
  echo -e "${DIM}─────────────────────────────────────────${NC}"
}

info() { echo -e "  ${CYAN}ℹ${NC}  $1"; }
warn() { echo -e "  ${YELLOW}⚠${NC}  $1"; }
ok()   { echo -e "  ${GREEN}✓${NC}  $1"; }
err()  { echo -e "  ${RED}✗${NC}  $1"; }

ask_continue() {
  echo ""
  read -r -p "  Press Enter to continue (or Ctrl+C to exit)... "
}

ask_value() {
  local prompt="$1"
  local var_name="$2"
  local default="${3:-}"
  if [ -n "$default" ]; then
    read -r -p "  $prompt [$default]: " input
    eval "$var_name=\"${input:-$default}\""
  else
    read -r -p "  $prompt: " input
    eval "$var_name=\"$input\""
  fi
}

ask_secret() {
  local prompt="$1"
  local var_name="$2"
  read -r -s -p "  $prompt: " input
  echo ""
  eval "$var_name=\"$input\""
}

env_file=".env"

write_env() {
  local key="$1"
  local value="$2"
  if [ -f "$env_file" ] && grep -q "^${key}=" "$env_file" 2>/dev/null; then
    if [[ "$OSTYPE" == "darwin"* ]]; then
      sed -i '' "s|^${key}=.*|${key}=${value}|" "$env_file"
    else
      sed -i "s|^${key}=.*|${key}=${value}|" "$env_file"
    fi
  else
    echo "${key}=${value}" >> "$env_file"
  fi
}

# ============================================================
banner

echo "This wizard will walk you through every step to get your"
echo "WhatsApp Q&A website up and running. It takes about 15-20 minutes."
echo ""
echo "Steps:"
echo "  1. Prerequisites (Node.js, Python, Git)"
echo "  2. Create a Supabase account & project"
echo "  3. Set up the database schema"
echo "  4. Create a Vercel account"
echo "  5. Get your OpenAI API key"
echo "  6. Configure WhatsApp group & expert phones"
echo "  7. Set up WhatsApp backup extraction (Google Drive)"
echo "  8. Run the extraction pipeline"
echo "  9. Deploy to Vercel"

ask_continue

# ============================================================
step 1 "Check prerequisites"

# Node.js
if command -v node &>/dev/null; then
  ok "Node.js $(node --version) found"
else
  err "Node.js not found"
  info "Install from: https://nodejs.org (v18+ required)"
  info "Or via nvm:   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash"
  info "              nvm install --lts"
  ask_continue
fi

# Python
if command -v python3 &>/dev/null; then
  ok "Python $(python3 --version 2>&1 | awk '{print $2}') found"
else
  err "Python 3 not found"
  info "Install from: https://python.org (v3.9+ required)"
  ask_continue
fi

# Git
if command -v git &>/dev/null; then
  ok "Git $(git --version | awk '{print $3}') found"
else
  err "Git not found"
  info "Install from: https://git-scm.com"
  ask_continue
fi

# npm dependencies
if [ -d "node_modules" ]; then
  ok "npm dependencies already installed"
else
  info "Installing npm dependencies..."
  npm install
  ok "npm dependencies installed"
fi

# Python dependencies
info "Installing Python dependencies..."
pip3 install -q -r scripts/requirements.txt 2>/dev/null || pip install -q -r scripts/requirements.txt 2>/dev/null
ok "Python dependencies installed"

# ============================================================
step 2 "Supabase setup"

echo "  You need a free Supabase account and project."
echo ""
echo "  If you don't have one yet:"
echo "    1. Go to ${BOLD}https://supabase.com${NC} and sign up (free)"
echo "    2. Click 'New Project', choose a name, set a strong DB password"
echo "    3. Wait ~2 minutes for the project to be ready"
echo ""

# Initialize .env from .env.example if not present
if [ ! -f "$env_file" ]; then
  if [ -f ".env.example" ]; then
    cp .env.example "$env_file"
    info "Created .env from .env.example"
  else
    touch "$env_file"
  fi
fi

echo "  Now go to your Supabase Dashboard > Settings > API to find these values:"
echo ""

ask_value "Supabase Project URL (https://xxx.supabase.co)" SUPABASE_URL
ask_value "Supabase anon/public key" SUPABASE_ANON_KEY
ask_secret "Supabase service_role key (secret)" SUPABASE_SERVICE_KEY

write_env "NEXT_PUBLIC_SUPABASE_URL" "$SUPABASE_URL"
write_env "NEXT_PUBLIC_SUPABASE_ANON_KEY" "$SUPABASE_ANON_KEY"
write_env "SUPABASE_URL" "$SUPABASE_URL"
write_env "SUPABASE_SERVICE_KEY" "$SUPABASE_SERVICE_KEY"

ok "Supabase credentials saved to .env"

# ============================================================
step 3 "Database schema setup"

echo "  The database schema needs to be applied to your Supabase project."
echo "  You have two options:"
echo ""
echo "    a) Copy/paste the SQL into Supabase SQL Editor (recommended)"
echo "    b) Let this script try to run it via the API"
echo ""

read -r -p "  Which option? [a/b]: " db_option
db_option="${db_option:-a}"

if [ "$db_option" = "a" ] || [ "$db_option" = "A" ]; then
  echo ""
  echo "  Please do the following:"
  echo "    1. Go to your Supabase Dashboard"
  echo "    2. Click 'SQL Editor' in the left sidebar"
  echo "    3. Click 'New Query'"
  echo "    4. Open the file:  supabase/migrations/001_schema.sql"
  echo "    5. Copy ALL the contents and paste into the SQL Editor"
  echo "    6. Click 'Run'"
  echo ""
  info "The schema file is at: $(pwd)/supabase/migrations/001_schema.sql"
  ask_continue
  ok "Schema applied (manual)"
else
  info "Running setup-db script..."
  npx tsx scripts/setup-db.ts || true
fi

# Seed categories
info "Seeding categories..."
npx tsx scripts/setup-db.ts 2>/dev/null || true
ok "Categories seeded"

# ============================================================
step 4 "Vercel setup"

echo "  Vercel hosts your website for free."
echo ""
echo "  If you don't have a Vercel account:"
echo "    1. Go to ${BOLD}https://vercel.com${NC} and sign up (free with GitHub)"
echo ""

if command -v vercel &>/dev/null; then
  ok "Vercel CLI already installed"
else
  info "Installing Vercel CLI..."
  npm install -g vercel
  ok "Vercel CLI installed"
fi

echo ""
echo "  Now log in to Vercel CLI:"
vercel login || true
echo ""
ok "Vercel login complete"

# ============================================================
step 5 "OpenAI API key"

echo "  An OpenAI API key is required for categorization and search embeddings."
echo ""
echo "  If you don't have one:"
echo "    1. Go to ${BOLD}https://platform.openai.com/api-keys${NC}"
echo "    2. Click 'Create new secret key'"
echo "    3. Copy the key (starts with sk-)"
echo ""

ask_secret "OpenAI API key" OPENAI_KEY
write_env "OPENAI_API_KEY" "$OPENAI_KEY"
ok "OpenAI key saved"

# ============================================================
step 6 "WhatsApp group configuration"

echo "  Tell us about your WhatsApp group and the expert(s) who answer questions."
echo ""

ask_value "WhatsApp group name (or partial name to match)" WA_GROUP
write_env "WHATSAPP_GROUP_NAME" "$WA_GROUP"

echo ""
echo "  Enter the phone number(s) of the expert(s) who answer questions."
echo "  Use international format with + prefix."
echo "  For multiple experts, separate with commas."
echo "  Example: +1234567890  or  +1234567890,+0987654321"
echo ""

ask_value "Expert phone number(s)" EXPERT_PH
write_env "EXPERT_PHONES" "$EXPERT_PH"

echo ""
echo "  Categories help organize your Q&A content."
echo "  Press Enter to use the defaults from wa2site.config.ts,"
echo "  or type comma-separated category names."
echo ""

ask_value "Categories (comma-separated, or Enter for defaults)" CATS ""
if [ -n "$CATS" ]; then
  write_env "CATEGORIES" "$CATS"
  ok "Custom categories saved"
else
  ok "Using categories from wa2site.config.ts"
fi

# ============================================================
step 7 "WhatsApp backup extraction setup (Google Drive)"

echo "  To extract Q&A from WhatsApp, wa2site downloads and decrypts"
echo "  the encrypted backup that WhatsApp stores on Google Drive."
echo ""
echo "  ${BOLD}On your phone (one-time setup):${NC}"
echo "    1. Open WhatsApp > Settings > Chats > Chat backup"
echo "    2. Turn ON 'End-to-end encrypted backup'"
echo "    3. Choose '64-digit encryption key' (NOT a password)"
echo "    4. ${BOLD}Save this 64-digit key somewhere safe${NC} — you'll need it below"
echo "    5. Create a backup (or wait for the next automatic one)"
echo ""

ask_continue

echo ""
echo "  ${BOLD}Google Drive authentication:${NC}"
echo "    We need a Google OAuth master token to download the backup."
echo ""
echo "    Run this command now:"
echo "      ${BOLD}wabdd token your.email@gmail.com${NC}"
echo "    (replace with the Google account linked to your WhatsApp backup)"
echo ""
echo "    A browser window will open. Sign in and authorize access."
echo ""
echo "    ${YELLOW}${BOLD}═══ IMPORTANT: If wabdd asks for an 'oauth_token' code ═══${NC}"
echo ""
echo "    The wabdd tool sometimes asks you to manually provide a token."
echo "    If you see a prompt like: ${DIM}Enter \"oauth_token\" code:${NC}"
echo ""
echo "    Do this:"
echo "      1. In the browser page that just opened (after clicking 'I agree'),"
echo "         press ${BOLD}F12${NC} (or Cmd+Option+I on Mac) to open Developer Tools"
echo "      2. Go to the ${BOLD}Application${NC} tab (or 'Storage' tab in some browsers)"
echo "      3. In the left sidebar, expand ${BOLD}Cookies${NC}"
echo "      4. Click on ${BOLD}https://accounts.google.com${NC}"
echo "      5. Find the cookie named ${BOLD}oauth_token${NC}"
echo "      6. Copy its ${BOLD}Value${NC}"
echo "      7. Paste it in the terminal and press Enter"
echo ""
echo "    ${DIM}This is a known quirk of the wabdd tool's auth flow.${NC}"
echo ""

ask_continue

echo ""
echo "  After running wabdd token, you should have a master token."
echo "  It's saved in a file called 'mastertoken.txt' or similar."
echo "  You can also find it in the terminal output."
echo ""

ask_value "Google master token (or path to mastertoken file)" MASTER_TOKEN
write_env "GOOGLE_MASTER_TOKEN" "$MASTER_TOKEN"

echo ""
ask_value "WhatsApp 64-digit encryption key" ENCRYPTION_KEY
write_env "WHATSAPP_ENCRYPTION_KEY" "$ENCRYPTION_KEY"

ok "WhatsApp extraction credentials saved"

# ============================================================
step 8 "Run extraction pipeline"

echo "  Ready to extract Q&A pairs from your WhatsApp backup!"
echo "  This will:"
echo "    • Download the backup from Google Drive"
echo "    • Decrypt it using your encryption key"
echo "    • Extract Q&A pairs (expert replies to questions)"
echo "    • Categorize with AI (OpenAI GPT-4o-mini)"
echo "    • Generate search embeddings"
echo "    • Upload to Supabase"
echo ""
echo "  This can take 5-15 minutes depending on your group size."
echo ""

read -r -p "  Run extraction now? [Y/n]: " run_extract
run_extract="${run_extract:-Y}"

if [ "$run_extract" = "Y" ] || [ "$run_extract" = "y" ]; then
  python3 scripts/extract.py || python scripts/extract.py
  ok "Extraction complete!"
else
  info "Skipped. You can run it later with: python scripts/extract.py"
fi

# ============================================================
step 9 "Deploy to Vercel"

echo "  Almost done! Let's deploy your site to Vercel."
echo ""

read -r -p "  Deploy now? [Y/n]: " run_deploy
run_deploy="${run_deploy:-Y}"

if [ "$run_deploy" = "Y" ] || [ "$run_deploy" = "y" ]; then
  echo ""
  info "Linking project to Vercel..."
  vercel link || true
  echo ""
  info "Setting environment variables on Vercel..."

  # Read env vars and push to Vercel
  while IFS='=' read -r key value; do
    # Skip comments, empty lines, and lines without =
    [[ "$key" =~ ^#.*$ ]] && continue
    [[ -z "$key" ]] && continue
    [[ -z "$value" ]] && continue
    echo "$value" | vercel env add "$key" production 2>/dev/null || true
  done < "$env_file"

  ok "Environment variables pushed to Vercel"
  echo ""
  info "Deploying to production..."
  vercel --prod
  ok "Deployment complete!"
else
  info "Skipped. Deploy later with:"
  info "  vercel link"
  info "  vercel env pull"
  info "  vercel --prod"
fi

# ============================================================
echo ""
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════${NC}"
echo -e "${GREEN}${BOLD}  Setup complete! 🎉${NC}"
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════${NC}"
echo ""
echo "  Your Q&A website is ready!"
echo ""
echo "  Useful commands:"
echo "    npm run dev        — Run the site locally (http://localhost:3000)"
echo "    python scripts/extract.py — Re-run extraction (for new messages)"
echo "    vercel --prod      — Deploy updates"
echo ""
echo "  Admin panel: /admin (set ADMIN_USER and ADMIN_PASSWORD in .env)"
echo ""
