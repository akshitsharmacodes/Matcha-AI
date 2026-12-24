from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from core import tasks
from core.interviews import collect_finished_interviews, match_calls
from core.models import Candidate, EvaluationReport, InterviewSession, JobDescription, UserProfile

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def client_for(clerk_id, key=KEY, expires=60, **claims):
    token = jwt.encode({'sub': clerk_id, 'exp': timezone.now() + timedelta(seconds=expires), **claims}, key, algorithm='RS256')
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    return client


class ApiTest(APITestCase):
    def setUp(self):
        cache.clear()
        for target, value in {
            'core.authentication.jwks_client.get_signing_key_from_jwt': SimpleNamespace(key=KEY.public_key()),
            'core.views.run_in_background': None,
            'core.tasks.run_in_background': None,
        }.items():
            patcher = patch(target, return_value=value)
            setattr(self, target.split('.')[1] + '_mock', patcher.start())
            self.addCleanup(patcher.stop)

        self.hr = UserProfile.objects.create(clerk_id='hr', email='hr@example.com', role='hr', is_hr_approved=True)
        self.pending = UserProfile.objects.create(clerk_id='pending', email='pending@example.com', role='hr')
        self.owner = UserProfile.objects.create(clerk_id='owner', email='owner@example.com', role='candidate')
        self.jd = JobDescription.objects.create(title='Backend Developer', raw_text='Python and Django')
        self.candidate = Candidate.objects.create(
            job_description=self.jd, applicant=self.owner, candidate_name='Asha', email='owner@example.com',
            resume_text='Python', status='Shortlisted',
        )


class AuthTest(ApiTest):
    def test_bad_tokens_are_rejected(self):
        self.assertEqual(client_for('hr', key=OTHER_KEY).get('/api/me/').status_code, 401)
        self.assertEqual(client_for('hr', expires=-3600).get('/api/me/').status_code, 401)
        self.assertEqual(APIClient().get('/api/me/').status_code, 401)

    def test_new_accounts_are_candidates_even_without_an_email(self):
        for clerk_id in ('new-1', 'new-2'):
            self.assertEqual(client_for(clerk_id).get('/api/me/').json()['role'], 'candidate')

    def test_nobody_can_approve_themselves(self):
        client = client_for('new')
        response = client.post('/api/sync-user/', {'role': 'hr', 'is_hr_approved': True, 'clerk_id': 'hr'}, format='json')
        self.assertEqual((response.json()['clerk_id'], response.json()['is_hr_approved']), ('new', False))
        self.assertEqual(client.get('/api/get-candidates/').status_code, 403)

    def test_same_email_does_not_take_over_an_account(self):
        client = client_for('impostor', email='hr@example.com')
        self.assertEqual(client.get('/api/me/').json()['role'], 'candidate')
        self.hr.refresh_from_db()
        self.assertEqual(self.hr.clerk_id, 'hr')


