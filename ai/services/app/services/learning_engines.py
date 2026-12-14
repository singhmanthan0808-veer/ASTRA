import json
from typing import Any, Callable

from app.schemas.engines import (
    AssessmentEvaluationRequest,
    AssessmentEvaluationResult,
    QuizGenerationRequest,
    QuizGenerationResult,
    RecommendationsRequest,
    RecommendationsResult,
    StudyPlanRequest,
    StudyPlanResult,
)
from app.services.openai_client import openai_service


async def _complete_json(prompt_key: str, user_prompt: str, context: dict[str, Any], fallback: Callable[[], dict]) -> dict:
    raw = await openai_service.complete(
        prompt_key=prompt_key,
        user_prompt=user_prompt,
        context=context,
        json_mode=True,
    )
    if raw.get("mock"):
        return {"result": fallback(), "mock": True, "usage": raw.get("usage", {})}
    try:
        parsed = json.loads(raw["content"])
        if not isinstance(parsed, dict):
            raise ValueError("AI output must be a JSON object.")
    except (KeyError, TypeError, json.JSONDecodeError, ValueError) as exc:
        raise ValueError("AI returned invalid structured JSON.") from exc
    return {"result": parsed, "mock": False, "usage": raw.get("usage", {})}


def _mock_quiz(request: QuizGenerationRequest) -> dict:
    questions = []
    for index in range(request.question_count):
        topic = request.topics[index % len(request.topics)]
        questions.append({
            "topic_tag": topic,
            "difficulty": request.difficulty,
            "prompt": f"[MOCK PLACEHOLDER] Replace this with a generated question about {topic}.",
            "options": [
                {"option_id": "A", "text": "Mock option A", "is_correct": True},
                {"option_id": "B", "text": "Mock option B", "is_correct": False},
                {"option_id": "C", "text": "Mock option C", "is_correct": False},
                {"option_id": "D", "text": "Mock option D", "is_correct": False},
            ],
            "explanation": "Mock-only placeholder. Do not publish or grade this question.",
        })
    return {"title": f"{request.subject} - mock quiz", "questions": questions}


async def generate_quiz(request: QuizGenerationRequest) -> dict:
    prompt = (
        "Generate a high-quality educational MCQ quiz. Return JSON only with keys: title, questions. "
        "Each question must contain topic_tag, difficulty, prompt, options, explanation. "
        "Each options array must contain 4 options with option_id, text, is_correct and exactly one correct answer. "
        "Avoid ambiguity, trick wording, duplicate options, and unsupported facts. "
        f"Create exactly {request.question_count} questions."
    )
    result = await _complete_json("QUIZ_GENERATOR", prompt, request.model_dump(), lambda: _mock_quiz(request))
    validated = QuizGenerationResult.model_validate(result["result"])
    if len(validated.questions) != request.question_count:
        raise ValueError("Generated quiz does not contain the requested number of questions.")
    result["result"] = validated.model_dump()
    return result


def _mock_evaluation(request: AssessmentEvaluationRequest) -> dict:
    maximum = round(sum(question.max_points for question in request.questions), 2)
    return {
        "grading_status": "MOCK_NOT_GRADED",
        "total_awarded_points": 0,
        "total_max_points": maximum,
        "percentage": 0,
        "question_results": [],
        "weak_topics": [],
        "overall_feedback": "Mock mode: no assessment grading was performed. Configure live inference and retain human review before using scores.",
        "requires_human_review": True,
    }


