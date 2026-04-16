"""
WhatsApp Q&A Extraction Pipeline

Downloads the WhatsApp encrypted backup from Google Drive, decrypts it,
extracts Q&A pairs (expert replies linked to original questions via
reply/quote metadata), categorizes them with AI, generates embeddings,
and uploads everything to Supabase.

Prerequisites:
  1. Enable end-to-end encrypted backup in WhatsApp and save the 64-digit key
  2. Run one-time Google auth:  wabdd token your.email@gmail.com
  3. Set GOOGLE_MASTER_TOKEN and WHATSAPP_ENCRYPTION_KEY in .env

Usage:
    pip install -r scripts/requirements.txt
    python scripts/extract.py
"""

import json
import os
import re
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

GOOGLE_MASTER_TOKEN = os.getenv("GOOGLE_MASTER_TOKEN", "")
WHATSAPP_ENCRYPTION_KEY = os.getenv("WHATSAPP_ENCRYPTION_KEY", "")

WHATSAPP_GROUP_NAME = os.getenv("WHATSAPP_GROUP_NAME", "")
EXPERT_PHONES = os.getenv("EXPERT_PHONES", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")

CATEGORIES_STR = os.getenv("CATEGORIES", "")

WORK_DIR = Path("./work")
EXPORT_JSON = WORK_DIR / "export.json"
CHECKPOINT_CATEGORIZED = WORK_DIR / "checkpoint_categorized.json"
CHECKPOINT_EMBEDDED = WORK_DIR / "checkpoint_embedded.json"

DEFAULT_CATEGORIES = [
    "General",
    "Health",
    "Finance",
    "Legal",
    "Family",
    "Technology",
    "Other",
]

NOISE_PATTERNS = [
    r"^(thanks?|thank you|merci|todah?|ok|amen|bravo|super|top|great|excellent|perfect|awesome|parfait|genial|magnifique)\s*[.!]*$",
    r"^(hello|hi|hey|good morning|good evening|bonjour|bonsoir|shalom|chalom)\s*[.!]*$",
    r"^(yes|no|ok|agreed|understood|got it|received|oui|non|d'accord|entendu|compris|recu|bien recu)\s*[.!]*$",
]
NOISE_REGEXES = [re.compile(p, re.IGNORECASE) for p in NOISE_PATTERNS]


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = text.encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^\w\s-]", "", text.lower())
    return re.sub(r"[-\s]+", "-", text).strip("-")


def get_categories() -> list[str]:
    if CATEGORIES_STR:
        return [c.strip() for c in CATEGORIES_STR.split(",") if c.strip()]
    return DEFAULT_CATEGORIES


def _parse_expert_phones() -> list[str]:
    """Parse EXPERT_PHONES (comma-separated) into normalized phone numbers."""
    raw = EXPERT_PHONES.strip()
    if not raw:
        return []
    phones = []
    for p in raw.split(","):
        cleaned = p.strip().replace("+", "").replace(" ", "").replace("-", "")
        if cleaned:
            phones.append(cleaned)
    return phones


def _run_with_progress(cmd: list[str], step_name: str, skip_pattern: str | None = None) -> int:
    process = subprocess.Popen(
        cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )
    skipped = 0
    for line in process.stdout:
        if skip_pattern and skip_pattern in line:
            skipped += 1
            if skipped % 500 == 0:
                print(f"  [{step_name}] ...skipped {skipped} excluded files so far...", flush=True)
            continue
        print(f"  [{step_name}] {line}", end="", flush=True)
    if skipped:
        print(f"  [{step_name}] Skipped {skipped} excluded files total.", flush=True)
    process.wait()
    return process.returncode


