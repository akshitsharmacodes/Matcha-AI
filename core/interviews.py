"""Collects finished AI interviews from Beyond Presence.

The interview runs in their hosted page. A call there carries no candidate name, email or token, so the
only link to our session is time: the call starts right after the candidate presses Start.
"""
import logging
import os
from datetime import timedelta

import requests
from django.utils.dateparse import parse_datetime

from .models import InterviewSession

logger = logging.getLogger(__name__)

EARLIEST = timedelta(minutes=-1)
LATEST = timedelta(minutes=5)


def _get(path):
    response = requests.get(
        f'https://api.bey.dev/v1{path}',
        headers={'x-api-key': os.environ.get('BEYOND_PRESENCE_API_KEY', '')},
        timeout=15,
    )
    response.raise_for_status()
    return response.json()


def match_calls(sessions, calls):
    """Returns {session: [calls]}. A call that two sessions could own is left out: no transcript beats the wrong one."""
    matched = {}
    for call in calls:
        started = parse_datetime(call['status'].get('started_at') or '')
        if not started:
            continue
        owners = [s for s in sessions if EARLIEST <= started - s.started_at <= LATEST]
        if len(owners) == 1:
            matched.setdefault(owners[0], []).append(call)
        elif owners:
            logger.warning('Call %s could belong to sessions %s, so it needs a manual check', call['id'], [s.id for s in owners])
    return matched


def collect_finished_interviews():
    """Saves the transcript of every finished interview."""
    sessions = list(InterviewSession.objects.filter(status='In_Progress', started_at__isnull=False))
    if not sessions:
        return

    agent_id = os.environ.get('BEYOND_PRESENCE_AGENT_ID', '')
    linked = set(InterviewSession.objects.exclude(conversation_id=None).values_list('conversation_id', flat=True))
    calls = [c for c in _get('/conversations?limit=50')['data'] if c['agent_id'] == agent_id and c['id'] not in linked]

    for session, own_calls in match_calls(sessions, calls).items():
        if any(c['status']['type'] != 'completed' for c in own_calls):
            continue
        # Newest first in the API; a dropped call and its reconnect read as one interview.
        messages = [m for c in reversed(own_calls) for m in _get(f"/conversations/{c['id']}/messages")]
        if not any(m['sender'] == 'user' for m in messages):
            continue
        InterviewSession.objects.filter(pk=session.pk, status='In_Progress').update(
            status='Completed',
            conversation_id=own_calls[0]['id'],
            transcript='\n'.join(f"{'Candidate' if m['sender'] == 'user' else 'Interviewer'}: {m['message']}" for m in messages),
        )
