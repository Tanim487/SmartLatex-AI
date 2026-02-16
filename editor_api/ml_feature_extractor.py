from .models import TextFormatPattern

def extract_features_and_save(json_data):
    """Reads the JSON tree and saves the formatting patterns for ML training."""
    root = json_data.get("root", {})
    children = root.get("children", [])

    for node in children:
        node_type = node.get("type")

        # We only care about block-level formats (Headings vs Paragraphs)
        if node_type in ["paragraph", "heading"]:
            
            # Extract the raw text from inside the block
            block_text = "".join([child.get("text", "") for child in node.get("children", []) if child.get("type") == "text"])

            # Skip empty lines, they don't help the ML model
            if not block_text.strip():
                continue 

            # --- FEATURE ENGINEERING ---
            # Feature 1: How many words are in this block?
            word_count = len(block_text.split())
            
            # Feature 2: Does it start with a capital letter?
            is_capitalized = block_text[0].isupper() if block_text else False

            # --- THE LABEL ---
            # What format did the user actually choose?
            label = "paragraph"
            if node_type == "heading":
                label = node.get("tag", "heading") # Gets 'h1' or 'h2'

            # Save this pattern to the database!
            TextFormatPattern.objects.create(
                raw_text=block_text,
                word_count=word_count,
                is_capitalized=is_capitalized,
                format_label=label
            )