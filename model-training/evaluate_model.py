import csv
import random
import re
import string
from collections import Counter

from datasets import load_dataset
from openai import OpenAI
from rouge_score import rouge_scorer

ALL_LLM_MODELS = ["qwen3:4b", "qwen-assistant"]

CHATBOT_SAMPLES = 50
QUIZ_SAMPLES = 50
SUMMARY_SAMPLES = 20
FLASHCARD_SAMPLES = 20
FILL_BLANK_SAMPLES = 20

random.seed(42)

client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama", timeout=300)

SYSTEM_PROMPT = "You are a helpful AI learning assistant. Answer using the provided document context and follow the requested output format exactly."
CANNOT_FIND_ANSWER = "I couldn't find the answer from your document. Please try to check your material again. Thank you"


# Quiz Prompt Function
def quiz_prompt(text, n):
    """
    This function builds the quiz prompt, which is the same prompt used in training and in the app.
    The parameter text is the study text that the quiz questions are made from.
    The parameter n is the number of multiple choice questions to generate.
    It returns the prompt as a string that is ready to send to the model.
    """

    return f"""Generate exactly {n} multiple choice questions from the following text.

    Format each queston as:
    Q: [Question]
    Q1: [Option 1]
    Q2: [option 2]
    Q3: [Option 3]
    Q4: [Option 4]
    C: [Correct option - exactly as written above]
    E: [Brief explanation]
    D: [Difficulty: easy, medium, or hard]
    H: [Hint - A helpful tip or clue that points the learner in the right direction. The hint should guide thinking without revealing the answer directly. Example hint: "Think about the order of operations" or "Remember that arrays are zero-indexed"]
    T: [Short topic name this question belongs to, e.g. "React Hooks", "Data Types", "Sorting Algorithms"]

    Seperate questions with "---"

    Text:
    {text}"""


# Summary Prompt Function
def summary_prompt(text):
    """
    This function builds the summary prompt, which is the same prompt used in training and in the app.
    The parameter text is the study text that needs to be summarised.
    It returns the prompt as a string that is ready to send to the model.
    """

    return f"""Provide a brief summary of the following text,
    highlighting the key concept, main ideas, and important points. Please keep the summary clear and well structured.


    Text:
    {text}"""


# Chatbot Prompt Function
def chatbot_prompt(context, question):
    """
    This function builds the chatbot prompt, which is the same prompt used in training and in the app.
    The parameter context is the document chunks that the model should answer from.
    The parameter question is the question asked by the user.
    It returns the prompt as a string that is ready to send to the model.
    """

    return f"""Based on the following context from a document, analyse the context and answer the user's question.
    If the answer is not in the context, say so.


    Context:
    {context}

    Question:
    {question}

    Answer:"""


# Flashcard Prompt Function
def flashcard_prompt(text, n):
    """
    This function builds the flashcard prompt, which is the same prompt used in training and in the app.
    The parameter text is the study text that the flashcards are made from.
    The parameter n is the number of flashcards to generate.
    It returns the prompt as a string that is ready to send to the model.
    """

    return f"""Generate exactly {n} educational flashcards from the following text.

    Format each flashcards as:
    Q: [Clear, specific questions]
    A: [Concise, accurate answer]
    D: [Difficulty level: easy, medium or hard]

    Seperate each flashcards with "---"

    Text:
    {text}"""

# Fill-In-The-Blank Prompt Function
def fill_in_the_blank_prompt(text, n):
    """
    This function builds the fill-in-the-blank prompt, which is the same prompt used in training and in the app.
    The parameter text is the study text that the questions are made from.
    The parameter n is the number of fill-in-the-blank questions to generate.
    It returns the prompt as a string that is ready to send to the model.
    """

    return f"""Generate exactly {n} fill-in-the-blank paragraph questions from the following text.
    Each question should be 2-4 sentences long and contain 2 to 4 blanks.

    Format each question as:
    P: [Paragraph text with each blank written inline as {{{{1}}}}, {{{{2}}}}, {{{{3}}}}... in the order they appear]
    B1: [The exact word/phrase that correctly fills blank {{{{1}}}}]
    B2: [The exact word/phrase that correctly fills blank {{{{2}}}}]
    B3: [The exact word/phrase that correctly fills blank {{{{3}}}} - only include as many B lines as there are blanks]
    X: [3 to 5 distractor words/phrases, comma separated, that are plausible but WRONG for every blank in this question]
    E: [Brief explanation]
    D: [Difficulty: easy, medium, or hard]
    H: [Hint - A helpful tip that points the learner in the right direction without revealing the answer]
    T: [Short topic name this question belongs to, e.g. "React Hooks", "Data Types", "Sorting Algorithms"]

    Seperate questions with "---"

    Text:
    {text}"""