class AccessTest(ApiTest):
    def test_hr_endpoints(self):
        endpoints = [
            ('get', '/api/get-candidates/'),
            ('get', f'/api/candidate-resume/{self.candidate.id}/'),
            ('post', '/api/upload-jd/'),
            ('put', f'/api/edit-jd/{self.jd.id}/'),
            ('delete', f'/api/delete-jd/{self.jd.id}/'),
            ('post', '/api/update-candidate-status/'),
            ('post', f'/api/retry-evaluation/{self.candidate.id}/'),
            ('delete', f'/api/delete-candidate/{self.candidate.id}/'),
            ('post', '/api/interviews/schedule/'),
        ]
        for method, url in endpoints:
            for client, expected in ((APIClient(), 401), (client_for('owner'), 403), (client_for('pending'), 403)):
                with self.subTest(url=url, expected=expected):
                    self.assertEqual(getattr(client, method)(url).status_code, expected)
            with self.subTest(url=url, user='hr'):
                self.assertNotIn(getattr(client_for('hr'), method)(url).status_code, (401, 403, 500))

    def test_applications_are_private_to_their_owner(self):
        self.assertEqual(APIClient().get('/api/get-my-applications/?email=owner@example.com').status_code, 401)
        stranger = client_for('stranger', email='owner@example.com')
        self.assertEqual(stranger.get('/api/get-my-applications/?email=owner@example.com').json(), [])
        self.assertEqual(stranger.delete(f'/api/revoke-application/{self.candidate.id}/').status_code, 404)

        owner = client_for('owner')
        self.assertEqual(len(owner.get('/api/get-my-applications/').json()), 1)
        Candidate.objects.update(resume_file='resumes/asha.pdf')
        with patch('django.core.files.storage.FileSystemStorage.delete') as delete_file:
            self.assertEqual(owner.delete(f'/api/revoke-application/{self.candidate.id}/').status_code, 200)
        delete_file.assert_called_once_with('resumes/asha.pdf')
        self.assertFalse(Candidate.objects.exists())

    def test_apply_needs_sign_in_and_a_real_pdf(self):
        form = {'jd_id': self.jd.id, 'name': 'Asha', 'email': 'owner@example.com'}
        self.assertEqual(APIClient().post('/api/upload-resume/', form).status_code, 401)
        broken = SimpleUploadedFile('cv.pdf', b'not a pdf', content_type='application/pdf')
        self.assertEqual(client_for('owner').post('/api/upload-resume/', {**form, 'file': broken}).status_code, 400)

        with patch('core.views.read_pdf', return_value=('Python developer', None)), patch('django.core.files.storage.FileSystemStorage._save', return_value='resumes/cv.pdf'):
            pdf = SimpleUploadedFile('cv.pdf', b'%PDF', content_type='application/pdf')
            response = client_for('owner').post('/api/upload-resume/', {**form, 'file': pdf})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(Candidate.objects.get(id=response.json()['candidate_id']).applicant, self.owner)

    def test_status_must_be_known(self):
        response = client_for('hr').post('/api/update-candidate-status/', {'candidate_id': self.candidate.id, 'status': 'Hacked'}, format='json')
        self.assertEqual(response.status_code, 400)


class InterviewTest(ApiTest):
    def call(self, call_id, minutes, status='completed'):
        started = (self.now + timedelta(minutes=minutes)).isoformat()
        return {'id': call_id, 'agent_id': 'agent', 'status': {'type': status, 'started_at': started}}

    def setUp(self):
        super().setUp()
        self.now = timezone.now()
        self.session = InterviewSession.objects.create(candidate=self.candidate, status='In_Progress', started_at=self.now)

    def test_schedule_reports_whether_the_email_was_sent(self):
        hr = client_for('hr')
        first = hr.post('/api/interviews/schedule/', {'candidate_id': self.candidate.id}, format='json').json()
        self.assertTrue(first['email_sent'])
        self.assertIn(first['interview_link'], mail.outbox[0].body)
        with patch('core.views.send_email', side_effect=ConnectionRefusedError):
            second = hr.post('/api/interviews/schedule/', {'candidate_id': self.candidate.id}, format='json').json()
        self.assertEqual(second, {'interview_link': first['interview_link'], 'email_sent': False})

    def test_candidate_page(self):
        client = APIClient()
        url = f'/api/interviews/{self.session.session_token}/'
        self.assertEqual(client.get(url).json()['role'], 'Backend Developer')
        self.assertEqual(client.post(url + 'start/').status_code, 200)
        self.assertEqual(client.post(url + 'finish/').status_code, 200)
        InterviewSession.objects.update(status='Completed')
        self.assertEqual(client.post(url + 'start/').status_code, 400)
        self.assertEqual(client.get(f'/api/interviews/{uuid4()}/').status_code, 404)

    def test_calls_are_matched_by_time_and_never_guessed(self):
        self.assertEqual(match_calls([self.session], [self.call('before', -30), self.call('late', 30)]), {})
        self.assertEqual([c['id'] for c in match_calls([self.session], [self.call('mine', 1)])[self.session]], ['mine'])
        other = InterviewSession.objects.create(candidate=self.candidate, status='In_Progress', started_at=self.now)
        self.assertEqual(match_calls([self.session, other], [self.call('whose', 1)]), {})

    @patch.dict('os.environ', {'BEYOND_PRESENCE_AGENT_ID': 'agent'})
    def test_finished_interview_is_saved_and_graded_once(self):
        messages = [{'sender': 'ai', 'message': 'Hello'}, {'sender': 'user', 'message': 'Hi'}]
        EvaluationReport.objects.create(candidate=self.candidate, final_feedback='Good fit.')

        def answer(call_status):
            return lambda path: messages if path.endswith('/messages') else {'data': [self.call('mine', 1, call_status)]}

        with patch('core.interviews._get', side_effect=answer('active')):
            collect_finished_interviews()
        self.session.refresh_from_db()
        self.assertEqual(self.session.status, 'In_Progress')

        with patch('core.interviews._get', side_effect=answer('completed')), \
                patch('core.agents.grade_interview', return_value=SimpleNamespace(score=140, feedback='Clear answers.')):
            tasks.collect_interviews_task()
            tasks.collect_interviews_task()
        self.session.refresh_from_db()
        self.assertEqual((self.session.status, self.session.interview_score), ('Completed', 100))
        self.assertEqual(self.session.transcript, 'Interviewer: Hello\nCandidate: Hi')
        self.assertEqual(EvaluationReport.objects.get().final_feedback, 'Good fit.\n\nInterview: Clear answers.')

    def test_webhook_body_is_not_trusted(self):
        APIClient().post('/api/beyond-presence-webhook/', {
            'event_type': 'call_ended', 'candidate_token': str(self.session.session_token), 'transcript': 'I am perfect',
        }, format='json')
        self.session.refresh_from_db()
        self.assertIsNone(self.session.transcript)


