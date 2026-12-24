import logging
import threading
import time

from celery import shared_task
from django.conf import settings
from django.core.cache import cache
from django.db import connection
from kombu.exceptions import OperationalError

from .emails import send_email
from .models import Candidate, EvaluationReport, InterviewSession, JobDescription, UserProfile

logger = logging.getLogger(__name__)

SHORTLIST_THRESHOLD = 85


def run_in_background(task, *args):
    """Queues a task on Celery when REDIS_URL is set and Redis answers, else runs it in a thread.

    shortcut: a thread dies if the server restarts mid-task; HR can re-run a stuck evaluation. Add Redis and a worker when that hurts.
    """
    if settings.CELERY_BROKER_URL:
        try:
            task.apply_async(args, retry=False)
            return
        except OperationalError:
            logger.warning('Redis is not reachable, running %s in a thread', task.name)

    def run():
        try:
            task(*args)
        except Exception:
            logger.exception('Background task %s failed', task.name)
        finally:
            connection.close()

    threading.Thread(target=run, daemon=True).start()


@shared_task
def process_resume_task(candidate_id):
    """Scores one application, then tells the candidate and HR. A failed AI call never rejects anyone."""
    from .agents import matcha_agent_app

    candidate = Candidate.objects.select_related('job_description').get(id=candidate_id)
    jd = candidate.job_description
    try:
        result = matcha_agent_app.invoke({
            'jd_id': jd.id,
            'job_title': jd.title,
            'job_requirements': jd.raw_text,
            'candidate_name': candidate.candidate_name,
            'candidate_resume': candidate.resume_text,
        })
        score = result['skill_match_score']
        EvaluationReport.objects.update_or_create(candidate=candidate, defaults={
            'screening_summary': result['screening_summary'],
            'skill_match_score': score,
            'skill_gap_analysis': result['skill_gap_analysis'],
            'interview_questions': result['interview_questions'],
            'final_feedback': result['final_feedback'],
            'final_rank_score': float(score),
        })
        candidate.status = 'Shortlisted' if score >= SHORTLIST_THRESHOLD else 'Rejected'
        candidate.save(update_fields=['status'])
    except Exception:
        logger.exception('Evaluation of candidate %s failed', candidate_id)
        Candidate.objects.filter(id=candidate_id).update(status='Evaluation Failed')
        return

    try:
        _send_result_emails(candidate, jd, score)
    except Exception:
        logger.exception('Result email for candidate %s failed', candidate_id)


def _send_result_emails(candidate, jd, score):
    shortlisted = candidate.status == 'Shortlisted'
    if candidate.email:
        if shortlisted:
            paragraphs = [f'You have been shortlisted for the {jd.title} role.', 'We will email you a link to your first interview shortly.']
        else:
            paragraphs = [
                f'Thank you for applying for the {jd.title} role and for the time you put into it.',
                'We compared your resume with what this role needs right now, and we are moving forward with other candidates.',
                'This is about one role, not your overall ability. You are welcome to apply for our other openings.',
            ]
        send_email(f'Your application for {jd.title}', f'Hi {candidate.candidate_name},', paragraphs, to=[candidate.email])

    hr_emails = list(UserProfile.objects.filter(role='hr', is_hr_approved=True).exclude(email='').values_list('email', flat=True))
    if hr_emails:
        send_email(
            f'{candidate.candidate_name} scored {score} for {jd.title}',
            f'{candidate.candidate_name} was {"shortlisted" if shortlisted else "not shortlisted"}',
            [f'Their resume scored {score} out of 100 for {jd.title}. The shortlist starts at {SHORTLIST_THRESHOLD}.'],
            bcc=hr_emails,
            link=('Open the candidate list', f'{settings.FRONTEND_URL}/hr'),
        )


@shared_task
def send_welcome_email_task(email, first_name):
    send_email(
        'Welcome to Matcha',
        f'Hi {first_name},',
        ['Your account is ready. Pick a role, upload your resume, and follow your application from your profile.'],
        to=[email],
        link=('See open roles', f'{settings.FRONTEND_URL}/careers'),
    )


@shared_task
def ingest_jd_task(jd_id):
    from .knowledge_base import ingest_job_description

    jd = JobDescription.objects.get(id=jd_id)
    ingest_job_description(jd.id, jd.raw_text)


@shared_task
def purge_vectors_task(*namespaces):
    from .knowledge_base import delete_namespace

    for namespace in namespaces:
        delete_namespace(namespace)


@shared_task
def collect_interviews_task(session_id=None):
    """Fetches and grades finished interviews. With a session id, keeps trying for a minute until that one has ended."""
    from .interviews import collect_finished_interviews

    for attempt in range(6 if session_id else 1):
        if attempt:
            time.sleep(10)
        collect_finished_interviews()
        # Includes earlier ones whose grading failed.
        for session in InterviewSession.objects.filter(status='Completed', interview_score=None).exclude(conversation_id=None):
            _grade_interview(session)
        if not InterviewSession.objects.filter(id=session_id, status='In_Progress').exists():
            return


def collect_interviews_soon():
    if cache.add('collecting-interviews', True, 15):
        run_in_background(collect_interviews_task)


def _grade_interview(session):
    from .agents import grade_interview

    grade = grade_interview(session.candidate.job_description.raw_text, session.transcript)
    # Only one caller sees the empty score, so the feedback is never added twice.
    if not InterviewSession.objects.filter(pk=session.pk, interview_score=None).update(interview_score=max(0, min(100, grade.score))):
        return
    report = EvaluationReport.objects.filter(candidate=session.candidate).first()
    if report:
        report.final_feedback = '\n\n'.join(filter(None, [report.final_feedback, f'Interview: {grade.feedback}']))
        report.save(update_fields=['final_feedback'])
