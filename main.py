from curses import flash
from fastapi import FastAPI, UploadFile, File, HTTPException
from io import BytesIO
from pydantic import BaseModel
from openai import OpenAI
import os
from dotenv import load_dotenv
from typing import List
import re
import pdfplumber
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

origins = [
    "http://localhost:5173",
]

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,    
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



class FlashCard(BaseModel):
    question: str
    answer: str


@app.post("/upload-pdf", response_model=List[FlashCard])
async def upload_pdf(file: UploadFile = File(..., description="PDF file")):
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file.")

    try:
        pages = 0
        text_all = []
        with pdfplumber.open(BytesIO(data)) as pdf:
            pages = len(pdf.pages)
            for page in pdf.pages:
                text_all.append(page.extract_text() or "")
        full_text = "\n".join(text_all)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Failed to read PDF: {e}")

    # Generate flashcards using the extracted text
    flashcards = generate_flashcards(full_text)
    parsed = parse_flashcards(flashcards)
    print(parsed)
    return parsed


def generate_flashcards(text: str):
    client = OpenAI(
        api_key=os.getenv("OPENAI_API_KEY"),
    )

    response = client.responses.create(
        model="gpt-4o",
        instructions=(
        "You are a flashcard generator. Given some text, output only flashcards in this format:\n\n"
        "Question: What is photosynthesis?\n"
        "Answer: Photosynthesis is the process by which plants convert light into energy.\n\n"
        "Question: Why is water essential for life?\n"
        "Answer: Water is essential because it is a universal solvent and helps regulate body temperature.\n\n"
        "Do not add numbering, do not add bullets, do not add markdown, and do not bold text. "
        "Just repeat 'Question:' and 'Answer:' pairs, each separated by a blank line."
        ),
        input=text,
    )

    return response.output[0].content[0].text


import re
from typing import List

def parse_flashcards(response_text: str) -> List[FlashCard]:
    text = response_text.strip()
    text = text.replace("\r\n", "\n").replace("\r", "\n")


    text = re.sub(r"```(?:json|md|markdown)?\n?|```", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\*{1,3}\s*(Question\s*:)", r"\1", text, flags=re.IGNORECASE)
    text = re.sub(r"\*{1,3}\s*(Answer\s*:)", r"\1", text, flags=re.IGNORECASE)

    pattern = re.compile(
        r"""(?isxm)                        # i:ignorecase s:dotall x:verbose m:multiline
        ^\s*Question\s*:\s*(.*?)          # capture question
        \n\s*Answer\s*:\s*(.*?)           # capture answer
        (?=                               # stop before...
            \n\s*-{3,}\s*$                #   a --- divider line
          | \n{2,}                        #   a blank-line block
          | \n\s*Question\s*:             #   the next Question:
          | \Z                            #   end of text
        )
        """,
    )

    pairs = pattern.findall(text)

    if not pairs:
        loose = re.compile(
            r"""(?isxm)
            ^\s*Question\s*:\s*(.*?)      
            \n+.*?\bAnswer\s*:\s*(.*?)     
            (?=
                \n\s*-{3,}\s*$ | \n{2,} | \n\s*Question\s*: | \Z
            )
            """
        )
        pairs = loose.findall(text)

    cards: List[FlashCard] = []
    for q, a in pairs:
        q = q.strip().strip('"').strip("“”")
        a = a.strip().strip('"').strip("“”")
        if q and a:
            cards.append(FlashCard(question=q, answer=a))

    return cards
