import logging
import os

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from pypdf import PdfReader
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .emails import send_email
from .models import Candidate, InterviewSession, JobDescription
from .permissions import IsHRAdmin
from .tasks import (
    collect_interviews_soon, collect_interviews_task, ingest_jd_task, process_resume_task, purge_vectors_task,
    run_in_background,
)

logger = logging.getLogger(__name__)

MAX_PDF_BYTES = 5 * 1024 * 1024


def bad_request(message):
    return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)


def read_pdf(uploaded_file):
    """Returns (text, error message). Exactly one of them is set."""
    if uploaded_file.size > MAX_PDF_BYTES:
        return None, 'The PDF is larger than 5 MB. Upload a smaller one.'
    try:
        text = ''.join(page.extract_text() or '' for page in PdfReader(uploaded_file).pages)
    except Exception:  # pypdf raises many different types on damaged files
        logger.warning('Could not read an uploaded PDF', exc_info=True)
        return None, 'This file could not be opened as a PDF.'
    text = text.replace('\x00', '').strip()  # Postgres refuses NUL characters
    if not text:
        return None, 'This PDF has no readable text. Scanned images are not supported.'
    return text, None


# ---------------------------------------------------------------- Account

def profile_data(user):
    return {'clerk_id': user.clerk_id, 'email': user.email, 'role': user.role, 'is_hr_approved': user.is_hr_approved}


@api_view(['GET'])
def me_view(request):
    return Response(profile_data(request.user))


@api_view(['POST'])
def sync_user_profile(request):
    """Asks for HR access, or cancels that request. Approval only ever happens in the Django admin."""
    user, role = request.user, request.data.get('role')
    if role not in ('candidate', 'hr'):
        return bad_request('Role must be candidate or hr.')
    if role != user.role and not user.is_hr_approved:
        user.role = role
        user.save(update_fields=['role'])
    return Response(profile_data(user))


# ---------------------------------------------------------------- Jobs

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def get_all_jds_view(request):
    return Response(list(JobDescription.objects.order_by('-id').values('id', 'title', 'raw_text', 'created_at')[:50]))


@api_view(['POST'])
@permission_classes([IsHRAdmin])
def upload_jd_view(request):
    title = (request.data.get('title') or '').strip()
    text = (request.data.get('raw_text') or '').strip()
    if not title:
        return bad_request('Add a job title.')
    if not text:
        if 'file' not in request.FILES:
            return bad_request('Add a description or upload a PDF.')
        text, error = read_pdf(request.FILES['file'])
        if error:
            return bad_request(error)

    jd = JobDescription.objects.create(title=title[:255], raw_text=text)
    run_in_background(ingest_jd_task, jd.id)
    return Response({'jd_id': jd.id}, status=status.HTTP_201_CREATED)


@api_view(['PUT'])
@permission_classes([IsHRAdmin])
def edit_jd_view(request, jd_id):
    jd = get_object_or_404(JobDescription, id=jd_id)
    title = (request.data.get('title') or '').strip()
    text = (request.data.get('raw_text') or '').strip()
    if not title or not text:
        return bad_request('A job needs a title and a description.')
    jd.title, jd.raw_text = title[:255], text
    jd.save()
    run_in_background(ingest_jd_task, jd.id)
    return Response({'jd_id': jd.id})


@api_view(['DELETE'])
@permission_classes([IsHRAdmin])
def delete_jd_view(request, jd_id):
    """Deletes the job and every application to it."""
    get_object_or_404(JobDescription, id=jd_id).delete()
    run_in_background(purge_vectors_task, f'jd_collection_{jd_id}')
    return Response({'message': 'Job deleted'})


# ---------------------------------------------------------------- Applications (candidate)

@api_view(['POST'])
def upload_resume_view(request):
    name = (request.data.get('name') or '').strip()
    email = (request.data.get('email') or '').strip()
    if not name:
        return bad_request('Add your name.')
    try:
        validate_email(email)
    except ValidationError:
        return bad_request('Enter a valid email address.')
    if not str(request.data.get('jd_id') or '').isdigit():
        return bad_request('Choose a job to apply for.')
    jd = get_object_or_404(JobDescription, id=request.data['jd_id'])
    if 'file' not in request.FILES:
        return bad_request('Attach your resume as a PDF.')
    text, error = read_pdf(request.FILES['file'])
    if error:
        return bad_request(error)

    candidate = Candidate.objects.create(
        job_description=jd,
        applicant=request.user,
        candidate_name=name[:255],
        email=email,
        resume_file=request.FILES['file'],
        resume_text=text,
        status='Evaluating',
    )
    run_in_background(process_resume_task, candidate.id)
    return Response({'candidate_id': candidate.id}, status=status.HTTP_202_ACCEPTED)


@api_view(['GET'])
def get_my_applications(request):
    applications = request.user.applications.select_related('job_description').prefetch_related('interview_sessions').order_by('-id')
    data = []
    for application in applications:
        interview = latest_interview(application) if application.status == 'Interview' else None
        data.append({
            'id': application.id,
            'role': application.job_description.title,
            # Our own AI failing is not the applicant's concern.
            'status': application.status if application.status in ('Shortlisted', 'Interview', 'Rejected') else 'Under Review',
            'applied_on': application.created_at,
            'interview': {'token': interview.session_token, 'status': interview.status} if interview else None,
        })
    return Response(data)


@api_view(['DELETE'])
def revoke_application_view(request, candidate_id):
    get_object_or_404(request.user.applications, id=candidate_id).delete()
    return Response({'message': 'Application withdrawn'})


# ---------------------------------------------------------------- Candidates (HR)

