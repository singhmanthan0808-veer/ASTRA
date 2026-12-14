from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


Difficulty = Literal["BEGINNER", "INTERMEDIATE", "ADVANCED"]


class QuizGenerationRequest(BaseModel):
    subject: str = Field(min_length=2, max_length=120)
    topics: list[str] = Field(min_length=1, max_length=12)
    difficulty: Difficulty = "BEGINNER"
    question_count: int = Field(default=5, ge=1, le=20)
    audience: str = Field(default="college learners", max_length=120)
    learning_context: dict[str, Any] | None = None


class QuizOption(BaseModel):
    option_id: str = Field(min_length=1, max_length=8)
    text: str = Field(min_length=1, max_length=1000)
    is_correct: bool


class GeneratedQuizQuestion(BaseModel):
    topic_tag: str = Field(min_length=1, max_length=100)
    difficulty: Difficulty
    prompt: str = Field(min_length=5, max_length=3000)
    options: list[QuizOption] = Field(min_length=2, max_length=5)
    explanation: str = Field(min_length=1, max_length=2000)

    @model_validator(mode="after")
    def exactly_one_correct_option(self):
        if sum(1 for option in self.options if option.is_correct) != 1:
            raise ValueError("Each generated MCQ must have exactly one correct option.")
        return self


class QuizGenerationResult(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    questions: list[GeneratedQuizQuestion] = Field(min_length=1, max_length=20)


class AssessmentQuestionSubmission(BaseModel):
    question_id: str = Field(min_length=1, max_length=80)
    prompt: str = Field(min_length=1, max_length=3000)
    reference_answer: str = Field(min_length=1, max_length=5000)
    student_answer: str = Field(min_length=1, max_length=5000)
    max_points: float = Field(gt=0, le=100)
    rubric: str | None = Field(default=None, max_length=3000)
    topic_tag: str | None = Field(default=None, max_length=100)


class AssessmentEvaluationRequest(BaseModel):
    assessment_title: str = Field(min_length=1, max_length=200)
    questions: list[AssessmentQuestionSubmission] = Field(min_length=1, max_length=30)


class EvaluatedQuestion(BaseModel):
    question_id: str
    awarded_points: float = Field(ge=0)
    max_points: float = Field(gt=0)
    feedback: str = Field(min_length=1, max_length=2000)
    strengths: list[str] = Field(default_factory=list, max_length=10)
    improvements: list[str] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def score_within_maximum(self):
        if self.awarded_points > self.max_points:
            raise ValueError("Awarded points cannot exceed max points.")
        return self


class AssessmentEvaluationResult(BaseModel):
    grading_status: Literal["EVALUATED_REQUIRES_REVIEW", "MOCK_NOT_GRADED"]
    total_awarded_points: float = Field(ge=0)
    total_max_points: float = Field(gt=0)
    percentage: float = Field(ge=0, le=100)
    question_results: list[EvaluatedQuestion] = Field(default_factory=list, max_length=30)
    weak_topics: list[str] = Field(default_factory=list, max_length=20)
    overall_feedback: str = Field(min_length=1, max_length=4000)
    requires_human_review: bool = True

    @model_validator(mode="after")
    def score_consistency(self):
        if self.total_awarded_points > self.total_max_points:
            raise ValueError("Total score cannot exceed maximum score.")
        expected = round((self.total_awarded_points / self.total_max_points) * 100, 2)
        if abs(self.percentage - expected) > 0.1:
            raise ValueError("Percentage is inconsistent with awarded and maximum points.")
        return self


class StudyPlanRequest(BaseModel):
    goal: str = Field(min_length=5, max_length=500)
    skill_level: Difficulty = "BEGINNER"
    duration_weeks: int = Field(default=4, ge=1, le=24)
    weekly_hours: float = Field(default=5, gt=0, le=60)
    diagnostic_gaps: list[str] = Field(default_factory=list, max_length=20)
    target_skills: list[str] = Field(default_factory=list, max_length=20)
    preferred_pace: Literal["SLOW", "MODERATE", "FAST"] = "MODERATE"


class StudyPlanMilestone(BaseModel):
    week: int = Field(ge=1, le=24)
    title: str = Field(min_length=1, max_length=160)
    learning_objectives: list[str] = Field(min_length=1, max_length=8)
    tasks: list[str] = Field(min_length=1, max_length=12)
    estimated_hours: float = Field(gt=0, le=60)
    deliverable: str = Field(min_length=1, max_length=500)


class StudyPlanResult(BaseModel):
    plan_title: str = Field(min_length=1, max_length=200)
    rationale: str = Field(min_length=1, max_length=2000)
    milestones: list[StudyPlanMilestone] = Field(min_length=1, max_length=24)


class RecommendationsRequest(BaseModel):
    student_goals: list[str] = Field(default_factory=list, max_length=20)
    learning_gaps: list[str] = Field(default_factory=list, max_length=20)
    skill_level: Difficulty = "BEGINNER"
    weekly_hours: float = Field(default=5, gt=0, le=60)
    recent_activity: list[str] = Field(default_factory=list, max_length=20)
    available_resources: list[dict[str, Any]] = Field(default_factory=list, max_length=40)


class LearningRecommendation(BaseModel):
    recommendation_type: Literal["COURSE", "LESSON", "PRACTICE", "PROJECT", "REVISION", "STUDY_HABIT"]
    title: str = Field(min_length=1, max_length=200)
    rationale: str = Field(min_length=1, max_length=1500)
    target_id: str | None = Field(default=None, max_length=80)
    priority: int = Field(ge=1, le=5)
    estimated_minutes: int = Field(ge=5, le=600)
    next_action: str = Field(min_length=1, max_length=500)


class RecommendationsResult(BaseModel):
    recommendations: list[LearningRecommendation] = Field(min_length=1, max_length=10)