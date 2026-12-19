from pydantic import BaseModel, Field


class OptionNote(BaseModel):
    text: str = ""
    tag: str = "note"


class Question(BaseModel):
    id: str
    number: int
    prompt: str
    options: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = 0
    explanation: str = ""
    source_hint: str = ""
    flagged: bool = False
    question_note: str = ""
    option_notes: dict[str, OptionNote] = Field(default_factory=dict)


class QuizDeck(BaseModel):
    title: str = "Đề trắc nghiệm"
    questions: list[Question]


class ExportRequest(BaseModel):
    deck: QuizDeck
    scope: str = "all"
    wrong_ids: list[str] = Field(default_factory=list)
    include_answers: bool = True
    include_explanations: bool = True
    include_notes: bool = True
    include_key_table: bool = True