def build_chunk_context(chunks):
    """
    This function joins the document chunks into one context and labels each chunk with its number,
    which is the same layout that the app sends to the chatbot.
    The parameter chunks is a list of document chunks.
    It returns one string that contains all the labelled chunks.
    """

    text = ""

    for i in range(len(chunks)):
        text += f"[Chunk {i + 1}]\n{chunks[i]}\n\n"

    return text.strip()


def ask_llm_model(model, prompt):
    """
    This function sends a prompt to a model that runs in Ollama and returns the answer of the model.
    The parameter model is the name of the Ollama model, such as the base Qwen3 4B model or the fine-tuned qwen-assistant model.
    The parameter prompt is the text that is sent to the model.
    It returns the answer of the model as a string, with the thinking section removed.
    """
    response = client.chat.completions.create(
        model = model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        #Set temperature to 0 so that the same answer every run, so results are repeatable
        temperature = 0,
        max_tokens = 3000,
    )
    text = response.choices[0].message.content or ""
    # Remove the <think> section, the same as LLMClient.js
    return re.sub(r"<think>[\s\S]*?</think>", "", text).strip()



def normalize_text(text):
    """
    This function cleans a text so that two answers can be compared word by word.
    It changes the text to lowercase, removes the punctuation and the words a, an and the, and then splits the text into words.
    The parameter text is the text that needs to be cleaned.
    It returns a list of the cleaned words.
    """
    text = text.lower()
    text = "".join(character for character in text if character not in string.punctuation)
    text = re.sub(r"\b(a|an|the)\b", " ", text)

    return text.split()


def calculate_precision_recall_f1(prediction, reference):
    """
    This function compares the answer of the model with the correct answer word by word, which is the method used by SQuAD.
    Precision shows how many words in the answer of the model are correct.
    Recall shows how many words of the correct answer are covered by the model.
    F1 is the balance between precision and recall.
    The parameter prediction is the answer given by the model.
    The parameter reference is the correct answer from the dataset.
    It returns the precision, the recall and the F1 score, and each of them is a number between 0 and 1.
    """
    pred_words = normalize_text(prediction)
    ref_words = normalize_text(reference)
    """
    Counter(pred_words) -> {"cat": 1, "sat": 1, "on": 1, "mat": 2}
    Counter(ref_words) -> {"cat": 1, "sat": 1, "on": 1, "red": 1, "mat": 1}
    """
    common_words = sum((Counter(pred_words) & Counter(ref_words)).values())

    if common_words == 0:
        return 0.0, 0.0, 0.0

    precision = common_words / len(pred_words)
    recall = common_words / len(ref_words)
    f1 = 2 * precision * recall / (precision + recall)

    return precision, recall, f1


def is_chatbot_answer_not_found(response):
    """
    This function checks whether the model said that the answer is not in the document.
    It does this by looking for phrases such as couldn't find or not mentioned in the answer.
    The parameter response is the answer given by the model.
    It returns True if the model said that the answer was not found, and False otherwise.
    """
    text = response.lower()
    phrases = ["couldn't find", "could not find", "not in the context", "not mentioned",
               "does not contain", "doesn't contain", "not provided", "no information"]
    
    return any(p in text for p in phrases)


def split_questions_blocks(response):
    """
    This function splits the answer of the model into blocks at every line of three dashes,
    and turns each block into a dictionary of its labelled lines, such as the question, the answer and the difficulty.
    The parameter response is the answer of the model, such as several flashcards separated by three dashes.
    It returns a list that contains one dictionary for each block.
    """
    questions_blocks = []

    for block in response.split("---"):
        fields = {}

        """
        block.splitlines() -> ["Q: What is CPU?", "A: Central Processing Unit", "D: easy"]
        """
        for line in block.splitlines():
            match = re.match(r"^\s*([A-Z]\d*):\s*(.+)", line)
            if match:
                '''
                {"Q": "What is CPU?", "A": "Central Processing Unit", "D": "easy"}
                '''
                fields[match.group(1)] = match.group(2).strip()

        if fields:
            questions_blocks.append(fields)

    return questions_blocks