def _download_gdrive() -> Path:
    WORK_DIR.mkdir(exist_ok=True)

    existing_dbs = list(Path("backups").glob("*-decrypted/**/msgstore.db")) if Path("backups").exists() else []
    if existing_dbs:
        print(f"\n=== Using previously decrypted database: {existing_dbs[0]} ===")
        return existing_dbs[0]

    print("\n=== Step 1: Downloading backup from Google Drive ===")
    print("  Downloading chat database only (excluding media files)...")
    cmd = [
        "wabdd", "download",
        "--master-token", GOOGLE_MASTER_TOKEN,
        "--exclude", "Media/*",
        "--exclude", "Backups/*",
    ]
    if _run_with_progress(cmd, "download", skip_pattern="Skipping") != 0:
        print("  Error during download.")
        print("  Make sure you ran: wabdd token your.email@gmail.com")
        sys.exit(1)
    print("  Download complete.")

    print("\n=== Step 2: Decrypting backup ===")
    if not WHATSAPP_ENCRYPTION_KEY:
        print("  Error: WHATSAPP_ENCRYPTION_KEY not set in .env")
        print("  This is the 64-digit key you saved when enabling encrypted backup.")
        sys.exit(1)

    backups_dir = Path("backups")
    backup_dirs = sorted(
        [d for d in backups_dir.iterdir() if d.is_dir()]
    ) if backups_dir.exists() else []
    if not backup_dirs:
        print("  No backup directories found.")
        sys.exit(1)

    cmd = [
        "wabdd", "decrypt",
        "--key", WHATSAPP_ENCRYPTION_KEY,
        "dump", str(backup_dirs[-1]),
    ]
    if _run_with_progress(cmd, "decrypt") != 0:
        print("  Decryption error.")
        sys.exit(1)
    print("  Decryption complete.")

    db_files = []
    for d in [Path("dump"), Path("backups")]:
        if d.exists():
            db_files.extend(d.glob("**/msgstore.db"))
    if not db_files:
        print("  No msgstore.db found after decryption.")
        sys.exit(1)
    print(f"  Found database: {db_files[0]}")
    return db_files[0]


def step_obtain_database() -> Path:
    return _download_gdrive()


def step_export_json(db_path: Path):
    print(f"\n=== Exporting to JSON from {db_path} ===")
    print("  Parsing WhatsApp database (this can take a moment)...")
    WORK_DIR.mkdir(exist_ok=True)
    cmd = [
        "wtsexporter", "-a",
        "-d", str(db_path),
        "-j", str(EXPORT_JSON),
        "--no-html",
    ]
    if _run_with_progress(cmd, "export") != 0:
        print("  Error exporting.")
        sys.exit(1)
    size_mb = EXPORT_JSON.stat().st_size / (1024 * 1024)
    print(f"  Exported to {EXPORT_JSON} ({size_mb:.1f} MB)")


def step_parse_and_filter(data: dict) -> list[dict]:
    """Filter to target group, identify Q&A pairs, filter noise."""
    print("\n=== Parsing Q&A pairs ===")

    target_chat = None
    for chat_id, chat_data in data.items():
        chat_name = chat_data.get("name", "") or ""
        if WHATSAPP_GROUP_NAME.lower() in chat_name.lower():
            target_chat = chat_data
            print(f"  Found group: {chat_name}")
            break

    if not target_chat:
        print(f"  Group '{WHATSAPP_GROUP_NAME}' not found in export.")
        print("  Available chats:")
        for cid, cdata in data.items():
            print(f"    - {cdata.get('name') or cid}")
        sys.exit(1)

    messages = target_chat.get("messages", {})
    if isinstance(messages, list):
        msg_dict = {str(i): m for i, m in enumerate(messages)}
    else:
        msg_dict = messages

    expert_nums = _parse_expert_phones()

    def is_expert(sender: str) -> bool:
        cleaned = sender.replace("+", "").replace(" ", "").replace("-", "")
        return any(num in cleaned for num in expert_nums)

    def is_noise(text: str) -> bool:
        if not text or len(text.strip()) < 10:
            return True
        stripped = text.strip()
        if "media is missing" in stripped.lower():
            return True
        if stripped.startswith("http://") or stripped.startswith("https://"):
            return True
        for regex in NOISE_REGEXES:
            if regex.match(stripped):
                return True
        return False

    key_id_map = {}
    for msg_id, msg in msg_dict.items():
        kid = msg.get("key_id")
        if kid:
            key_id_map[kid] = msg_id

    asker_counter: dict[str, int] = {}

    def anonymize(phone: str | None) -> str | None:
        if not phone:
            return None
        if phone not in asker_counter:
            asker_counter[phone] = len(asker_counter) + 1
        return f"User #{asker_counter[phone]}"

    qa_pairs = []
    for msg_id, msg in msg_dict.items():
        sender = msg.get("sender") or ""
        if not sender or not is_expert(sender):
            continue

        reply_key = msg.get("reply")
        quoted_data = msg.get("quoted_data")
        if not reply_key and not quoted_data:
            continue

        answer_text = msg.get("data") or ""
        if not answer_text or not isinstance(answer_text, str):
            continue

        if reply_key and reply_key in key_id_map:
            orig_id = key_id_map[reply_key]
            orig_msg = msg_dict[orig_id]
            question_text = orig_msg.get("data") or ""
            asker = orig_msg.get("sender") or None
            asked_at = orig_msg.get("timestamp") or None
        elif quoted_data and isinstance(quoted_data, str) and len(quoted_data.strip()) > 5:
            question_text = quoted_data
            asker = None
            asked_at = None
        else:
            continue

        if not question_text or not isinstance(question_text, str):
            continue

        if is_noise(question_text) or is_noise(answer_text):
            continue

        stable_id = msg.get("key_id") or str(msg_id)
        qa_pairs.append({
            "whatsapp_msg_id": stable_id,
            "question_text": question_text.strip(),
            "answer_text": answer_text.strip(),
            "asker_name": anonymize(asker),
            "asked_at": asked_at,
            "answered_at": msg.get("timestamp"),
        })

    print(f"  Found {len(qa_pairs)} Q&A pairs after rule-based filtering.")
    return qa_pairs