def latest_interview(candidate):
    return max(candidate.interview_sessions.all(), key=lambda s: s.id, default=None)


def interview_link(session):
    return f'{settings.FRONTEND_URL}/interview/{session.session_token}'


@api_view(['GET'])
@permission_classes([IsHRAdmin])
def get_candidates(request):
    collect_interviews_soon()  # catches interviews whose tab was closed without pressing Finish

    candidates = (
        Candidate.objects.select_related('job_description', 'evaluation_report')
        .defer('resume_text', 'job_description__raw_text')
        .prefetch_related('interview_sessions')
        .order_by(F('evaluation_report__final_rank_score').desc(nulls_last=True), '-id')
    )
    if (request.query_params.get('jd_id') or '').isdigit():
        candidates = candidates.filter(job_description_id=request.query_params['jd_id'])

    data = []
    for candidate in candidates:
        report = getattr(candidate, 'evaluation_report', None)
        gap = (report and report.skill_gap_analysis) or {}
        interview = latest_interview(candidate)
        data.append({
            'id': candidate.id,
            'name': candidate.candidate_name,
            'email': candidate.email,
            'jd_id': candidate.job_description_id,
            'role': candidate.job_description.title,
            'status': candidate.status,
            'applied_on': candidate.created_at,
            'score': report.skill_match_score if report else None,
            'summary': (report and report.screening_summary) or '',
            'matching_skills': gap.get('matching_skills') or [],
            'missing_skills': gap.get('missing_skills') or [],
            'score_explanation': gap.get('score_explanation') or '',
            'questions': (report and report.interview_questions) or [],
            'feedback': (report and report.final_feedback) or '',
            'interview': {
                'status': interview.status,
                'link': interview_link(interview),
                'score': interview.interview_score,
            } if interview else None,
        })
    return Response(data)


@api_view(['GET'])
@permission_classes([IsHRAdmin])
def candidate_resume_view(request, candidate_id):
    return Response({'resume_text': get_object_or_404(Candidate, id=candidate_id).resume_text})


@api_view(['POST'])
@permission_classes([IsHRAdmin])
def update_candidate_status(request):
    """Moves a candidate by hand. "Interview" is not here because schedule_interview_view also creates the link."""
    if request.data.get('status') not in ('Shortlisted', 'Rejected'):
        return bad_request('Status must be Shortlisted or Rejected.')
    candidate = get_object_or_404(Candidate, id=request.data.get('candidate_id') or 0)
    candidate.status = request.data['status']
    candidate.save(update_fields=['status'])
    return Response({'status': candidate.status})


@api_view(['POST'])
@permission_classes([IsHRAdmin])
def retry_evaluation_view(request, candidate_id):
    """Scores a resume again after the AI call failed or the server restarted halfway."""
    candidate = get_object_or_404(Candidate, id=candidate_id, status__in=['Evaluating', 'Evaluation Failed', 'Applied'])
    candidate.status = 'Evaluating'
    candidate.save(update_fields=['status'])
    run_in_background(process_resume_task, candidate.id)
    return Response({'status': candidate.status}, status=status.HTTP_202_ACCEPTED)


@api_view(['DELETE'])
@permission_classes([IsHRAdmin])
def delete_candidate_view(request, candidate_id):
    get_object_or_404(Candidate, id=candidate_id).delete()
    return Response({'message': 'Candidate deleted'})


@api_view(['POST'])
@permission_classes([IsHRAdmin])
def schedule_interview_view(request):
    """Creates (or reuses) the interview link and emails it. Says honestly whether the email went out."""
    candidate = get_object_or_404(Candidate, id=request.data.get('candidate_id') or 0)
    session = (
        candidate.interview_sessions.exclude(status='Completed').order_by('-id').first()
        or InterviewSession.objects.create(candidate=candidate)
    )
    candidate.status = 'Interview'
    candidate.save(update_fields=['status'])

    link, job_title = interview_link(session), candidate.job_description.title
    try:
        send_email(
            f'Your interview for {job_title}',
            f'Hi {candidate.candidate_name},',
            [
                f'You have been invited to a first interview for the {job_title} role.',
                'It is a voice conversation with an AI interviewer. Take it whenever suits you, somewhere quiet, with a working microphone.',
            ],
            to=[candidate.email],
            link=('Open your interview', link),
        )
        email_sent = True
    except OSError:  # smtplib errors are OSErrors too
        logger.exception('Interview email for candidate %s failed', candidate.id)
        email_sent = False
    return Response({'interview_link': link, 'email_sent': email_sent}, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------- Interview page. The secret link is the login.

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def interview_view(request, token):
    session = get_object_or_404(InterviewSession.objects.select_related('candidate__job_description'), session_token=token)
    return Response({
        'candidate_name': session.candidate.candidate_name,
        'role': session.candidate.job_description.title,
        'status': session.status,
        'agent_id': os.environ.get('BEYOND_PRESENCE_AGENT_ID', ''),
    })


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def start_interview_view(request, token):
    session = get_object_or_404(InterviewSession, session_token=token)
    if session.status == 'Completed':
        return bad_request('This interview is already finished.')
    session.status, session.started_at = 'In_Progress', timezone.now()
    session.save(update_fields=['status', 'started_at', 'updated_at'])
    return Response({'status': session.status})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def finish_interview_view(request, token):
    session = get_object_or_404(InterviewSession, session_token=token)
    if session.status == 'In_Progress' and cache.add(f'finishing-interview-{session.id}', True, 60):
        run_in_background(collect_interviews_task, session.id)
    return Response({'status': session.status})