def is_words_found_in_text(answer, source_text):
    """
    This function measures how much of an answer comes from the source text, so that made-up answers can be detected.
    The parameter answer is the answer written by the model.
    The parameter source_text is the study text that was given to the model.
    It returns the fraction of the words in the answer that are found in the source text.
    A value of 1.0 means the answer is fully taken from the text, and a value of 0.0 means none of it is.
    """
    answer_words = normalize_text(answer)
    source_words = set(normalize_text(source_text))

    if not answer_words:
        return 0.0

    return sum(1 for word in answer_words if word in source_words) / len(answer_words)


def check_quiz(response):
    """
    This function checks whether a generated quiz question can be used by the app.
    A valid question has all the required lines for the question, the four options, the correct answer,
    the explanation, the difficulty, the hint and the topic. The correct answer must be one of the four options,
    and the difficulty must be easy, medium or hard.
    The parameter response is the quiz question generated by the model.
    It returns True if the quiz question is valid, and False otherwise.
    """
    fields = {}
    for line in response.splitlines():
        match = re.match(r"^\s*(Q[1-4]?|C|E|D|H|T):\s*(.+)", line)

        if match:
            fields[match.group(1)] = match.group(2).strip()

    required = ["Q", "Q1", "Q2", "Q3", "Q4", "C", "E", "D", "H", "T"]

    if any(key not in fields for key in required):
        return False

    options = [fields["Q1"], fields["Q2"], fields["Q3"], fields["Q4"]]
    return fields["C"] in options and fields["D"].lower() in ["easy", "medium", "hard"]


def check_flashcards(response, source_text, requested):
    """
    This function checks the generated flashcards.
    It counts how many flashcards follow the required format with a question, an answer and a difficulty,
    and measures how much of each valid answer comes from the source text.
    The parameter response is the flashcards generated by the model.
    The parameter source_text is the study text that the flashcards were made from.
    The parameter requested is the number of flashcards that were asked for.
    It returns two values. The first value is the number of valid flashcards divided by the number requested.
    The second value is a list of scores that show how much of each valid answer comes from the source text.
    """
    valid_cards = 0
    grounded = []

    for card in split_questions_blocks(response):
        if card.get("Q") and card.get("A") and card.get("D", "").lower() in ["easy", "medium", "hard"]:
            valid_cards += 1
            grounded.append(is_words_found_in_text(card["A"], source_text))

    return min(valid_cards, requested) / requested, grounded


def check_fill_in_blanks(response, source_text, requested):
    """
    This function checks the generated fill-in-the-blank questions.
    A valid question has a correct answer for every numbered blank, has at least three distractors,
    and does not use a correct answer as a distractor. For each valid question, it also checks whether
    each blank answer appears in the source text.
    The parameter response is the fill-in-the-blank questions generated by the model.
    The parameter source_text is the study text that the questions were made from.
    The parameter requested is the number of questions that were asked for.
    It returns two values. The first value is the number of valid questions divided by the number requested.
    The second value is a list that contains 1.0 for each blank answer found in the text and 0.0 for each one that is not found.
    """
    valid_questions = 0
    grounded = []

    for question in split_questions_blocks(response):
        paragraph = question.get("P", "")
        blank_count = len(re.findall(r"\{\{\d+\}\}", paragraph))
        answers = [question[f"B{i}"] for i in range(1, blank_count + 1) if f"B{i}" in question]
        distractors = [d.strip().lower() for d in question.get("X", "").split(",") if d.strip()]

        is_valid = (blank_count >= 1
                    and len(answers) == blank_count                          # every {{n}} has a Bn
                    and len(distractors) >= 3                                # enough wrong options
                    and not any(a.lower() in distractors for a in answers))  # no answer hidden in distractors
        
        if is_valid:
            valid_questions += 1

            for answer in answers:
                grounded.append(1.0 if is_words_found_in_text(answer, source_text) else 0.0)
                
    return min(valid_questions, requested) / requested, grounded


def average(values):
    """
    This function calculates the average of a list of numbers.
    The parameter values is the list of numbers to average.
    It returns the average, or 0.0 if the list is empty.
    """
    if len(values) == 0:
        return 0.0

    return sum(values) / len(values)