def _normalize_for_dedup(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("<br>", " ").replace("<br/>", " ")).strip()[:200]


def _openai_client():
    from openai import OpenAI
    return OpenAI(api_key=OPENAI_API_KEY)


def _supabase_client():
    from supabase import create_client
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)


def step_categorize_and_filter(qa_pairs: list[dict]) -> tuple[list[dict], list[dict]]:
    """Use OpenAI to filter noise and categorize each Q&A pair.
    Returns (relevant_pairs, rejected_pairs)."""
    print("\n=== Categorizing with LLM ===")

    client = _openai_client()
    categories = get_categories()
    categories_str = ", ".join(categories)
    results = []
    rejected = []
    batch_size = 5
    total_batches = (len(qa_pairs) + batch_size - 1) // batch_size
    print(f"  {len(qa_pairs)} pairs to process in {total_batches} batches...")

    for i in range(0, len(qa_pairs), batch_size):
        batch = qa_pairs[i: i + batch_size]
        batch_num = i // batch_size + 1
        print(f"  Batch {batch_num}/{total_batches} ({i + len(batch)}/{len(qa_pairs)} pairs)...", end="\r")
        batch_prompts = []

        for j, qa in enumerate(batch):
            batch_prompts.append(
                f"--- Q&A #{j+1} ---\n"
                f"Question: {qa['question_text'][:500]}\n"
                f"Answer: {qa['answer_text'][:500]}"
            )

        prompt = (
            "You are an expert classifier. For each Q&A below, determine:\n"
            "1) If it's a real Q&A (relevant=true) or noise "
            "(thanks, greetings, off-topic, admin → relevant=false)\n"
            f"2) If relevant, classify into one of: [{categories_str}]\n"
            "If none fits, use the closest or suggest a new one.\n\n"
            "Reply ONLY with a JSON array:\n"
            '[{"relevant": true/false, "category": "..."}, ...]\n\n'
            + "\n\n".join(batch_prompts)
        )

        try:
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0,
            )
            text = response.choices[0].message.content.strip()
            text = re.sub(r"^```json\s*", "", text)
            text = re.sub(r"\s*```$", "", text)
            parsed = json.loads(text)

            for j, qa in enumerate(batch):
                if j < len(parsed) and parsed[j].get("relevant", False):
                    qa["category"] = parsed[j].get("category", categories[-1])
                    results.append(qa)
                else:
                    rejected.append(qa)
        except Exception as e:
            print(f"  LLM error on batch {batch_num}: {e}")
            for qa in batch:
                qa["category"] = categories[-1]
                results.append(qa)

        time.sleep(0.3)

    print(f"  Kept {len(results)} relevant Q&A pairs after LLM filtering.")
    print(f"  Rejected {len(rejected)} pairs as noise.")
    return results, rejected


