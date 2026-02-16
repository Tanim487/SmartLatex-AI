from django.db import models

class Document(models.Model):
    content = models.JSONField(default=dict) 
    last_updated = models.DateTimeField(auto_now=True) 

    def __str__(self):
        return f"Document updated at {self.last_updated}"

# --- NEW ML MODEL ---
class TextFormatPattern(models.Model):
    """Stores the specific features of every text block you write to train the ML model."""
    raw_text = models.TextField()
    
    # The "Features" (The clues)
    word_count = models.IntegerField()
    is_capitalized = models.BooleanField()
    
    # The "Label" (The answer the ML model needs to learn)
    format_label = models.CharField(max_length=50) # e.g., 'h1', 'h2', 'paragraph'

    def __str__(self):
        return f"[{self.format_label.upper()}] {self.raw_text[:30]}..."