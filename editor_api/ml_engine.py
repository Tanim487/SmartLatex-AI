import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from .models import TextFormatPattern

def predict_format(text):
    """Takes raw text and predicts formatting with a confidence score."""
    
    # 1. Fetch historical patterns from your SQLite database
    data = TextFormatPattern.objects.all().values()
    
    # SAFETY CHECK: If you haven't typed enough yet, don't guess
    # I increased this to 10 so the AI has a better "education" first
    if len(data) < 10:
        return "Learning...", 0.0

    # 2. Prepare the data for the Random Forest
    df = pd.DataFrame(data)
    X = df[['word_count', 'is_capitalized']]
    y = df['format_label']

    # 3. Train the Model
    model = RandomForestClassifier(n_estimators=10)
    model.fit(X, y)

    # 4. Prepare the current text features
    new_word_count = len(text.split())
    new_is_cap = text[0].isupper() if text else False
    
    # Create the DataFrame to avoid that "UserWarning" about feature names
    input_df = pd.DataFrame([[new_word_count, new_is_cap]], 
                            columns=['word_count', 'is_capitalized'])

    # 5. Get the Prediction AND the Probability (Confidence)
    # predict_proba returns a list of percentages for each possible format
    probabilities = model.predict_proba(input_df)[0] 
    confidence = max(probabilities) # Take the highest percentage
    prediction = model.predict(input_df)[0]
    
    return prediction, confidence