def step_generate_embeddings(qa_pairs: list[dict]) -> list[dict]:
    print("\n=== Generating embeddings ===")

    client = _openai_client()
    batch_size = 50

    for i in range(0, len(qa_pairs), batch_size):
        batch = qa_pairs[i: i + batch_size]
        texts = [f"{qa['question_text']}\n{qa['answer_text']}" for qa in batch]
        response = client.embeddings.create(model="text-embedding-3-small", input=texts)
        for j, embedding_data in enumerate(response.data):
            batch[j]["embedding"] = embedding_data.embedding
        print(f"  Embedded {min(i + batch_size, len(qa_pairs))}/{len(qa_pairs)}")

    return qa_pairs


def _store_rejected(client, rejected_pairs: list[dict]):
    """Insert LLM-rejected pairs as hidden so they won't be re-processed."""
    print(f"\n  Storing {len(rejected_pairs)} rejected pairs as hidden...")
    stored = 0
    for qa in rejected_pairs:
        row = {
            "question_text": qa["question_text"],
            "answer_text": qa["answer_text"],
            "whatsapp_msg_id": qa["whatsapp_msg_id"],
            "hidden": True,
        }
        try:
            client.table("questions").insert(row).execute()
            stored += 1
        except Exception:
            pass
    print(f"  Stored {stored} rejected pairs as hidden.")


def _fetch_existing(client) -> tuple[set[str], set[str]]:
    """Paginated fetch of all existing WhatsApp msg IDs and question texts."""
    existing_ids: set[str] = set()
    existing_questions: set[str] = set()
    page_size = 1000
    offset = 0
    while True:
        resp = (
            client.table("questions")
            .select("whatsapp_msg_id, question_text")
            .eq("source", "whatsapp")
            .range(offset, offset + page_size - 1)
            .execute()
        )
        for r in resp.data:
            if r["whatsapp_msg_id"]:
                existing_ids.add(r["whatsapp_msg_id"])
            if r.get("question_text"):
                existing_questions.add(_normalize_for_dedup(r["question_text"]))
        if len(resp.data) < page_size:
            break
        offset += page_size
    return existing_ids, existing_questions


def step_upsert_to_supabase(qa_pairs: list[dict]):
    print("\n=== Upserting to Supabase ===")

    client = _supabase_client()

    existing_ids, existing_questions = _fetch_existing(client)

    new_pairs = [
        qa for qa in qa_pairs
        if qa["whatsapp_msg_id"] not in existing_ids
        and _normalize_for_dedup(qa["question_text"]) not in existing_questions
    ]
    print(f"  {len(new_pairs)} new pairs to insert ({len(qa_pairs) - len(new_pairs)} already exist)")

    if not new_pairs:
        print("  Nothing new to insert.")
        return

    categories_resp = client.table("categories").select("*").execute()
    cat_map = {c["name"]: c["id"] for c in categories_resp.data}

    for qa in new_pairs:
        cat_name = qa.get("category", "Other")
        if cat_name not in cat_map:
            slug = slugify(cat_name)
            result = client.table("categories").insert({"name": cat_name, "slug": slug}).execute()
            cat_map[cat_name] = result.data[0]["id"]
            print(f"  Created new category: {cat_name}")
        qa["category_id"] = cat_map[cat_name]

    from datetime import datetime, timezone

    def _to_iso(val):
        if val is None:
            return None
        try:
            ts = float(val)
            return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()
        except (ValueError, TypeError, OSError):
            return val

    inserted = 0
    for qa in new_pairs:
        row = {
            "question_text": qa["question_text"],
            "answer_text": qa["answer_text"],
            "asker_name": qa.get("asker_name"),
            "asked_at": _to_iso(qa.get("asked_at")),
            "answered_at": _to_iso(qa.get("answered_at")),
            "whatsapp_msg_id": qa["whatsapp_msg_id"],
            "category_id": qa["category_id"],
            "embedding": qa["embedding"],
            "source": "whatsapp",
        }
        try:
            client.table("questions").insert(row).execute()
            inserted += 1
        except Exception as e:
            print(f"  Error inserting {qa['whatsapp_msg_id']}: {e}")

    print(f"  Inserted {inserted} Q&A pairs.")


