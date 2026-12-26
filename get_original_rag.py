import json

transcript_path = r"C:\Users\mrran\.gemini\antigravity-ide\brain\70b8bdbe-0783-4ec0-92ae-0edc8041f2be\.system_generated\logs\transcript_full.jsonl"
with open(transcript_path, "r", encoding="utf-8") as f:
    for line in f:
        d = json.loads(line)
        if d.get("step_index") == 45:
            print("=== STEP 45 ===")
            print(d.get("content", ""))
        if d.get("step_index") == 47:
            print("=== STEP 47 ===")
            print(d.get("content", ""))