def load_test_data():
    """
    This function loads the unseen test data for every feature.
    Only the test and validation splits are used, so the model never saw these examples during training.
    The data is loaded once and shared by both models.
    This function does not take any parameter.
    It returns a dictionary that contains the test cases for the chatbot, quiz, summary, flashcard and fill-in-the-blank features.
    """
    print("Loading the test datasets...")

    # Chatbot with questions that can be answered from the document
    chat_question_can_answer = load_dataset("neural-bridge/rag-dataset-12000", split="test")
    chat_question_can_answer = chat_question_can_answer.filter(lambda r: r["answer"] and r["context"] and len(r["context"]) <= 3000)
    all_contexts = list(chat_question_can_answer["context"])
    chat_question_can_answer = chat_question_can_answer.shuffle(seed=42).select(range(CHATBOT_SAMPLES))

    chat_text = []
    for row in chat_question_can_answer:
        chunks = [row["context"]] + random.sample(all_contexts, 2)
        random.shuffle(chunks)

        chat_text.append({
            "prompt": chatbot_prompt(build_chunk_context(chunks), row["question"]),
            "answer": row["answer"],
            "in_document": True,
        })

    # Chatbot with questions that cannot be answered from the document
    chat_question_cannot_answer = load_dataset("rajpurkar/squad_v2", split="validation")
    chat_question_cannot_answer = chat_question_cannot_answer.filter(lambda r: len(r["answers"]["text"]) == 0)
    chat_question_cannot_answer = chat_question_cannot_answer.shuffle(seed=42).select(range(CHATBOT_SAMPLES))

    for row in chat_question_cannot_answer:
        chunks = [row["context"]] + random.sample(all_contexts, 2)
        random.shuffle(chunks)

        chat_text.append({
            "prompt": chatbot_prompt(build_chunk_context(chunks), row["question"]),
            "answer": CANNOT_FIND_ANSWER,
            "in_document": False,
        })

    # Generate Quiz Question
    quiz_question = load_dataset("allenai/sciq", split="test")
    quiz_question = quiz_question.filter(lambda r: len(r["support"]) > 100).shuffle(seed=42).select(range(QUIZ_SAMPLES))
    quiz_text = [quiz_prompt(row["support"], 1) for row in quiz_question]

    # Generate Summary
    list_summary = load_dataset("ccdv/arxiv-summarization", split="test", streaming=True)
    summary_text = []

    for row in list_summary:
        if "@xmath" in row["abstract"]:
            continue

        summary_text.append({
            "prompt": summary_prompt(row["article"][:6000]),
            "reference": " ".join(row["abstract"].split()),
        })

        if len(summary_text) == SUMMARY_SAMPLES:
            break
    
    # Generate Flashcards
    list_flashcards = load_dataset("rajpurkar/squad", split="validation")
    paragraphs = list(dict.fromkeys(list_flashcards["context"]))
    flashcard_texts = random.sample(paragraphs, FLASHCARD_SAMPLES)

    # Generate Fill-in-the-Blank
    list_fill_in_blanks = load_dataset("ehovy/race", "all", split="test")
    articles = list(dict.fromkeys(list_fill_in_blanks["article"]))
    fill_blank_texts = []
    chosen_articles = random.sample(articles, FILL_BLANK_SAMPLES)

    for article in chosen_articles:
        clean_article = " ".join(article.split())
        fill_blank_texts.append(clean_article[:700])


    return {"chat": chat_text, "quiz": quiz_text, "summary": summary_text,
            "flashcard": flashcard_texts, "fill_blank": fill_blank_texts}