def main():
    print("=" * 60)
    print("wa2site — WhatsApp Q&A Extraction Pipeline")
    print("=" * 60)

    missing = []
    if not GOOGLE_MASTER_TOKEN:
        missing.append("GOOGLE_MASTER_TOKEN")
    if not WHATSAPP_ENCRYPTION_KEY:
        missing.append("WHATSAPP_ENCRYPTION_KEY")
    if not WHATSAPP_GROUP_NAME:
        missing.append("WHATSAPP_GROUP_NAME")
    if not EXPERT_PHONES:
        missing.append("EXPERT_PHONES")
    if not OPENAI_API_KEY:
        missing.append("OPENAI_API_KEY")
    if not SUPABASE_URL:
        missing.append("SUPABASE_URL")
    if not SUPABASE_SERVICE_KEY:
        missing.append("SUPABASE_SERVICE_KEY")
    if missing:
        print(f"Missing required env vars: {', '.join(missing)}")
        print("Set them in .env file or environment.")
        sys.exit(1)

    expert_nums = _parse_expert_phones()
    print(f"  Expert phone(s): {len(expert_nums)} configured")

    if not EXPORT_JSON.exists():
        db_path = step_obtain_database()
        step_export_json(db_path)
    else:
        print(f"\nUsing existing export: {EXPORT_JSON}")
        print("Delete it to re-extract from backup.\n")

    with open(EXPORT_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)

    qa_pairs = step_parse_and_filter(data)
    if not qa_pairs:
        print("No Q&A pairs found. Check your WHATSAPP_GROUP_NAME and EXPERT_PHONES settings.")
        sys.exit(1)

    sb = _supabase_client()
    existing_ids, existing_questions = _fetch_existing(sb)
    print(f"  Found {len(existing_ids)} existing WhatsApp entries in database.")

    before = len(qa_pairs)
    qa_pairs = [
        qa for qa in qa_pairs
        if qa["whatsapp_msg_id"] not in existing_ids
        and _normalize_for_dedup(qa["question_text"]) not in existing_questions
    ]
    if before > len(qa_pairs):
        print(f"  Skipped {before - len(qa_pairs)} pairs already in database.")
    if not qa_pairs:
        print("\n  All Q&A pairs already in database. Nothing new to process.")
        print("\n" + "=" * 60)
        print("Pipeline complete! (no new data)")
        print("=" * 60)
        return

    print(f"  {len(qa_pairs)} new pairs to categorize and embed.\n")

    rejected_pairs: list[dict] = []
    if CHECKPOINT_EMBEDDED.exists():
        print(f"  Resuming from embedding checkpoint...")
        with open(CHECKPOINT_EMBEDDED, "r", encoding="utf-8") as f:
            qa_pairs = json.load(f)
        print(f"  Loaded {len(qa_pairs)} already-embedded pairs.\n")
    elif CHECKPOINT_CATEGORIZED.exists():
        print(f"  Resuming from categorization checkpoint...")
        with open(CHECKPOINT_CATEGORIZED, "r", encoding="utf-8") as f:
            qa_pairs = json.load(f)
        print(f"  Loaded {len(qa_pairs)} already-categorized pairs.\n")
        qa_pairs = step_generate_embeddings(qa_pairs)
        with open(CHECKPOINT_EMBEDDED, "w", encoding="utf-8") as f:
            json.dump(qa_pairs, f, ensure_ascii=False)
    else:
        qa_pairs, rejected_pairs = step_categorize_and_filter(qa_pairs)
        if not qa_pairs and not rejected_pairs:
            print("All Q&A pairs were filtered out as noise.")
            sys.exit(1)
        if qa_pairs:
            with open(CHECKPOINT_CATEGORIZED, "w", encoding="utf-8") as f:
                json.dump(qa_pairs, f, ensure_ascii=False)
            qa_pairs = step_generate_embeddings(qa_pairs)
            with open(CHECKPOINT_EMBEDDED, "w", encoding="utf-8") as f:
                json.dump(qa_pairs, f, ensure_ascii=False)

    if qa_pairs:
        step_upsert_to_supabase(qa_pairs)

    if rejected_pairs:
        _store_rejected(sb, rejected_pairs)

    CHECKPOINT_CATEGORIZED.unlink(missing_ok=True)
    CHECKPOINT_EMBEDDED.unlink(missing_ok=True)

    print("\n" + "=" * 60)
    print("Pipeline complete!")
    print("=" * 60)


if __name__ == "__main__":
    main()