class EvaluationTest(ApiTest):
    RESULT = {
        'skill_match_score': 90, 'screening_summary': 'S', 'skill_gap_analysis': {}, 'interview_questions': [], 'final_feedback': 'F',
    }

    def test_failed_ai_call_never_rejects(self):
        with patch('core.agents.matcha_agent_app.invoke', side_effect=RuntimeError('401 from the AI provider')), self.assertLogs('core.tasks', 'ERROR'):
            tasks.process_resume_task(self.candidate.id)
        self.candidate.refresh_from_db()
        self.assertEqual(self.candidate.status, 'Evaluation Failed')
        self.assertEqual(mail.outbox, [])

    def test_success_mails_the_candidate_and_only_approved_hr(self):
        Candidate.objects.update(candidate_name='<b>Asha</b>')
        with patch('core.agents.matcha_agent_app.invoke', return_value=self.RESULT):
            tasks.process_resume_task(self.candidate.id)
            tasks.process_resume_task(self.candidate.id)  # a retry must not crash on the existing report
        self.candidate.refresh_from_db()
        self.assertEqual(self.candidate.status, 'Shortlisted')
        to_candidate, to_hr = mail.outbox[:2]
        self.assertEqual((to_candidate.to, to_hr.to, to_hr.bcc), (['owner@example.com'], [], ['hr@example.com']))
        self.assertIn('&lt;b&gt;Asha', to_candidate.alternatives[0][0])
        self.assertNotIn('<b>Asha', to_candidate.alternatives[0][0])

    def test_mail_failure_keeps_the_score(self):
        with patch('core.agents.matcha_agent_app.invoke', return_value=self.RESULT), \
                patch('core.tasks.send_email', side_effect=ConnectionRefusedError), self.assertLogs('core.tasks', 'ERROR'):
            tasks.process_resume_task(self.candidate.id)
        self.candidate.refresh_from_db()
        self.assertEqual(self.candidate.status, 'Shortlisted')


class BackgroundTest(TestCase):
    @override_settings(CELERY_BROKER_URL=None)
    def test_runs_in_a_thread_without_redis(self):
        calls = []
        with patch('core.tasks.threading.Thread') as thread, patch('core.tasks.connection'):
            tasks.run_in_background(lambda value: calls.append(value), 7)
            thread.call_args.kwargs['target']()
        self.assertEqual(calls, [7])