async def evaluate_assessment(request: AssessmentEvaluationRequest) -> dict:
    maximum = round(sum(question.max_points for question in request.questions), 2)
    prompt = (
        "Evaluate each supplied student answer against its reference answer and rubric. "
        "Return JSON only with grading_status='EVALUATED_REQUIRES_REVIEW', total_awarded_points, "
        "total_max_points, percentage, question_results, weak_topics, overall_feedback, requires_human_review=true. "
        "Each question result must include question_id, awarded_points, max_points, feedback, strengths, improvements. "
        "Award only evidence-supported points; never exceed max_points; compute the percentage accurately. "
        "Do not invent student work. All AI grading requires human review."
    )
    result = await _complete_json("ASSESSMENT_EVALUATOR", prompt, request.model_dump(), lambda: _mock_evaluation(request))
    validated = AssessmentEvaluationResult.model_validate(result["result"])
    if round(validated.total_max_points, 2) != maximum:
        raise ValueError("Assessment evaluation maximum does not match submitted question maximums.")
    if not result["mock"] and len(validated.question_results) != len(request.questions):
        raise ValueError("Assessment evaluation omitted one or more submitted questions.")
    result["result"] = validated.model_dump()
    return result


def _mock_study_plan(request: StudyPlanRequest) -> dict:
    return {
        "plan_title": f"{request.goal[:120]} - mock plan",
        "rationale": "Mock-only plan outline. Replace with live AI-generated milestones before presenting as personalized guidance.",
        "milestones": [{
            "week": 1,
            "title": "Mock planning placeholder",
            "learning_objectives": ["Validate the goal and baseline skills."],
            "tasks": ["Review current knowledge", "Choose a small practice task"],
            "estimated_hours": min(request.weekly_hours, 2.0),
            "deliverable": "A documented baseline and next learning target.",
        }],
    }


async def generate_study_plan(request: StudyPlanRequest) -> dict:
    prompt = (
        "Create a realistic, milestone-driven study plan. Return JSON only with plan_title, rationale, milestones. "
        "Each milestone must include week, title, learning_objectives, tasks, estimated_hours, deliverable. "
        "Respect the exact duration in weeks and available weekly hours. Sequence prerequisites before advanced tasks. "
        "Address diagnostic gaps explicitly and include practice and review time."
    )
    result = await _complete_json("STUDY_PLANNER", prompt, request.model_dump(), lambda: _mock_study_plan(request))
    validated = StudyPlanResult.model_validate(result["result"])
    if not result["mock"]:
        weeks = [item.week for item in validated.milestones]
        if any(week > request.duration_weeks for week in weeks):
            raise ValueError("Study plan contains a milestone beyond the requested duration.")
        if sum(item.estimated_hours for item in validated.milestones) > request.weekly_hours * request.duration_weeks + 0.01:
            raise ValueError("Study plan exceeds the total available study hours.")
    result["result"] = validated.model_dump()
    return result


def _mock_recommendations(request: RecommendationsRequest) -> dict:
    gap = request.learning_gaps[0] if request.learning_gaps else "your next target skill"
    return {"recommendations": [{
        "recommendation_type": "PRACTICE",
        "title": f"Mock practice placeholder: {gap}",
        "rationale": "Mock mode only. No personalized recommendation was generated.",
        "target_id": None,
        "priority": 3,
        "estimated_minutes": 20,
        "next_action": "Configure live inference, then generate a personalized recommendation.",
    }]}


async def generate_recommendations(request: RecommendationsRequest) -> dict:
    prompt = (
        "Generate up to 5 actionable learning recommendations from the supplied student goals, learning gaps, "
        "skill level, available weekly hours, recent activity, and available resources. Return JSON only with "
        "recommendations; each item needs recommendation_type, title, rationale, target_id, priority (1-5), "
        "estimated_minutes, next_action. Prefer supplied resource IDs when recommending a resource. "
        "Do not fabricate resource IDs or claim activities the student did not complete."
    )
    result = await _complete_json("LEARNING_RECOMMENDER", prompt, request.model_dump(), lambda: _mock_recommendations(request))
    validated = RecommendationsResult.model_validate(result["result"])
    available_ids = {str(item.get("id")) for item in request.available_resources if item.get("id") is not None}
    if not result["mock"]:
        for recommendation in validated.recommendations:
            if recommendation.target_id is not None and recommendation.target_id not in available_ids:
                raise ValueError("Recommendation referenced a resource ID not present in the supplied resources.")
    result["result"] = validated.model_dump()
    return result