def evaluate_llm_model(model, data):
    """
    This function runs every test on one model and calculates its scores.
    The tests cover the chatbot answers, the not in document detection, the quiz, the summary,
    the flashcards and the fill-in-the-blank questions.
    The parameter model is the name of the Ollama model to test.
    The parameter data is the test cases returned by the load_test_data function.
    It returns a dictionary that contains the model name and the score of every metric.
    """
    print(f"\n===== Evaluating {model} =====")
    results = { "model": model }

    # Evaluate Chatbot with CAN and CANNOT answer questions
    true_positive = 0
    false_positive = 0
    false_negative = 0
    true_negative = 0

    precisions, recalls, f1s = [], [], []

    for i, case in enumerate(data["chat"]):
        response = ask_llm_model(model, case["prompt"])

        predicted_answer_not_found = is_chatbot_answer_not_found(response)
        actual_answer_not_found = not case["in_document"]

        if predicted_answer_not_found and actual_answer_not_found:
            true_positive += 1

        elif predicted_answer_not_found and not actual_answer_not_found:
            false_positive += 1

        elif not predicted_answer_not_found and actual_answer_not_found:
            false_negative += 1

        else:
            true_negative += 1

        if case["in_document"]:
            precision, recall, f1 = calculate_precision_recall_f1(response, case["answer"])
            precisions.append(precision)
            recalls.append(recall)
            f1s.append(f1)

    results["chat_can_answer_precision"] = average(precisions)
    results["chat_can_answer_recall"] = average(recalls)
    results["chat_can_answer_f1"] = average(f1s)

    # Precision: When the chatbot said "not found", how often was it right?
    if true_positive + false_positive == 0:
        cannot_answer_precision = 0.0
    else:
        cannot_answer_precision = true_positive / (true_positive + false_positive)

    # Recall: Out of all questions with no answer in the document, how many did the chatbot catch?
    if true_positive + false_negative == 0:
        cannot_answer_recall = 0.0
    else:
        cannot_answer_recall = true_positive / (true_positive + false_negative)

    # F1: Balance of precision and recall
    if cannot_answer_precision + cannot_answer_recall == 0:
        cannot_answer_f1 = 0.0
    else:
        cannot_answer_f1 = (2 * cannot_answer_precision * cannot_answer_recall
                            / (cannot_answer_precision + cannot_answer_recall))

    # Accuracy: Out of all 100 questions, how many did the chatbot handle correctly?
    cannot_answer_accuracy = (true_positive + true_negative) / len(data["chat"])

    results["chat_cannot_answer_accuracy"] = cannot_answer_accuracy
    results["chat_cannot_answer_precision"] = cannot_answer_precision
    results["chat_cannot_answer_recall"] = cannot_answer_recall
    results["chat_cannot_answer_f1"] = cannot_answer_f1

    print(f"\n  Confusion matrix: TP={true_positive} FP={false_positive} FN={false_negative} TN={true_negative}")

    # Evaluate Quiz Format
    valid_quiz_questions = 0
    for i, prompt in enumerate(data["quiz"]):

        if check_quiz(ask_llm_model(model, prompt)):
            valid_quiz_questions += 1

    results["valid_quiz_format"] = valid_quiz_questions / len(data["quiz"])
    print()

    # Evaluate Summary with ROUGE
    """
    ROUGE stands for Recall-Oriented Understudy for Gisting Evaluation. 
    It's the standard metric for judging AI-generated summaries. 
    It compares the model's summary with a human-written summary
    """
    rouge_scorer = rouge_scorer.RougeScorer(["rouge1", "rougeL"], use_stemmer=True)
    # ROUGE-1 counts single words that appear in both summaries, ignoring word order.
    rouge1 = []
    # ROUGE-L finds the longest run of words that appear in the same order in human's and model's summaries
    rougeL = []

    for i, case in enumerate(data["summary"]):
        scores = rouge_scorer.score(case["reference"], ask_llm_model(model, case["prompt"]))
        rouge1.append(scores["rouge1"].fmeasure)
        rougeL.append(scores["rougeL"].fmeasure)

    results["summary_rouge1"] = average(rouge1)
    results["summary_rougeL"] = average(rougeL)
    print()

    # Evaluate Flashcards
    valid_flashcard = []
    flashcard_answers = []
    
    for i, text in enumerate(data["flashcard"]):
        rate, scores = check_flashcards(ask_llm_model(model, flashcard_prompt(text, 5)), text, 5)
        valid_flashcard.append(rate)
        flashcard_answers.extend(scores)

    results["flashcard_format_valid"] = average(valid_flashcard)
    results["flashcard_answer_from_text"] = average(flashcard_answers)
    print()

    # Evaluate Fill-in-the-blank
    valid_fill_in_the_blank = []
    fill_in_the_blank_answers = []

    for i, text in enumerate(data["fill_blank"]):
        rate, scores = check_fill_in_blanks(ask_llm_model(model, fill_in_the_blank_prompt(text, 2)), text, 2)
        valid_fill_in_the_blank.append(rate)
        fill_in_the_blank_answers.extend(scores)
    
    results["fill_in_the_blank_format_valid"] = average(valid_fill_in_the_blank)
    results["fill_in_the_blank_answer_in_text"] = average(fill_in_the_blank_answers)
    print()

    return results



if __name__ == "__main__":
    data = load_test_data()
    all_results = []

    for model in ALL_LLM_MODELS:
        model_result = evaluate_llm_model(model, data)
        all_results.append(model_result)

    metrics = []
    for key in all_results[0]:
        if key != "model":
            metrics.append(key)

    # Print the header row for qwen3:4b & qwen-assistant
    header = "\n" + "Metric".ljust(30)
    for result in all_results:
        header += result["model"].ljust(18)
    print(header)

    for metric in metrics:
        row = metric.ljust(30)
        for result in all_results:
            row += f"{result[metric]:.3f}".ljust(18)
        print(row)

    # Save to CSV file
    with open("evaluation_results.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["model"] + metrics)
        writer.writeheader()
        writer.writerows(all_results)

    print("\nThe evaluation results have been saved to evaluation_results.csv")